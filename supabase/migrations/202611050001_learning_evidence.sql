-- Learning evidence is separate from marks. No behavioural judgement is stored as a fact.
create table public.mr_learning_events (
 id uuid primary key, attempt_id uuid not null references public.mr_attempts(id) on delete cascade,
 question_version_id uuid not null, session_id uuid not null, sequence integer not null check(sequence>0),
 kind text not null check(kind in ('view','decision','interval','leave','visibility','flag','hint')),
 active_ms integer not null default 0 check(active_ms between 0 and 21600000),
 elapsed_ms integer not null default 0 check(elapsed_ms between 0 and 21600000),
 remaining_ms integer check(remaining_ms between 0 and 21600000),window_ms integer check(window_ms between 0 and 21600000),
 capture_gap boolean not null default false, visible boolean not null default true, received_at timestamptz not null default now(),
 check(active_ms<=elapsed_ms), unique(attempt_id,session_id,sequence)
);
create index learning_events_attempt_idx on public.mr_learning_events(attempt_id,question_version_id,received_at);
create table public.mr_answer_history (
 attempt_id uuid not null references public.mr_attempts(id) on delete cascade,
 question_version_id uuid not null, revision integer not null, answer text,
 saved_at timestamptz not null, primary key(attempt_id,question_version_id,revision)
);
create function myrank_private.retain_answer_history() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.mr_answer_history values(new.attempt_id,new.question_version_id,new.revision,new.answer,new.saved_at) on conflict do nothing;
 return new;
end; $$;
create trigger retain_response_history after insert or update on public.mr_responses for each row execute function myrank_private.retain_answer_history();

create table public.mr_question_features (
 question_version_id uuid primary key references public.mr_question_versions(id), topic text not null,
 prerequisites text[] not null default '{}', misconceptions jsonb not null default '{}',
 reviewed_by uuid not null references public.mr_profiles(id), reviewed_at timestamptz not null default now()
);
create table public.mr_behaviour_models (
 id uuid primary key default gen_random_uuid(), artifact jsonb not null,
 approved_by uuid not null references public.mr_profiles(id), approved_at timestamptz not null default now(),
 active boolean not null default true
);
create unique index one_active_behaviour_model on public.mr_behaviour_models(active) where active;
create table public.mr_offline_item_responses (
 result_id uuid not null references public.mr_offline_results(id) on delete cascade,
 question_version_id uuid not null, answer text check(answer in ('A','B','C','D') or answer is null),
 is_correct boolean not null, primary key(result_id,question_version_id)
);
alter table public.mr_learning_events enable row level security;
alter table public.mr_answer_history enable row level security;
alter table public.mr_question_features enable row level security;
alter table public.mr_behaviour_models enable row level security;
alter table public.mr_offline_item_responses enable row level security;
revoke all on public.mr_learning_events,public.mr_answer_history,public.mr_question_features,public.mr_behaviour_models,public.mr_offline_item_responses from public,anon,authenticated;

create function public.record_learning_events(p_attempt_id uuid,p_events jsonb,p_child_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.mr_attempts; e jsonb; n integer:=0; v_kind text; v_active integer; v_elapsed integer; v_id uuid; v_session uuid; v_q uuid; v_sequence integer;
begin
 select * into a from public.mr_attempts where id=p_attempt_id for update;
 if a.id is null then raise exception 'Attempt unavailable' using errcode='42501'; end if;
 perform myrank_private.require_learner(a.learner_id,p_child_token,true);
 perform myrank_private.consume_limit('learning_events',120,60,p_child_token);
 if jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events)>40 or octet_length(p_events::text)>65536 then raise exception 'Send at most forty learning events'; end if;
 if a.status<>'in_progress' then return jsonb_build_object('accepted',0,'closed',true); end if;
 for e in select value from jsonb_array_elements(p_events) loop
  v_q:=(e->>'question_version_id')::uuid; v_kind:=e->>'kind';
  v_id:=(e->>'id')::uuid; v_session:=(e->>'session_id')::uuid; v_sequence:=(e->>'sequence')::integer;
  if v_id is null or v_session is null or v_sequence is null then raise exception 'Event references required'; end if;
  if v_kind not in ('view','decision','interval','leave','visibility','flag','hint') or v_kind is null then raise exception 'Unknown learning event'; end if;
  if not exists(select 1 from myrank_private.attempt_keys where attempt_id=a.id and question_version_id=v_q) then raise exception 'Question is not in this attempt'; end if;
  v_active:=coalesce((e->>'active_ms')::integer,0);v_elapsed:=coalesce((e->>'elapsed_ms')::integer,0);
  if v_active<0 or v_active>v_elapsed or v_elapsed>21600000 or v_elapsed<0 then raise exception 'Invalid timing evidence'; end if;
  -- Client timing is an observation, not attestation. Reject impossible wall-clock totals.
  if v_elapsed>greatest(0,extract(epoch from now()-a.started_at)*1000)+10000 then raise exception 'Timing exceeds the attempt duration'; end if;
  if not exists(select 1 from public.mr_learning_events where id=v_id) and (select count(*) from public.mr_learning_events where attempt_id=a.id)>=5000 then raise exception 'Timing record limit reached for this activity'; end if;
  insert into public.mr_learning_events(id,attempt_id,question_version_id,session_id,sequence,kind,active_ms,elapsed_ms,remaining_ms,window_ms,visible,capture_gap)
  values(v_id,a.id,v_q,v_session,v_sequence,v_kind,v_active,v_elapsed,(e->>'remaining_ms')::integer,(e->>'window_ms')::integer,coalesce((e->>'visible')::boolean,true),coalesce((e->>'capture_gap')::boolean,false)) on conflict do nothing;
  if found then n:=n+1; end if;
 end loop;
 return jsonb_build_object('accepted',n,'source','browser_reported');
end; $$;

create function public.save_question_features(p_version_id uuid,p_topic text,p_prerequisites text[] default '{}',p_misconceptions jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare q public.mr_question_versions;
begin
 perform myrank_private.require_role(array['editor','admin']);
 select * into q from public.mr_question_versions where id=p_version_id;
 if q.id is null then raise exception 'Question unavailable'; end if;
 if exists(select 1 from public.mr_question_features where question_version_id=q.id) then raise exception 'Reviewed metadata is immutable. Create a revised question version.'; end if;
 if length(trim(p_topic)) not between 2 and 100 or coalesce(array_length(p_prerequisites,1),0)>12 or exists(select 1 from unnest(p_prerequisites) x where x is null or length(trim(x)) not between 2 and 100) or jsonb_typeof(p_misconceptions) is distinct from 'object' then raise exception 'Invalid learning metadata'; end if;
 if exists(select 1 from jsonb_each_text(p_misconceptions) where key not in ('A','B','C','D') or length(value)>160 or key=(select correct_answer from myrank_private.answer_keys where question_version_id=q.id)) then raise exception 'Tag incorrect options only, with a short misconception'; end if;
 insert into public.mr_question_features values(q.id,trim(p_topic),p_prerequisites,p_misconceptions,auth.uid(),now());
 perform myrank_private.audit('question.features_reviewed',q.id);
 return jsonb_build_object('saved',true);
end; $$;

create function public.approve_behaviour_model(p_artifact jsonb,p_review_note text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_metrics jsonb; v_data jsonb;
begin
 perform myrank_private.require_role(array['admin']);
 v_metrics:=p_artifact->'evaluation';v_data:=p_artifact->'dataset';
 if p_artifact->>'schema' is distinct from 'myrank-response-logit-v1' or p_artifact->>'feature_version' is distinct from 'response-process-v1' then raise exception 'Unsupported model'; end if;
 if v_data->>'source'<>'reviewed_pilot' or coalesce((v_data->>'reviewed')::boolean,false) is not true or coalesce((v_data->>'rows')::integer,0)<1000 or coalesce((v_data->>'learners')::integer,0)<30 then raise exception 'Reviewed pilot data required. Synthetic models cannot be activated.'; end if;
 if v_data->>'sha256' is null or length(v_data->>'sha256')<>64 or length(coalesce(p_review_note,'')) not between 40 and 1000 or octet_length(p_artifact::text)>131072 then raise exception 'Dataset digest and validation review required'; end if;
 if v_metrics->>'partition_policy' is distinct from 'learner-hash-mod4-v1' or v_metrics->>'threshold_source' is distinct from 'separate-learner-validation' or v_metrics->>'split' is distinct from 'learner-held-out' or coalesce((v_metrics->>'rows')::integer,0)<200 or coalesce((v_metrics->>'learners')::integer,0)<10 or coalesce((v_metrics->>'negative_count')::integer,0)<100 or coalesce((v_metrics->>'positive_count')::integer,0)<40 then raise exception 'An independent held-out evaluation is required'; end if;
 if coalesce((v_metrics->>'false_positive_upper95')::numeric,1) not between 0 and .05 or coalesce((v_metrics->>'recall')::numeric,0) not between .5 and 1 then raise exception 'Model does not meet release evaluation gates'; end if;
 if coalesce(jsonb_array_length(p_artifact->'weights'),0)<>6 or coalesce(jsonb_array_length(p_artifact->'means'),0)<>6 or coalesce(jsonb_array_length(p_artifact->'scales'),0)<>6 then raise exception 'Invalid coefficient dimensions'; end if;
 if exists(select 1 from jsonb_array_elements(p_artifact->'weights') x where jsonb_typeof(x)<>'number' or abs(x::text::numeric)>1000) or exists(select 1 from jsonb_array_elements(p_artifact->'means') x where jsonb_typeof(x)<>'number' or abs(x::text::numeric)>100000000) or exists(select 1 from jsonb_array_elements(p_artifact->'scales') x where jsonb_typeof(x)<>'number' or x::text::numeric<=0) then raise exception 'Invalid model coefficients'; end if;
 if jsonb_typeof(p_artifact->'intercept') is distinct from 'number' or abs((p_artifact->>'intercept')::numeric)>1000 or jsonb_typeof(p_artifact->'context'->'year_groups') is distinct from 'array' or jsonb_array_length(p_artifact->'context'->'year_groups')=0 then raise exception 'Coefficient and validated year groups required'; end if;
 if jsonb_typeof(p_artifact->'context'->'modes') is distinct from 'array' or jsonb_array_length(p_artifact->'context'->'modes')=0 or exists(select 1 from jsonb_array_elements_text(p_artifact->'context'->'modes') m where m not in ('practice','independent','timed')) then raise exception 'Explicit validated modes required'; end if;
 if coalesce((p_artifact->>'threshold')::numeric,0) not between .5 and 1 or coalesce(p_artifact->>'validation_context','')='' then raise exception 'Threshold and validation context required'; end if;
 update public.mr_behaviour_models set active=false where active;
 insert into public.mr_behaviour_models(artifact,approved_by) values(p_artifact,auth.uid()) returning id into v_id;
 perform myrank_private.audit('model.approved',v_id,null,jsonb_build_object('review',p_review_note,'dataset',v_data->>'sha256'));
 return jsonb_build_object('id',v_id,'active',true);
end; $$;

create function public.record_offline_answers(p_learner_id uuid,p_manifest_id uuid,p_answers jsonb,p_note text default '') returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.mr_print_manifests; v_id uuid; v_score integer; v_key jsonb;
begin
 if not myrank_private.can_assign(p_learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into m from public.mr_print_manifests where id=p_manifest_id and created_by=auth.uid();
 if m.id is null then raise exception 'Print manifest unavailable' using errcode='42501'; end if;
 if jsonb_typeof(p_answers)<>'array' or jsonb_array_length(p_answers)<>m.max_score then raise exception 'Record one answer or blank for every question'; end if;
 if (select count(distinct value->>'question_version_id') from jsonb_array_elements(p_answers))<>m.max_score then raise exception 'Duplicate or missing questions'; end if;
 if exists(select 1 from jsonb_array_elements(p_answers) x where not exists(select 1 from jsonb_array_elements(m.content_manifest) q where q->>'id'=x->>'question_version_id') or coalesce(x->>'answer','') not in ('','A','B','C','D')) then raise exception 'Invalid paper answers'; end if;
 select answer_pack into v_key from myrank_private.print_keys where manifest_id=m.id;
 select count(*) filter(where a->>'answer'=k->>'correct_answer') into v_score from jsonb_array_elements(p_answers) a join jsonb_array_elements(v_key) k on k->>'question_version_id'=a->>'question_version_id';
 insert into public.mr_offline_results(learner_id,manifest_id,raw_score,max_score,recorded_by,note) values(p_learner_id,m.id,v_score,m.max_score,auth.uid(),p_note) returning id into v_id;
 insert into public.mr_offline_item_responses(result_id,question_version_id,answer,is_correct)
 select v_id,(a->>'question_version_id')::uuid,nullif(a->>'answer',''),coalesce(a->>'answer'=k->>'correct_answer',false) from jsonb_array_elements(p_answers) a join jsonb_array_elements(v_key) k on k->>'question_version_id'=a->>'question_version_id';
 perform myrank_private.audit('offline.answers_recorded',v_id,p_learner_id);
 return jsonb_build_object('id',v_id,'raw_score',v_score,'max_score',m.max_score,'verified',false);
end; $$;

create function public.get_learning_evidence(p_learner_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(myrank_private.can_review_pilot(p_learner_id),false) then perform myrank_private.require_learner(p_learner_id,null,false); end if;
 return jsonb_build_object('schema','learning-evidence-v1','generated_at',now(),'window','Most recent 100 submitted online activities; offline results shown separately',
 'model',(select jsonb_build_object('id',id,'artifact',artifact,'approved_at',approved_at) from public.mr_behaviour_models where active),
 'observations',(select coalesce(jsonb_agg(to_jsonb(s) order by s.submitted_at,s.position),'[]') from (
  select a.id as attempt_id,a.paper_id,a.title,a.mode,a.submitted_at,a.started_at,a.deadline_at,a.extra_time_percent,a.max_score,(select year_group from public.mr_learners where id=p_learner_id) as year_group,
  (i.item->>'position')::integer as position,k.question_version_id,q.question_id as family_id,q.status as content_status,
  i.item->>'subject' as subject,i.item->>'skill' as skill,coalesce(f.topic,i.item->>'skill') as topic,c.difficulty,
  i.item->>'stem' as stem,q.options,r.answer,coalesce(r.answer=k.correct_answer,false) as correct,k.correct_answer,k.explanation,
  f.misconceptions->>r.answer as misconception,
  exists(select 1 from public.mr_help_events h where h.attempt_id=a.id and h.question_version_id=k.question_version_id) as helped,
  (select count(*) from public.mr_answer_history h where h.attempt_id=a.id and h.question_version_id=k.question_version_id) as recorded_revisions,
  (select count(*) from public.mr_attempts a2 join myrank_private.attempt_keys k2 on k2.attempt_id=a2.id join public.mr_question_versions q2 on q2.id=k2.question_version_id where a2.learner_id=a.learner_id and a2.status='submitted' and a2.submitted_at<a.submitted_at and q2.question_id=q.question_id) + (select count(*) from public.mr_offline_results off join public.mr_print_manifests pm on pm.id=off.manifest_id cross join lateral jsonb_array_elements(pm.content_manifest) pi join public.mr_question_versions pq on pq.id=(pi->>'id')::uuid where off.learner_id=a.learner_id and off.verified_at is not null and off.created_at<a.started_at and pq.question_id=q.question_id) as previous_exposures,
  (select coalesce(jsonb_agg(jsonb_build_object('kind',e.kind,'active_ms',e.active_ms,'elapsed_ms',e.elapsed_ms,'remaining_ms',e.remaining_ms,'window_ms',e.window_ms,'visible',e.visible,'capture_gap',e.capture_gap,'session_id',e.session_id,'sequence',e.sequence,'received_at',e.received_at) order by e.received_at,e.sequence),'[]') from public.mr_learning_events e where e.attempt_id=a.id and e.question_version_id=k.question_version_id and e.kind in ('view','decision','visibility','hint','flag')) as events,
  (select coalesce(jsonb_agg(jsonb_build_object('answer',h.answer,'revision',h.revision,'saved_at',h.saved_at) order by h.revision),'[]') from public.mr_answer_history h where h.attempt_id=a.id and h.question_version_id=k.question_version_id) as answer_history,
  'online_server_marked'::text as source
  from (select * from public.mr_attempts where learner_id=p_learner_id and status='submitted' order by submitted_at desc limit 100) a join myrank_private.attempt_keys k on k.attempt_id=a.id
  join public.mr_question_versions q on q.id=k.question_version_id join public.mr_questions c on c.id=q.question_id
  cross join lateral jsonb_array_elements(a.content_manifest) i(item)
  left join public.mr_responses r on r.attempt_id=a.id and r.question_version_id=k.question_version_id
  left join public.mr_question_features f on f.question_version_id=k.question_version_id
  where a.learner_id=p_learner_id and a.status='submitted' and i.item->>'id'=k.question_version_id::text
 ) s),
 'offline',(select coalesce(jsonb_agg(to_jsonb(s)),'[]') from (
  select o.id as attempt_id,m.title,o.created_at as submitted_at,o.verified_at,'offline_adult_verified'::text as source,
  r.question_version_id,q.question_id as family_id,q.status as content_status,r.answer,r.is_correct as correct,i.item->>'subject' as subject,i.item->>'skill' as skill,
  coalesce(f.topic,i.item->>'skill') as topic,c.difficulty,f.misconceptions->>r.answer as misconception
  from public.mr_offline_results o join public.mr_print_manifests m on m.id=o.manifest_id
  join public.mr_offline_item_responses r on r.result_id=o.id join public.mr_question_versions q on q.id=r.question_version_id
  join public.mr_questions c on c.id=q.question_id cross join lateral jsonb_array_elements(m.content_manifest) i(item)
  left join public.mr_question_features f on f.question_version_id=r.question_version_id
  where o.learner_id=p_learner_id and o.verified_at is not null and i.item->>'id'=r.question_version_id::text
 ) s));
end; $$;
revoke all on function public.record_learning_events(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.record_learning_events(uuid,jsonb,text) to anon,authenticated;
revoke all on function public.get_learning_evidence(uuid),public.record_offline_answers(uuid,uuid,jsonb,text),public.save_question_features(uuid,text,text[],jsonb),public.approve_behaviour_model(jsonb,text) from public,anon,authenticated;
grant execute on function public.get_learning_evidence(uuid),public.record_offline_answers(uuid,uuid,jsonb,text),public.save_question_features(uuid,text,text[],jsonb),public.approve_behaviour_model(jsonb,text) to authenticated;
revoke all on function myrank_private.retain_answer_history() from public,anon,authenticated;
