create table public.mr_assessment_settings (
 paper_id uuid primary key references public.mr_papers(id),
 kind text not null default 'practice' check(kind in ('practice','mock','synonyms','antonyms','cloze')),
 format_label text not null default '', sections jsonb not null default '[]',
 instructions text not null default '', reviewed_by uuid references public.mr_profiles(id), reviewed_at timestamptz
);
create table public.mr_attempt_context (
 attempt_id uuid primary key references public.mr_attempts(id) on delete cascade,
 kind text not null,format_label text not null,instructions text not null,configuration_snapshot jsonb not null
);
alter table public.mr_attempt_context enable row level security;
revoke all on public.mr_attempt_context from public,anon,authenticated;
create table public.mr_attempt_sections (
 attempt_id uuid not null references public.mr_attempts(id) on delete cascade,
 section_index integer not null, title text not null, first_position integer not null,last_position integer not null,
 duration_seconds integer not null check(duration_seconds>0),started_at timestamptz,deadline_at timestamptz,closed_at timestamptz,
 primary key(attempt_id,section_index)
);
alter table public.mr_assessment_settings enable row level security;
alter table public.mr_attempt_sections enable row level security;
revoke all on public.mr_assessment_settings,public.mr_attempt_sections from public,anon,authenticated;

create function public.configure_assessment(p_paper_id uuid,p_kind text,p_format_label text default '',p_sections jsonb default '[]',p_instructions text default '') returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.mr_papers; s jsonb; v_position integer:=1;v_end integer;v_duration integer;v_seconds integer:=0;v_count integer;
begin
 perform myrank_private.require_role(array['admin','editor']);
 select * into p from public.mr_papers where id=p_paper_id;
 if p.id is null then raise exception 'Paper unavailable'; end if;
 if p_kind not in ('practice','mock','synonyms','antonyms','cloze') then raise exception 'Unknown activity type'; end if;
 if length(p_format_label)>100 or length(p_instructions)>3000 or jsonb_typeof(p_sections)<>'array' or jsonb_array_length(p_sections)>12 then raise exception 'Invalid assessment configuration'; end if;
 select count(*) into v_count from public.mr_paper_items where paper_id=p.id;
 if p_kind='mock' then
  if jsonb_array_length(p_sections)=0 or length(trim(p_format_label))<3 or length(trim(p_instructions))<10 then raise exception 'Mock format, instructions and sections required'; end if;
  for s in select value from jsonb_array_elements(p_sections) loop
   v_end:=(s->>'last_position')::integer;v_duration:=(s->>'duration_seconds')::integer;
   if (s->>'first_position')::integer is distinct from v_position or v_end is null or v_end<v_position or v_end>v_count or v_duration is null or v_duration<30 or v_duration>10800 or length(coalesce(s->>'title','')) not between 1 and 100 then raise exception 'Sections must cover each question exactly once, in order, with valid timing'; end if;
   v_position:=v_end+1;v_seconds:=v_seconds+v_duration;
  end loop;
  if v_position<>v_count+1 or v_seconds>10800 then raise exception 'Section coverage or total duration is invalid'; end if;
  update public.mr_papers set duration_minutes=ceil(v_seconds/60.0) where id=p.id;
 elsif jsonb_array_length(p_sections)>0 then raise exception 'Only mocks use locked sections'; end if;
 insert into public.mr_assessment_settings values(p.id,p_kind,p_format_label,p_sections,p_instructions,auth.uid(),now())
 on conflict(paper_id) do update set kind=excluded.kind,format_label=excluded.format_label,sections=excluded.sections,instructions=excluded.instructions,reviewed_by=excluded.reviewed_by,reviewed_at=now();
 perform myrank_private.audit('assessment.configured',p.id,null,jsonb_build_object('kind',p_kind));
 return jsonb_build_object('saved',true);
end; $$;

alter function public.start_attempt(uuid,uuid,text,text) set schema myrank_private;
alter function myrank_private.start_attempt(uuid,uuid,text,text) rename to start_attempt_base;
revoke all on function myrank_private.start_attempt_base(uuid,uuid,text,text) from public,anon,authenticated;
alter function myrank_private.attempt_payload(uuid) rename to attempt_payload_base;
create function myrank_private.attempt_payload(p_attempt_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select myrank_private.attempt_payload_base(p_attempt_id)||jsonb_build_object(
 'server_now',now(),'sections',(select coalesce(jsonb_agg(to_jsonb(s) order by section_index),'[]') from public.mr_attempt_sections s where attempt_id=p_attempt_id),
 'assessment',coalesce((select jsonb_build_object('kind',c.kind,'format_label',c.format_label,'instructions',c.instructions) from public.mr_attempt_context c where c.attempt_id=p_attempt_id),jsonb_build_object('kind','practice','format_label','','instructions','')));
$$;
create function public.start_attempt(p_learner_id uuid,p_paper_id uuid,p_mode text default 'practice',p_child_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.mr_assessment_settings; result jsonb; a public.mr_attempts; s jsonb; idx integer:=0;v_duration integer;v_total integer:=0;
begin
 perform myrank_private.require_learner(p_learner_id,p_child_token,true);
 select * into a from public.mr_attempts where learner_id=p_learner_id and paper_id=p_paper_id and mode=p_mode and status='in_progress';
 if a.id is not null then return myrank_private.attempt_payload(a.id); end if;
 select * into c from public.mr_assessment_settings where paper_id=p_paper_id;
 if c.kind='mock' and p_mode<>'timed' then raise exception 'Mock assessments require timed mode'; end if;
 result:=myrank_private.start_attempt_base(p_learner_id,p_paper_id,p_mode,p_child_token);
 select * into a from public.mr_attempts where id=(result->'attempt'->>'id')::uuid for update;
 insert into public.mr_attempt_context(attempt_id,kind,format_label,instructions,configuration_snapshot) values(a.id,coalesce(c.kind,'practice'),coalesce(c.format_label,''),coalesce(c.instructions,''),coalesce(to_jsonb(c),'{}')) on conflict do nothing;
 if c.kind='mock' and not exists(select 1 from public.mr_attempt_sections where attempt_id=a.id) then
  for s in select value from jsonb_array_elements(c.sections) loop
   idx:=idx+1;v_duration:=round((s->>'duration_seconds')::numeric*(1+a.extra_time_percent/100.0));v_total:=v_total+v_duration;
   insert into public.mr_attempt_sections values(a.id,idx,s->>'title',(s->>'first_position')::integer,(s->>'last_position')::integer,v_duration,case when idx=1 then a.started_at end,case when idx=1 then a.started_at+make_interval(secs=>v_duration) end,null);
  end loop;
  update public.mr_attempts set deadline_at=a.started_at+make_interval(secs=>v_total) where id=a.id;
 end if;
 return myrank_private.attempt_payload(a.id);
end; $$;

alter function public.save_answer(uuid,uuid,text,integer,text) set schema myrank_private;
alter function myrank_private.save_answer(uuid,uuid,text,integer,text) rename to save_answer_base;
revoke all on function myrank_private.save_answer_base(uuid,uuid,text,integer,text) from public,anon,authenticated;
create function public.save_answer(p_attempt_id uuid,p_question_version_id uuid,p_answer text,p_revision integer default 1,p_child_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.mr_attempts; s public.mr_attempt_sections; v_position integer;
begin
 select * into a from public.mr_attempts where id=p_attempt_id for update;
 if a.id is null then raise exception 'Attempt unavailable' using errcode='42501'; end if;
 perform myrank_private.require_learner(a.learner_id,p_child_token,true);
 if exists(select 1 from public.mr_attempt_sections where attempt_id=a.id) then
  select * into s from public.mr_attempt_sections where attempt_id=a.id and closed_at is null order by section_index limit 1;
  select (x->>'position')::integer into v_position from jsonb_array_elements(a.content_manifest) x where x->>'id'=p_question_version_id::text;
  if s.attempt_id is null or s.started_at is null or now()>=s.deadline_at or v_position is null or v_position not between s.first_position and s.last_position then raise exception 'This mock section is closed or not active'; end if;
 end if;
 return myrank_private.save_answer_base(p_attempt_id,p_question_version_id,p_answer,p_revision,p_child_token);
end; $$;

create function public.advance_mock_section(p_attempt_id uuid,p_expected_section integer,p_child_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.mr_attempts;s public.mr_attempt_sections;n public.mr_attempt_sections;v_start timestamptz;
begin
 select * into a from public.mr_attempts where id=p_attempt_id for update;
 if a.id is null then raise exception 'Attempt unavailable' using errcode='42501'; end if;
 perform myrank_private.require_learner(a.learner_id,p_child_token,true);
 if a.status='submitted' then return myrank_private.attempt_payload(a.id); end if;
 select * into s from public.mr_attempt_sections where attempt_id=a.id and closed_at is null order by section_index limit 1;
 if s.section_index is distinct from p_expected_section then return myrank_private.attempt_payload(a.id); end if;
 if not exists(select 1 from public.mr_attempt_sections where attempt_id=a.id and section_index>s.section_index) then raise exception 'Finish and submit the final section'; end if;
 v_start:=least(now(),s.deadline_at);
 update public.mr_attempt_sections set closed_at=now() where attempt_id=a.id and section_index=s.section_index;
 update public.mr_attempt_sections set started_at=v_start,deadline_at=least(a.deadline_at,v_start+make_interval(secs=>duration_seconds)) where attempt_id=a.id and section_index=s.section_index+1 returning * into n;
 perform myrank_private.audit('mock.section_advanced',a.id,a.learner_id,jsonb_build_object('section',s.section_index));
 return myrank_private.attempt_payload(a.id);
end; $$;

alter function public.submit_attempt(uuid,uuid,text) set schema myrank_private;
alter function myrank_private.submit_attempt(uuid,uuid,text) rename to submit_attempt_base;
revoke all on function myrank_private.submit_attempt_base(uuid,uuid,text) from public,anon,authenticated;
create function public.submit_attempt(p_attempt_id uuid,p_request_id uuid,p_child_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.mr_attempts;s public.mr_attempt_sections;v jsonb;
begin
 select * into a from public.mr_attempts where id=p_attempt_id for update;
 if a.id is null then raise exception 'Attempt unavailable' using errcode='42501'; end if;
 perform myrank_private.require_learner(a.learner_id,p_child_token,true);
 select * into s from public.mr_attempt_sections where attempt_id=a.id and closed_at is null order by section_index limit 1;
 if a.status='in_progress' and s.attempt_id is not null and now()<a.deadline_at and exists(select 1 from public.mr_attempt_sections where attempt_id=a.id and section_index>s.section_index) then raise exception 'Finish the current section before submitting the mock'; end if;
 v:=myrank_private.submit_attempt_base(p_attempt_id,p_request_id,p_child_token);
 update public.mr_attempt_sections set closed_at=coalesce(closed_at,now()) where attempt_id=a.id;
 return myrank_private.attempt_payload(a.id);
end; $$;

alter function public.app_bootstrap(text) set schema myrank_private;
alter function myrank_private.app_bootstrap(text) rename to app_bootstrap_base;
revoke all on function myrank_private.app_bootstrap_base(text) from public,anon,authenticated;
create function public.app_bootstrap(p_child_token text default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare b jsonb;v_papers jsonb;v_recent jsonb;v_active jsonb;
begin
 b:=myrank_private.app_bootstrap_base(p_child_token);
 select coalesce(jsonb_agg(p||jsonb_build_object('kind',coalesce(c.kind,'practice'),'format_label',c.format_label,'sections',coalesce(c.sections,'[]'),'instructions',c.instructions,'skills',(select coalesce(jsonb_agg(distinct q.skill),'[]') from public.mr_paper_items i join public.mr_question_versions v on v.id=i.question_version_id join public.mr_questions q on q.id=v.question_id where i.paper_id=(p->>'id')::uuid))),'[]') into v_papers from jsonb_array_elements(b->'papers') p left join public.mr_assessment_settings c on c.paper_id=(p->>'id')::uuid;
 select coalesce(jsonb_agg(a||jsonb_build_object('assessment_kind',coalesce(c.kind,'practice'),'format_label',c.format_label)),'[]') into v_recent from jsonb_array_elements(b->'recent_attempts') a left join public.mr_attempt_context c on c.attempt_id=(a->>'id')::uuid;
 select b->'active_attempt'||jsonb_build_object('assessment_kind',coalesce(c.kind,'practice')) into v_active from public.mr_attempt_context c where c.attempt_id=(b->'active_attempt'->>'id')::uuid;
 return b||jsonb_build_object('papers',v_papers,'recent_attempts',v_recent,'active_attempt',coalesce(v_active,b->'active_attempt'));
end; $$;
revoke all on function public.start_attempt(uuid,uuid,text,text),public.save_answer(uuid,uuid,text,integer,text),public.submit_attempt(uuid,uuid,text),public.advance_mock_section(uuid,integer,text),public.app_bootstrap(text) from public,anon,authenticated;
grant execute on function public.start_attempt(uuid,uuid,text,text),public.save_answer(uuid,uuid,text,integer,text),public.submit_attempt(uuid,uuid,text),public.advance_mock_section(uuid,integer,text),public.app_bootstrap(text) to anon,authenticated;
revoke all on function public.configure_assessment(uuid,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.configure_assessment(uuid,text,text,jsonb,text) to authenticated;
revoke all on function myrank_private.attempt_payload(uuid),myrank_private.attempt_payload_base(uuid) from public,anon,authenticated;
