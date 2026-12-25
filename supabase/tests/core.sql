-- Isolated role and transaction tests; all fixtures are rolled back.
begin;
create temporary table mr_test_context(k text primary key,v text);
create temporary table mr_test_results(label text not null);
grant all on mr_test_context,mr_test_results to anon,authenticated;
create function pg_temp.ctx(k text) returns text language sql as $$select v from pg_temp.mr_test_context where mr_test_context.k=$1$$;
create function pg_temp.put(k text,v text) returns void language sql as $$insert into pg_temp.mr_test_context values($1,$2) on conflict(k) do update set v=excluded.v$$;
create function pg_temp.assert(p_ok boolean,p_label text) returns void language plpgsql as $$begin if p_ok is distinct from true then raise exception 'TEST FAILED: %',p_label;end if;insert into pg_temp.mr_test_results values(p_label);end;$$;
create function pg_temp.expect_error(p_sql text,p_label text,p_code text default '42501') returns void language plpgsql as $$
declare caught boolean:=false;
begin
 begin execute p_sql;exception when others then
 if sqlstate<>p_code then raise exception 'TEST FAILED: %; expected %, got % (%)',p_label,p_code,sqlstate,sqlerrm;end if;caught:=true;end;
 perform pg_temp.assert(caught,p_label);
end;$$;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('10000000-0000-0000-0000-000000000001','parent-a@example.test',now(),'{"display_name":"Fixture parent A","role":"admin"}'),
 ('10000000-0000-0000-0000-000000000002','parent-b@example.test',now(),'{"display_name":"Fixture parent B"}'),
 ('10000000-0000-0000-0000-000000000003','tutor@example.test',now(),'{"display_name":"Fixture tutor"}'),
 ('10000000-0000-0000-0000-000000000004','editor@example.test',now(),'{"display_name":"Fixture editor"}'),
 ('10000000-0000-0000-0000-000000000005','admin@example.test',now(),'{"display_name":"Fixture admin"}');
update public.mr_profiles set role='editor' where id='10000000-0000-0000-0000-000000000004';
update public.mr_profiles set role='admin' where id='10000000-0000-0000-0000-000000000005';
select pg_temp.assert((select role='parent' from public.mr_profiles where id='10000000-0000-0000-0000-000000000001'),'Signup metadata cannot grant admin');
select pg_temp.put('paper',(select id::text from public.mr_papers where subject='Mathematics' and status='published' limit 1));
select pg_temp.put('word',(select id::text from public.mr_vocabulary_words limit 1));
select pg_temp.put('question',(select question_version_id::text from public.mr_paper_items where paper_id=pg_temp.ctx('paper')::uuid and position=1));
select pg_temp.put('correct',(select correct_answer from myrank_private.answer_keys where question_version_id=pg_temp.ctx('question')::uuid));
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);
set local role authenticated;
do $$declare a jsonb;b jsonb;begin
 a:=public.create_learner('Ava fixture',5,'fox');perform pg_temp.put('learner_a',a->>'id');
 b:=public.app_bootstrap();perform pg_temp.assert(jsonb_array_length(b->'learners')=1,'Parent bootstrap only own learner');
 perform pg_temp.assert(jsonb_array_length(b->'papers')=4,'Four sample papers available');
 perform pg_temp.expect_error('update public.mr_profiles set role=''admin'' where id=auth.uid()','Cannot self-promote role');
 perform pg_temp.expect_error('select * from myrank_private.answer_keys','Cannot directly read answer keys');
 perform pg_temp.expect_error('insert into public.mr_reward_events(learner_id,source,source_id,xp) values('''||pg_temp.ctx('learner_a')||''',''fake'',gen_random_uuid(),200)','Cannot write rewards');
 a:=public.start_attempt(pg_temp.ctx('learner_a')::uuid,pg_temp.ctx('paper')::uuid,'practice');perform pg_temp.put('attempt',a->'attempt'->>'id');
 perform pg_temp.assert(a->'result'='null'::jsonb,'Unsubmitted attempt has no result');
 perform pg_temp.assert(not(a::text like '%correct_answer%') and not(a::text like '%explanation%'),'No unreleased answer keys');
 a:=public.open_child_session(pg_temp.ctx('learner_a')::uuid);perform pg_temp.put('child_token',a->>'token');
 perform pg_temp.assert(length(a->>'token')=64,'Child token has 256-bit entropy representation');
 a:=public.create_relationship_invite(pg_temp.ctx('learner_a')::uuid,'tutor@example.test','tutor');perform pg_temp.put('invite',a->>'token');
end;$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
do $$declare a jsonb;begin
 a:=public.create_learner('Leo fixture',6,'owl');perform pg_temp.put('learner_b',a->>'id');
 perform pg_temp.assert((select count(*)=1 from public.mr_learners),'RLS only own family');
 perform pg_temp.expect_error('select public.get_attempt('''||pg_temp.ctx('attempt')||''')','Stranger denied attempt');
 perform pg_temp.expect_error('select public.open_child_session('''||pg_temp.ctx('learner_a')||''')','Stranger denied child session');
 perform pg_temp.expect_error('select public.set_leaderboard_preference('''||pg_temp.ctx('learner_a')||''',true,''WrongNickname'')','Stranger cannot opt in child');
 perform pg_temp.expect_error('select public.export_learner_data('''||pg_temp.ctx('learner_a')||''')','Stranger cannot export child');
end;$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
do $$declare a jsonb;begin
 perform pg_temp.expect_error('select public.get_progress('''||pg_temp.ctx('learner_a')||''')','Unlinked tutor denied');
 a:=public.accept_relationship_invite(pg_temp.ctx('invite'));perform pg_temp.assert((a->>'accepted')::boolean,'Confirmed intended tutor accepts invite');
 perform pg_temp.assert(jsonb_array_length(public.app_bootstrap()->'learners')=1,'Tutor sees authorised learner');
 perform pg_temp.expect_error('select public.save_answer('''||pg_temp.ctx('attempt')||''','''||pg_temp.ctx('question')||''',''A'',1)','Tutor cannot impersonate child');
 perform public.assign_paper(pg_temp.ctx('learner_a')::uuid,pg_temp.ctx('paper')::uuid,null,'Fixture assignment');
 perform pg_temp.assert((select count(*)=1 from public.mr_assignments),'Active tutor can assign');
end;$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
do $$declare v uuid;begin select id into v from public.mr_tutor_grants where learner_id=pg_temp.ctx('learner_a')::uuid;perform public.revoke_tutor_grant(v);end;$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
select pg_temp.expect_error('select public.get_progress('''||pg_temp.ctx('learner_a')||''')','Revoked tutor immediately denied');
reset role;
select set_config('request.jwt.claim.sub','',true);select set_config('request.jwt.claim.role','anon',true);
set local role anon;
do $$declare a jsonb;b jsonb;c jsonb;v uuid;begin
 a:=public.app_bootstrap(pg_temp.ctx('child_token'));perform pg_temp.assert(jsonb_array_length(a->'learners')=1 and a->'profile'->>'role'='learner','Scoped child bootstrap without adult JWT');
 perform pg_temp.expect_error('select public.create_learner(''Injected'',5,''fox'')','Child cannot create profiles');
 perform pg_temp.expect_error('select * from public.mr_learners','Child cannot query personal tables');
 perform pg_temp.expect_error('select public.get_admin_overview()','Child cannot view admin');
 perform pg_temp.expect_error('select public.start_attempt('''||pg_temp.ctx('learner_b')||''','''||pg_temp.ctx('paper')||''',''practice'','''||pg_temp.ctx('child_token')||''')','Child token cannot switch learner');
 b:=public.save_answer(pg_temp.ctx('attempt')::uuid,pg_temp.ctx('question')::uuid,pg_temp.ctx('correct'),2,pg_temp.ctx('child_token'));
 perform pg_temp.assert((b->>'revision')::integer=2,'Answer saved with revision');
 b:=public.save_answer(pg_temp.ctx('attempt')::uuid,pg_temp.ctx('question')::uuid,'A',1,pg_temp.ctx('child_token'));
 perform pg_temp.assert((b->>'stale')::boolean and b->>'answer'=pg_temp.ctx('correct'),'Stale save does not overwrite latest');
 perform pg_temp.expect_error('select public.save_answer('''||pg_temp.ctx('attempt')||''','''||pg_temp.ctx('question')||''',''Z'',3,'''||pg_temp.ctx('child_token')||''')','Invalid option rejected','P0001');
 perform public.get_hint(pg_temp.ctx('attempt')::uuid,pg_temp.ctx('question')::uuid,pg_temp.ctx('child_token'));
 perform public.get_hint(pg_temp.ctx('attempt')::uuid,pg_temp.ctx('question')::uuid,pg_temp.ctx('child_token'));
 c:=public.submit_attempt(pg_temp.ctx('attempt')::uuid,'20000000-0000-0000-0000-000000000001',pg_temp.ctx('child_token'));
 perform pg_temp.assert((c->'result'->>'raw_score')::integer=1 and (c->'result'->>'max_score')::integer=8,'Server derives 1/8 from saved answers');
 perform pg_temp.assert((c->'result'->>'help_used')::integer=1,'Repeated hint counted once');
 perform pg_temp.assert(jsonb_array_length(c->'result'->'items')=8 and c::text like '%correct_answer%','Submitted review matches immutable answer pack');
 b:=public.submit_attempt(pg_temp.ctx('attempt')::uuid,'20000000-0000-0000-0000-000000000001',pg_temp.ctx('child_token'));perform pg_temp.assert(b=c,'Duplicate submit returns same result');
 a:=public.app_bootstrap(pg_temp.ctx('child_token'));perform pg_temp.assert((a->'learners'->0->'stats'->>'xp')::integer=50,'Submission XP awarded once');
 a:=public.start_attempt(pg_temp.ctx('learner_a')::uuid,pg_temp.ctx('paper')::uuid,'independent',pg_temp.ctx('child_token'));v:=(a->'attempt'->>'id')::uuid;perform pg_temp.put('zero_attempt',v::text);
 perform pg_temp.expect_error('select public.get_hint('''||v||''','''||pg_temp.ctx('question')||''','''||pg_temp.ctx('child_token')||''')','Independent mode denies hints','P0001');
 c:=public.submit_attempt(v,'20000000-0000-0000-0000-000000000002',pg_temp.ctx('child_token'));perform pg_temp.assert((c->'result'->>'raw_score')::integer=0,'Zero stays zero');
 a:=public.get_progress(pg_temp.ctx('learner_a')::uuid,pg_temp.ctx('child_token'));perform pg_temp.assert(jsonb_array_length(a->'attempts')=2 and jsonb_array_length(a->'mistakes')=8,'Reports use real attempt evidence');
 perform public.review_vocabulary(pg_temp.ctx('word')::uuid,3,pg_temp.ctx('learner_a')::uuid,pg_temp.ctx('child_token'));
 perform public.review_vocabulary(pg_temp.ctx('word')::uuid,3,pg_temp.ctx('learner_a')::uuid,pg_temp.ctx('child_token'));
 a:=public.app_bootstrap(pg_temp.ctx('child_token'));perform pg_temp.assert((a->'learners'->0->'stats'->>'xp')::integer=105,'Vocabulary cannot repeatedly farm XP');
 a:=public.get_leaderboard('weekly',pg_temp.ctx('child_token'));perform pg_temp.assert(jsonb_array_length(a->'entries')=0,'No leaderboard before sufficient opt-ins');
end;$$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);select set_config('request.jwt.claim.role','authenticated',true);
set local role authenticated;
do $$declare a jsonb;b jsonb;begin
 a:=public.create_print_manifest(pg_temp.ctx('paper')::uuid);perform pg_temp.put('manifest',a->'manifest'->>'id');
 perform pg_temp.assert(jsonb_array_length(a->'manifest'->'content_manifest')=8 and jsonb_array_length(a->'answer_pack')=8,'Print and key have matching counts');
 b:=public.record_offline_result(pg_temp.ctx('learner_a')::uuid,pg_temp.ctx('manifest')::uuid,6,8,'Parent entered paper score');perform pg_temp.put('offline',b->>'id');
 perform pg_temp.assert(b->>'verified_at' is null,'Offline entry initially unverified');
 b:=public.verify_offline_result((b->>'id')::uuid,'Checked each answer against the matching answer pack');perform pg_temp.assert(b->>'verified_at' is not null,'Separate adult verification recorded');
 a:=public.get_progress(pg_temp.ctx('learner_a')::uuid);perform pg_temp.assert(jsonb_array_length(a->'offline_results')=1,'Verified offline report separate');
 perform public.verify_offline_result(pg_temp.ctx('offline')::uuid,'Repeated verification is idempotent');
 a:=public.app_bootstrap();perform pg_temp.assert((a->'learners'->0->'stats'->>'xp')::integer=130,'Offline reward awarded once');
 perform public.send_encouragement(pg_temp.ctx('learner_a')::uuid,'Great effort taking your time today.');
 a:=public.app_bootstrap();perform pg_temp.assert(jsonb_array_length(a->'encouragements')=1,'Saved encouragement delivered in child data');
 a:=public.export_learner_data(pg_temp.ctx('learner_a')::uuid);perform pg_temp.assert(a->'learner'->>'id'=pg_temp.ctx('learner_a') and jsonb_array_length(a->'attempts')=2,'Export only own learner');
 perform public.set_learner_settings(pg_temp.ctx('learner_a')::uuid,25);
 a:=public.start_attempt(pg_temp.ctx('learner_a')::uuid,pg_temp.ctx('paper')::uuid,'timed');perform pg_temp.put('timed_attempt',a->'attempt'->>'id');
 perform pg_temp.assert((a->'attempt'->>'extra_time_percent')::integer=25,'Accommodation snapshotted');
 perform pg_temp.assert(extract(epoch from ((a->'attempt'->>'deadline_at')::timestamptz-(a->'attempt'->>'started_at')::timestamptz))=750,'Deadline includes adult approved extra time');
end;$$;
reset role;
update public.mr_attempts set deadline_at=now()-interval '1 minute' where id=pg_temp.ctx('timed_attempt')::uuid;
update public.mr_profiles set disabled_at=now() where id='10000000-0000-0000-0000-000000000001';
set local role authenticated;
select pg_temp.expect_error('select public.revoke_parent_link('''||pg_temp.ctx('learner_a')||''',''10000000-0000-0000-0000-000000000002'')','Disabled owner cannot revoke another link');
select pg_temp.assert((select count(*)=0 from public.mr_profiles),'Disabled direct profile read denied');
select pg_temp.assert((select count(*)=0 from public.mr_parent_learner_links),'Disabled direct link read denied');
select pg_temp.expect_error('select public.app_bootstrap('''||pg_temp.ctx('child_token')||''')','Disabled parent invalidates child capability');
reset role;update public.mr_profiles set disabled_at=null where id='10000000-0000-0000-0000-000000000001';
set local role authenticated;
select pg_temp.expect_error('select public.save_answer('''||pg_temp.ctx('timed_attempt')||''','''||pg_temp.ctx('question')||''',''A'',1)','Late timed answer rejected','P0001');
select pg_temp.assert((public.submit_attempt(pg_temp.ctx('timed_attempt')::uuid,'20000000-0000-0000-0000-000000000003')->'result'->>'raw_score')::integer=0,'Expired attempt can submit saved answers');
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000004',true);
do $$declare a jsonb;b jsonb;v uuid;begin
 a:=public.save_question_draft('Mathematics','Addition','What is 1 + 1?','[{"id":"A","text":"1"},{"id":"B","text":"2"},{"id":"C","text":"3"},{"id":"D","text":"4"}]','B','One plus one equals two.','Original fixture for testing only.');v:=(a->'version'->>'id')::uuid;
 perform pg_temp.expect_error('select public.publish_question('''||v||''')','Draft cannot publish','P0001');perform public.submit_question_for_review(v);
 perform pg_temp.expect_error('select public.review_question('''||v||''',true,''{}'',null)','Null review note rejected','P0001');
 perform pg_temp.expect_error('select public.review_question('''||v||''',true,''{}'',''Checked this fixture.'')','Incomplete review checklist rejected','P0001');
 a:=public.review_question(v,true,'{"accuracy":true,"answer":true,"explanation":true,"age_appropriate":true,"rights":true,"accessibility":true}','Fixture reviewer checked this exact version.');perform pg_temp.assert(a->>'status'='approved','Exact version approves after human checklist');
 a:=public.publish_question(v);perform pg_temp.assert(a->>'status'='published','Approved version publishes');
 b:=public.revise_question(v,'What is 1 + 2?','[{"id":"A","text":"1"},{"id":"B","text":"2"},{"id":"C","text":"3"},{"id":"D","text":"4"}]','C','One plus two equals three.','Original revised fixture.');perform pg_temp.assert(b->'version'->>'status'='draft' and b->'version'->>'approved_by' is null,'Revision invalidates approval');
 perform pg_temp.expect_error('select public.withdraw_question('''||v||''',null)','Null withdrawal reason rejected','P0001');
 perform public.withdraw_question(pg_temp.ctx('question')::uuid,'Technical withdrawal for historical snapshot test.');
end;$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
do $$declare a jsonb;begin
 a:=public.get_attempt(pg_temp.ctx('attempt')::uuid);perform pg_temp.assert((a->'result'->>'raw_score')::integer=1 and (a->'result'->'items'->0->>'withdrawn')::boolean,'Withdrawal preserves historical result and shows notice');
 perform pg_temp.expect_error('select public.start_attempt('''||pg_temp.ctx('learner_a')||''','''||pg_temp.ctx('paper')||''',''independent'')','Withdrawn question excluded from new attempt','P0001');
end;$$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000005',true);
select pg_temp.assert((public.get_admin_overview()->'counts'->>'accounts')::integer>=5,'Audited admin overview available');
reset role;
select pg_temp.assert(not has_function_privilege('anon','public.save_question_draft(text,text,text,jsonb,text,text,text,text)','EXECUTE'),'Anon no editorial execution grant');
select pg_temp.assert(not has_function_privilege('authenticated','public.run_housekeeping()','EXECUTE'),'No browser housekeeping execution');
select pg_temp.assert(not has_table_privilege('authenticated','public.mr_attempts','UPDATE'),'No direct trusted score update grant');
select pg_temp.assert((select bool_and(relrowsecurity) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'mr_%' and c.relkind='r'),'All application tables have RLS');
select count(*) as passed_assertions from pg_temp.mr_test_results;
rollback;
