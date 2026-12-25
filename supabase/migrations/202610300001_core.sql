-- MyRank connected core. Original implementation; no legacy users or unverified marks imported.
begin;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists myrank_private;
revoke all on schema myrank_private from public, anon, authenticated;
create table myrank_private.owner_bootstrap(email text primary key check(email=lower(email)),created_at timestamptz not null default now());
revoke all on myrank_private.owner_bootstrap from public,anon,authenticated;

create table public.mr_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(length(display_name) between 1 and 80),
 role text not null default 'parent' check(role in ('parent','tutor','editor','admin')),
 disabled_at timestamptz,
 created_at timestamptz not null default now()
);
create table public.mr_learners (
 id uuid primary key default gen_random_uuid(),
 display_name text not null check(length(display_name) between 1 and 50),
 year_group smallint check(year_group between 3 and 7),
 avatar text not null default 'fox' check(avatar in ('fox','owl','bear','cat','rocket','star')),
 created_by uuid not null references public.mr_profiles(id),
 created_at timestamptz not null default now()
);
create table public.mr_parent_learner_links (
 parent_id uuid not null references public.mr_profiles(id) on delete cascade,
 learner_id uuid not null references public.mr_learners(id) on delete cascade,
 relationship text not null default 'guardian' check(relationship in ('owner','guardian')),
 status text not null default 'active' check(status in ('active','revoked')),
 created_at timestamptz not null default now(),
 primary key(parent_id,learner_id)
);
create table public.mr_tutor_grants (
 id uuid primary key default gen_random_uuid(), learner_id uuid not null references public.mr_learners(id) on delete cascade,
 tutor_id uuid not null references public.mr_profiles(id) on delete cascade,
 granted_by uuid not null references public.mr_profiles(id),
 can_assign boolean not null default true, status text not null default 'active' check(status in ('active','revoked')),
 created_at timestamptz not null default now(), revoked_at timestamptz,
 unique(learner_id,tutor_id)
);
create table myrank_private.invitations (
 id uuid primary key default gen_random_uuid(), token_hash text not null unique,
 learner_id uuid not null references public.mr_learners(id) on delete cascade,
 email text not null, kind text not null check(kind in ('guardian','tutor')),
 created_by uuid not null references public.mr_profiles(id), expires_at timestamptz not null,
 accepted_at timestamptz, revoked_at timestamptz, created_at timestamptz not null default now()
);
create table myrank_private.child_sessions (
 id uuid primary key default gen_random_uuid(), token_hash text not null unique,
 learner_id uuid not null references public.mr_learners(id) on delete cascade,
 parent_id uuid not null references public.mr_profiles(id) on delete cascade,
 expires_at timestamptz not null, revoked_at timestamptz, created_at timestamptz not null default now()
);
create table public.mr_questions (
 id uuid primary key default gen_random_uuid(), subject text not null check(subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning')),
 skill text not null check(length(skill) between 1 and 100), difficulty text not null default 'foundation' check(difficulty in ('foundation','developing','stretch')),
 created_by uuid references public.mr_profiles(id), created_at timestamptz not null default now()
);
create table public.mr_question_versions (
 id uuid primary key default gen_random_uuid(), question_id uuid not null references public.mr_questions(id), version integer not null check(version>0),
 stem text not null check(length(stem) between 3 and 5000), options jsonb not null check(jsonb_typeof(options)='array' and jsonb_array_length(options)=4),
 status text not null default 'draft' check(status in ('draft','review','approved','published','rejected','withdrawn')),
 provenance text not null check(length(provenance) between 3 and 2000),
 created_by uuid references public.mr_profiles(id), approved_by uuid references public.mr_profiles(id), approved_at timestamptz,
 review_checks jsonb, review_note text, published_at timestamptz, withdrawn_at timestamptz,
 is_sample boolean not null default false, created_at timestamptz not null default now(), unique(question_id,version)
);
create table myrank_private.answer_keys (
 question_version_id uuid primary key references public.mr_question_versions(id),
 correct_answer text not null check(correct_answer in ('A','B','C','D')), explanation text not null check(length(explanation) between 3 and 5000)
);
create table public.mr_papers (
 id uuid primary key default gen_random_uuid(), title text not null check(length(title) between 3 and 120),
 subject text not null, description text not null default '', duration_minutes integer not null default 15 check(duration_minutes between 1 and 180),
 status text not null default 'draft' check(status in ('draft','published','withdrawn')),
 is_sample boolean not null default false, created_by uuid references public.mr_profiles(id), created_at timestamptz not null default now()
);
create table public.mr_paper_items (
 paper_id uuid not null references public.mr_papers(id) on delete cascade, position integer not null check(position>0),
 question_version_id uuid not null references public.mr_question_versions(id), primary key(paper_id,position), unique(paper_id,question_version_id)
);
create table public.mr_learner_settings (
 learner_id uuid primary key references public.mr_learners(id), extra_time_percent integer not null default 0 check(extra_time_percent in (0,25,50,100)),
 updated_by uuid not null references public.mr_profiles(id), updated_at timestamptz not null default now()
);
create table public.mr_attempts (
 id uuid primary key default gen_random_uuid(), learner_id uuid not null references public.mr_learners(id), paper_id uuid not null references public.mr_papers(id),
 title text not null, subject text not null, mode text not null check(mode in ('practice','independent','timed')),
 status text not null default 'in_progress' check(status in ('in_progress','submitted')),
 started_at timestamptz not null default now(), deadline_at timestamptz, submitted_at timestamptz,
 raw_score integer, max_score integer not null check(max_score>0), help_used integer not null default 0,
 submit_request_id uuid unique, extra_time_percent integer not null default 0, content_manifest jsonb not null,
 check(raw_score is null or raw_score between 0 and max_score)
);
create unique index one_active_paper_per_learner on public.mr_attempts(learner_id,paper_id,mode) where status='in_progress';
create table myrank_private.attempt_keys (
 attempt_id uuid not null references public.mr_attempts(id) on delete cascade, question_version_id uuid not null,
 correct_answer text not null, explanation text not null, primary key(attempt_id,question_version_id)
);
create table public.mr_responses (
 attempt_id uuid not null references public.mr_attempts(id) on delete cascade, question_version_id uuid not null,
 answer text check(answer in ('A','B','C','D')), revision integer not null check(revision>0), saved_at timestamptz not null default now(),
 primary key(attempt_id,question_version_id)
);
create table public.mr_assignments (
 id uuid primary key default gen_random_uuid(), learner_id uuid not null references public.mr_learners(id), paper_id uuid not null references public.mr_papers(id),
 assigned_by uuid not null references public.mr_profiles(id), due_date date, note text not null default '' check(length(note)<=1000),
 created_at timestamptz not null default now()
);
create table public.mr_encouragements (
 id uuid primary key default gen_random_uuid(), learner_id uuid not null references public.mr_learners(id), sent_by uuid not null references public.mr_profiles(id),
 message text not null check(length(message) between 1 and 240), created_at timestamptz not null default now()
);
create table public.mr_vocabulary_words (
 id uuid primary key default gen_random_uuid(), word text not null unique, meaning text not null, example text not null,
 subject text not null default 'English', status text not null default 'published' check(status in ('draft','published'))
);
create table public.mr_vocabulary_reviews (
 learner_id uuid not null references public.mr_learners(id), word_id uuid not null references public.mr_vocabulary_words(id),
 rating integer not null check(rating between 1 and 3), reviews integer not null default 1, next_review_at timestamptz not null,
 reviewed_at timestamptz not null default now(), primary key(learner_id,word_id)
);
create table public.mr_print_manifests (
 id uuid primary key default gen_random_uuid(), paper_id uuid not null references public.mr_papers(id), created_by uuid not null references public.mr_profiles(id),
 template_version text not null default 'a4-standard-v1' check(template_version='a4-standard-v1'),
 title text not null, content_manifest jsonb not null, max_score integer not null, created_at timestamptz not null default now()
);
create table myrank_private.print_keys (manifest_id uuid primary key references public.mr_print_manifests(id), answer_pack jsonb not null);
create table public.mr_offline_results (
 id uuid primary key default gen_random_uuid(), learner_id uuid not null references public.mr_learners(id), manifest_id uuid not null references public.mr_print_manifests(id),
 raw_score integer not null check(raw_score>=0), max_score integer not null check(max_score>0),
 recorded_by uuid not null references public.mr_profiles(id), verified_by uuid references public.mr_profiles(id), verified_at timestamptz,
 note text not null default '' check(length(note)<=1000), created_at timestamptz not null default now(), check(raw_score<=max_score),
 unique(learner_id,manifest_id)
);
create table public.mr_reward_events (
 id uuid primary key default gen_random_uuid(), learner_id uuid not null references public.mr_learners(id), source text not null,
 source_id uuid not null, xp integer not null check(xp between 1 and 200), created_at timestamptz not null default now(),
 unique(learner_id,source,source_id)
);
create table public.mr_leaderboard_preferences (
 learner_id uuid primary key references public.mr_learners(id), opt_in boolean not null default false,
 nickname text check(nickname ~ '^[A-Za-z][A-Za-z0-9 _-]{2,19}$'), updated_by uuid not null references public.mr_profiles(id), updated_at timestamptz not null default now()
);
create table public.mr_ai_generation_jobs (
 id uuid primary key default gen_random_uuid(), requested_by uuid not null references public.mr_profiles(id), subject text not null, skill text not null,
 question_type text not null default 'text_mcq' check(question_type='text_mcq'),
 status text not null default 'queued' check(status in ('queued','running','completed','failed')),
 question_version_id uuid references public.mr_question_versions(id), provider text, model text, error_message text,
 input_tokens integer, output_tokens integer, created_at timestamptz not null default now(), completed_at timestamptz
);
create table public.mr_privacy_requests (
 id uuid primary key default gen_random_uuid(), requested_by uuid not null references public.mr_profiles(id), learner_id uuid references public.mr_learners(id),
 kind text not null check(kind in ('export','delete')), status text not null default 'requested' check(status in ('requested','reviewing','completed','declined')),
 created_at timestamptz not null default now()
);
create table myrank_private.audit_events (
 id bigint generated always as identity primary key, actor_id uuid, learner_id uuid, action text not null,
 target_id uuid, detail jsonb not null default '{}', occurred_at timestamptz not null default now()
);
create index parent_links_learner_idx on public.mr_parent_learner_links(learner_id);
create index tutor_grants_tutor_idx on public.mr_tutor_grants(tutor_id,learner_id) where status='active';
create index attempts_learner_time_idx on public.mr_attempts(learner_id,started_at desc);
create index assignments_learner_idx on public.mr_assignments(learner_id);
create index cheers_learner_time_idx on public.mr_encouragements(learner_id,created_at desc);
create index rewards_learner_time_idx on public.mr_reward_events(learner_id,created_at desc);
create index child_session_parent_idx on myrank_private.child_sessions(parent_id,learner_id);
create index audit_occurred_idx on myrank_private.audit_events(occurred_at);

create function myrank_private.role() returns text language sql stable security definer set search_path='' as $$
 select p.role from public.mr_profiles p join auth.users u on u.id=p.id where p.id=auth.uid() and p.disabled_at is null and u.email_confirmed_at is not null;
$$;
create function myrank_private.require_role(p_roles text[]) returns void language plpgsql security definer set search_path='' as $$
begin if myrank_private.role() is null or not(myrank_private.role()=any(p_roles)) then raise exception 'Access denied' using errcode='42501'; end if; end; $$;
create function myrank_private.is_parent(p_learner_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select myrank_private.role() is not null and exists(select 1 from public.mr_parent_learner_links where learner_id=p_learner_id and parent_id=auth.uid() and status='active');
$$;
create function myrank_private.can_read(p_learner_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select myrank_private.is_parent(p_learner_id) or (myrank_private.role() is not null and exists(select 1 from public.mr_tutor_grants where learner_id=p_learner_id and tutor_id=auth.uid() and status='active'));
$$;
create function myrank_private.can_assign(p_learner_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select myrank_private.is_parent(p_learner_id) or (myrank_private.role() is not null and exists(select 1 from public.mr_tutor_grants where learner_id=p_learner_id and tutor_id=auth.uid() and status='active' and can_assign));
$$;
create function myrank_private.child_learner(p_child_token text) returns uuid language plpgsql stable security definer set search_path='' as $$
declare v_id uuid;
begin
 if p_child_token is null or length(p_child_token)<>64 then raise exception 'Child session expired; ask your adult to sign in' using errcode='42501'; end if;
 select s.learner_id into v_id from myrank_private.child_sessions s join public.mr_parent_learner_links l on l.parent_id=s.parent_id and l.learner_id=s.learner_id and l.status='active'
 join public.mr_profiles p on p.id=s.parent_id and p.disabled_at is null
 where s.token_hash=encode(extensions.digest(p_child_token,'sha256'),'hex') and s.expires_at>now() and s.revoked_at is null;
 if v_id is null then raise exception 'Child session expired; ask your adult to sign in' using errcode='42501'; end if;
 return v_id;
end; $$;
create function myrank_private.require_learner(p_learner_id uuid,p_child_token text default null,p_write boolean default false) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_child_token is not null then
  if myrank_private.child_learner(p_child_token)<>p_learner_id then raise exception 'Access denied' using errcode='42501'; end if;
 elsif (p_write and not myrank_private.is_parent(p_learner_id)) or (not p_write and not myrank_private.can_read(p_learner_id)) then
  raise exception 'Access denied' using errcode='42501';
 end if;
end; $$;
create function myrank_private.audit(p_action text,p_target uuid default null,p_learner uuid default null,p_detail jsonb default '{}') returns void language sql security definer set search_path='' as $$
 insert into myrank_private.audit_events(actor_id,learner_id,action,target_id,detail) values(auth.uid(),p_learner,p_action,p_target,p_detail);
$$;
create function myrank_private.profile_created() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.mr_profiles(id,display_name,role) values(new.id,left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''),'My account'),80),case when new.email_confirmed_at is not null and exists(select 1 from myrank_private.owner_bootstrap where email=lower(new.email)) then 'admin' else 'parent' end);
 return new;
end; $$;
create trigger myrank_profile_created after insert on auth.users for each row execute function myrank_private.profile_created();
insert into public.mr_profiles(id,display_name,role) select id,left(coalesce(nullif(trim(raw_user_meta_data->>'display_name'),''),'My account'),80),'parent' from auth.users on conflict do nothing;
create function myrank_private.immutable_content() returns trigger language plpgsql set search_path='' as $$
begin
 if new.question_id is distinct from old.question_id or new.version is distinct from old.version or new.stem is distinct from old.stem or new.options is distinct from old.options or new.provenance is distinct from old.provenance or new.is_sample is distinct from old.is_sample then
 raise exception 'Question content is immutable; create a new version'; end if; return new;
end; $$;
create trigger immutable_question_version before update on public.mr_question_versions for each row execute function myrank_private.immutable_content();

-- RLS is defense in depth. Writes are mediated by checked RPCs, never browser table updates.
alter table public.mr_profiles enable row level security;
create policy profile_self_read on public.mr_profiles for select to authenticated using(id=auth.uid() and myrank_private.role() is not null);
alter table public.mr_learners enable row level security;
create policy learner_relationship_read on public.mr_learners for select to authenticated using(myrank_private.can_read(id));
alter table public.mr_parent_learner_links enable row level security;
create policy parent_link_self_read on public.mr_parent_learner_links for select to authenticated using(parent_id=auth.uid() and myrank_private.role() is not null);
alter table public.mr_tutor_grants enable row level security;
create policy grant_relationship_read on public.mr_tutor_grants for select to authenticated using(myrank_private.role() is not null and (tutor_id=auth.uid() or myrank_private.is_parent(learner_id)));

create table public.mr_help_events (
 attempt_id uuid not null references public.mr_attempts(id) on delete cascade, question_version_id uuid not null,
 created_at timestamptz not null default now(), primary key(attempt_id,question_version_id)
);
do $block$
declare t text;
begin
 foreach t in array array['mr_questions','mr_question_versions','mr_papers','mr_paper_items','mr_attempts','mr_responses','mr_assignments','mr_encouragements','mr_vocabulary_words','mr_vocabulary_reviews','mr_print_manifests','mr_offline_results','mr_reward_events','mr_leaderboard_preferences','mr_ai_generation_jobs','mr_privacy_requests','mr_help_events','mr_learner_settings'] loop
 execute format('alter table public.%I enable row level security',t);
 end loop;
end; $block$;
create policy question_staff_read on public.mr_questions for select to authenticated using(myrank_private.role() in ('editor','admin'));
create policy question_version_staff_read on public.mr_question_versions for select to authenticated using(myrank_private.role() in ('editor','admin'));
create policy paper_authenticated_read on public.mr_papers for select to authenticated using(status='published' or myrank_private.role() in ('editor','admin'));
create policy settings_relationship_read on public.mr_learner_settings for select to authenticated using(myrank_private.can_read(learner_id));
create policy attempts_relationship_read on public.mr_attempts for select to authenticated using(myrank_private.can_read(learner_id));
create policy responses_relationship_read on public.mr_responses for select to authenticated using(exists(select 1 from public.mr_attempts a where a.id=attempt_id and myrank_private.can_read(a.learner_id)));
create policy assignment_relationship_read on public.mr_assignments for select to authenticated using(myrank_private.can_read(learner_id));
create policy encouragement_relationship_read on public.mr_encouragements for select to authenticated using(myrank_private.is_parent(learner_id));
create policy vocabulary_published_read on public.mr_vocabulary_words for select to authenticated using(status='published');
create policy vocabulary_review_relationship_read on public.mr_vocabulary_reviews for select to authenticated using(myrank_private.can_read(learner_id));
create policy print_creator_read on public.mr_print_manifests for select to authenticated using(created_by=auth.uid() and myrank_private.role() is not null);
create policy offline_relationship_read on public.mr_offline_results for select to authenticated using(myrank_private.can_read(learner_id));
create policy rewards_relationship_read on public.mr_reward_events for select to authenticated using(myrank_private.can_read(learner_id));
create policy leaderboard_owner_read on public.mr_leaderboard_preferences for select to authenticated using(myrank_private.is_parent(learner_id));
create policy generation_staff_read on public.mr_ai_generation_jobs for select to authenticated using(myrank_private.role() in ('editor','admin'));
create policy privacy_request_owner_read on public.mr_privacy_requests for select to authenticated using(requested_by=auth.uid() and myrank_private.role() is not null);
revoke all on public.mr_profiles, public.mr_learners, public.mr_parent_learner_links, public.mr_tutor_grants, public.mr_questions, public.mr_question_versions, public.mr_papers, public.mr_paper_items, public.mr_attempts, public.mr_responses, public.mr_assignments, public.mr_encouragements, public.mr_vocabulary_words, public.mr_vocabulary_reviews, public.mr_print_manifests, public.mr_offline_results, public.mr_reward_events, public.mr_leaderboard_preferences, public.mr_ai_generation_jobs, public.mr_privacy_requests, public.mr_help_events, public.mr_learner_settings from anon,authenticated;
grant select on public.mr_profiles, public.mr_learners, public.mr_parent_learner_links, public.mr_tutor_grants,public.mr_questions,public.mr_question_versions,public.mr_papers,public.mr_attempts,public.mr_responses,public.mr_assignments,public.mr_encouragements,public.mr_vocabulary_words,public.mr_vocabulary_reviews,public.mr_print_manifests,public.mr_offline_results,public.mr_reward_events,public.mr_leaderboard_preferences,public.mr_ai_generation_jobs,public.mr_privacy_requests to authenticated;
revoke all on all tables in schema myrank_private from public,anon,authenticated;

create function myrank_private.catalog() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(x order by x->>'subject',x->>'title'),'[]') from (
 select jsonb_build_object('id',p.id,'title',p.title,'subject',p.subject,'description',p.description,'duration_minutes',p.duration_minutes,'is_sample',p.is_sample,'question_count',(select count(*) from public.mr_paper_items i where i.paper_id=p.id)) x
 from public.mr_papers p where p.status='published' and exists(select 1 from public.mr_paper_items i where i.paper_id=p.id)
 and not exists(select 1 from public.mr_paper_items i join public.mr_question_versions v on v.id=i.question_version_id where i.paper_id=p.id and v.status<>'published')
 ) q;
$$;
create function myrank_private.stats(p_learner_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_xp integer; v_streak integer:=0; v_day date; v_last date;
begin
 select coalesce(sum(xp),0) into v_xp from public.mr_reward_events where learner_id=p_learner_id;
 select max(created_at::date) into v_last from public.mr_reward_events where learner_id=p_learner_id;
 if v_last>=current_date-1 then
 for v_day in select distinct created_at::date from public.mr_reward_events where learner_id=p_learner_id order by 1 desc loop
  exit when v_day<>v_last-v_streak; v_streak:=v_streak+1;
 end loop; end if;
 return jsonb_build_object('xp',v_xp,'streak_days',v_streak,'learning_days',(select count(distinct created_at::date) from public.mr_reward_events where learner_id=p_learner_id),
 'badges',case when v_xp>=500 then '["First steps","Curious explorer","Practice pal"]'::jsonb when v_xp>=250 then '["First steps","Curious explorer"]'::jsonb when v_xp>=50 then '["First steps"]'::jsonb else '[]'::jsonb end,
 'completed_attempts',(select count(*) from public.mr_attempts where learner_id=p_learner_id and status='submitted'));
end; $$;
create function public.app_bootstrap(p_child_token text default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_learner uuid; v_profile jsonb; v_learners jsonb; v_ids uuid[];
begin
 if p_child_token is not null then
  v_learner:=myrank_private.child_learner(p_child_token); v_ids:=array[v_learner];
  select jsonb_build_object('id',id,'display_name',display_name,'role','learner') into v_profile from public.mr_learners where id=v_learner;
 else
  perform public.ensure_profile();
  if myrank_private.role() is null then raise exception 'Sign in to continue' using errcode='42501'; end if;
  select to_jsonb(p)-'disabled_at' into v_profile from public.mr_profiles p where id=auth.uid();
  select coalesce(array_agg(id),'{}'::uuid[]) into v_ids from public.mr_learners where myrank_private.can_read(id);
 end if;
 select coalesce(jsonb_agg(to_jsonb(l)||jsonb_build_object('stats',myrank_private.stats(l.id),'extra_time_percent',coalesce((select extra_time_percent from public.mr_learner_settings where learner_id=l.id),0)) order by created_at),'[]') into v_learners from public.mr_learners l where id=any(v_ids);
 return jsonb_build_object('profile',v_profile,'learners',v_learners,'papers',myrank_private.catalog(),
 'grants',case when p_child_token is null then (select coalesce(jsonb_agg(to_jsonb(g)||jsonb_build_object('tutor_name',p.display_name)),'[]') from public.mr_tutor_grants g join public.mr_profiles p on p.id=g.tutor_id where myrank_private.can_read(g.learner_id)) else '[]'::jsonb end,
 'recent_attempts',(select coalesce(jsonb_agg(q),'[]') from (select id,learner_id,paper_id,title,subject,mode,status,started_at,submitted_at,raw_score,max_score,help_used from public.mr_attempts where learner_id=any(v_ids) and status='submitted' order by submitted_at desc limit 30) q),
 'active_attempt',(select to_jsonb(q) from (select id,learner_id,paper_id,title,mode,started_at from public.mr_attempts where learner_id=any(v_ids) and status='in_progress' order by started_at desc limit 1) q),
 'assignments',(select coalesce(jsonb_agg(to_jsonb(a)||jsonb_build_object('paper_title',p.title)),'[]') from public.mr_assignments a join public.mr_papers p on p.id=a.paper_id where a.learner_id=any(v_ids)),
 'encouragements',(select coalesce(jsonb_agg(q),'[]') from (select e.id,e.learner_id,e.message,e.created_at,p.display_name as sender_name from public.mr_encouragements e join public.mr_profiles p on p.id=e.sent_by where e.learner_id=any(v_ids) order by e.created_at desc limit 10) q),
 'offline_results',(select coalesce(jsonb_agg(to_jsonb(o)||jsonb_build_object('paper_title',m.title)),'[]') from public.mr_offline_results o join public.mr_print_manifests m on m.id=o.manifest_id where o.learner_id=any(v_ids)),
 'leaderboard_preferences',case when p_child_token is null then (select coalesce(jsonb_agg(to_jsonb(lp)),'[]') from public.mr_leaderboard_preferences lp where myrank_private.is_parent(lp.learner_id)) else '[]'::jsonb end);
end; $$;
create function public.get_child_home(p_child_token text) returns jsonb language sql stable security definer set search_path='' as $$ select public.app_bootstrap(p_child_token); $$;
create function public.create_learner(p_name text,p_year_group integer default 5,p_avatar text default 'fox') returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_learners;
begin
 perform myrank_private.require_role(array['parent','tutor','admin','editor']);
 perform myrank_private.consume_limit('create_learner',10,3600);
 if (select count(*) from public.mr_parent_learner_links where parent_id=auth.uid() and status='active')>=10 then raise exception 'Family profile limit reached'; end if;
 insert into public.mr_learners(display_name,year_group,avatar,created_by) values(trim(p_name),p_year_group,p_avatar,auth.uid()) returning * into v;
 insert into public.mr_parent_learner_links(parent_id,learner_id,relationship) values(auth.uid(),v.id,'owner');
 perform myrank_private.audit('learner.created',v.id,v.id); return to_jsonb(v);
end; $$;
create function public.open_child_session(p_learner_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_token text; v_exp timestamptz:=now()+interval '24 hours';
begin
 if not myrank_private.is_parent(p_learner_id) then raise exception 'Only a linked parent can open child mode' using errcode='42501'; end if;
 perform myrank_private.consume_limit('child_session',20,3600);
 v_token:=encode(extensions.gen_random_bytes(32),'hex');
 update myrank_private.child_sessions set revoked_at=now() where learner_id=p_learner_id and parent_id=auth.uid() and revoked_at is null;
 insert into myrank_private.child_sessions(token_hash,learner_id,parent_id,expires_at) values(encode(extensions.digest(v_token,'sha256'),'hex'),p_learner_id,auth.uid(),v_exp);
 perform myrank_private.audit('child_session.opened',p_learner_id,p_learner_id);
 return jsonb_build_object('token',v_token,'learner',(select to_jsonb(l) from public.mr_learners l where id=p_learner_id),'expires_at',v_exp);
end; $$;
create function public.close_child_session(p_child_token text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 update myrank_private.child_sessions set revoked_at=now() where token_hash=encode(extensions.digest(p_child_token,'sha256'),'hex');
 return jsonb_build_object('closed',true);
end; $$;
create function public.create_relationship_invite(p_learner_id uuid,p_email text,p_kind text default 'tutor') returns jsonb language plpgsql security definer set search_path='' as $$
declare v_token text; v_id uuid; v_exp timestamptz:=now()+interval '7 days';
begin
 if not myrank_private.is_parent(p_learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_email !~ '^[^ @]+@[^ @]+\.[^ @]+$' or length(p_email)>254 then raise exception 'Enter a valid email'; end if;
 if (select count(*) from myrank_private.invitations where created_by=auth.uid() and created_at>now()-interval '1 hour')>=10 then raise exception 'Invitation limit reached'; end if;
 v_token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into myrank_private.invitations(token_hash,learner_id,email,kind,created_by,expires_at) values(encode(extensions.digest(v_token,'sha256'),'hex'),p_learner_id,lower(trim(p_email)),p_kind,auth.uid(),v_exp) returning id into v_id;
 perform myrank_private.audit('relationship.invited',v_id,p_learner_id,jsonb_build_object('kind',p_kind));
 return jsonb_build_object('id',v_id,'token',v_token,'expires_at',v_exp,'delivery','copy_link');
end; $$;
create function public.accept_relationship_invite(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v myrank_private.invitations; v_email text; v_confirmed timestamptz;
begin
 if myrank_private.role() is null then raise exception 'Sign in first' using errcode='42501'; end if;
 select email,email_confirmed_at into v_email,v_confirmed from auth.users where id=auth.uid();
 select * into v from myrank_private.invitations where token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and expires_at>now() and accepted_at is null and revoked_at is null for update;
 if v.id is null or v.email<>lower(v_email) or v_confirmed is null or not exists(select 1 from public.mr_parent_learner_links where parent_id=v.created_by and learner_id=v.learner_id and status='active') then raise exception 'Invitation unavailable for this account' using errcode='42501'; end if;
 if v.kind='guardian' then
 insert into public.mr_parent_learner_links(parent_id,learner_id,relationship,status) values(auth.uid(),v.learner_id,'guardian','active') on conflict(parent_id,learner_id) do update set status='active';
 else
 insert into public.mr_tutor_grants(learner_id,tutor_id,granted_by,status) values(v.learner_id,auth.uid(),v.created_by,'active') on conflict(learner_id,tutor_id) do update set status='active',revoked_at=null,granted_by=excluded.granted_by;
 end if;
 update myrank_private.invitations set accepted_at=now() where id=v.id;
 perform myrank_private.audit('relationship.accepted',v.id,v.learner_id,jsonb_build_object('kind',v.kind));
 return jsonb_build_object('accepted',true,'learner_id',v.learner_id,'kind',v.kind);
end; $$;
create function public.revoke_tutor_grant(p_grant_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_tutor_grants;
begin
 select * into v from public.mr_tutor_grants where id=p_grant_id for update;
 if v.id is null or not myrank_private.is_parent(v.learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 update public.mr_tutor_grants set status='revoked',revoked_at=now() where id=p_grant_id;
 perform myrank_private.audit('tutor.revoked',v.id,v.learner_id); return jsonb_build_object('revoked',true);
end; $$;
create function public.assign_paper(p_learner_id uuid,p_paper_id uuid,p_due_date date default null,p_note text default '') returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_assignments;
begin
 if not myrank_private.can_assign(p_learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 if not exists(select 1 from public.mr_papers where id=p_paper_id and status='published') then raise exception 'Paper unavailable'; end if;
 insert into public.mr_assignments(learner_id,paper_id,assigned_by,due_date,note) values(p_learner_id,p_paper_id,auth.uid(),p_due_date,p_note) returning * into v;
 perform myrank_private.audit('assignment.created',v.id,p_learner_id); return to_jsonb(v);
end; $$;
create function public.send_encouragement(p_learner_id uuid,p_message text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_encouragements;
begin
 if not myrank_private.is_parent(p_learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 if (select count(*) from public.mr_encouragements where sent_by=auth.uid() and created_at>now()-interval '1 hour')>=20 then raise exception 'Message limit reached'; end if;
 insert into public.mr_encouragements(learner_id,sent_by,message) values(p_learner_id,auth.uid(),trim(p_message)) returning * into v;
 perform myrank_private.audit('encouragement.saved',v.id,p_learner_id); return to_jsonb(v);
end; $$;

create function myrank_private.attempt_payload(p_attempt_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('attempt',to_jsonb(a)-'content_manifest'-'submit_request_id','questions',a.content_manifest,
 'responses',(select coalesce(jsonb_agg(to_jsonb(r) order by saved_at),'[]') from public.mr_responses r where r.attempt_id=a.id),
 'result',case when a.status='submitted' then jsonb_build_object('raw_score',a.raw_score,'max_score',a.max_score,
 'percentage',round(100.0*a.raw_score/a.max_score,1),'total_questions',a.max_score,
 'answered',(select count(*) from public.mr_responses r where r.attempt_id=a.id and r.answer is not null),'help_used',a.help_used,
 'items',(select jsonb_agg(q.item||jsonb_build_object('question_version_id',k.question_version_id,'answer',r.answer,'correct_answer',k.correct_answer,'explanation',k.explanation,'is_correct',coalesce(r.answer=k.correct_answer,false),'withdrawn',coalesce(v.status='withdrawn',false)) order by q.ordinal)
 from jsonb_array_elements(a.content_manifest) with ordinality q(item,ordinal)
 join myrank_private.attempt_keys k on k.attempt_id=a.id and k.question_version_id=(q.item->>'id')::uuid
 left join public.mr_responses r on r.attempt_id=a.id and r.question_version_id=k.question_version_id
 left join public.mr_question_versions v on v.id=k.question_version_id)) else null end)
 from public.mr_attempts a where a.id=p_attempt_id;
$$;
create function public.start_attempt(p_learner_id uuid,p_paper_id uuid,p_mode text default 'practice',p_child_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_paper public.mr_papers; v_id uuid; v_manifest jsonb; v_count integer; v_extra integer;
begin
 perform myrank_private.require_learner(p_learner_id,p_child_token,true);
 perform myrank_private.consume_limit('start_attempt',30,3600,p_child_token);
 if p_mode not in ('practice','independent','timed') then raise exception 'Unknown assessment mode'; end if;
 perform 1 from public.mr_learners where id=p_learner_id for update;
 select id into v_id from public.mr_attempts where learner_id=p_learner_id and paper_id=p_paper_id and mode=p_mode and status='in_progress';
 if v_id is not null then return myrank_private.attempt_payload(v_id); end if;
 select * into v_paper from public.mr_papers where id=p_paper_id and status='published';
 if v_paper.id is null then raise exception 'This paper is unavailable'; end if;
 if exists(select 1 from public.mr_paper_items i join public.mr_question_versions v on v.id=i.question_version_id where i.paper_id=p_paper_id and v.status<>'published') then raise exception 'This paper needs a content review before new attempts'; end if;
 select jsonb_agg(jsonb_build_object('id',v.id,'question_id',q.id,'stem',v.stem,'options',v.options,'subject',q.subject,'skill',q.skill,'position',i.position) order by i.position),count(*)
 into v_manifest,v_count from public.mr_paper_items i join public.mr_question_versions v on v.id=i.question_version_id join public.mr_questions q on q.id=v.question_id where i.paper_id=p_paper_id;
 if coalesce(v_count,0)=0 then raise exception 'This paper has no questions'; end if;
 select coalesce((select extra_time_percent from public.mr_learner_settings where learner_id=p_learner_id),0) into v_extra;
 insert into public.mr_attempts(learner_id,paper_id,title,subject,mode,max_score,deadline_at,extra_time_percent,content_manifest)
 values(p_learner_id,p_paper_id,v_paper.title,v_paper.subject,p_mode,v_count,case when p_mode='timed' then now()+make_interval(secs=>v_paper.duration_minutes*60*(1+v_extra/100.0)) else null end,v_extra,v_manifest) returning id into v_id;
 insert into myrank_private.attempt_keys(attempt_id,question_version_id,correct_answer,explanation)
 select v_id,i.question_version_id,k.correct_answer,k.explanation from public.mr_paper_items i join myrank_private.answer_keys k on k.question_version_id=i.question_version_id where i.paper_id=p_paper_id;
 perform myrank_private.audit('attempt.started',v_id,p_learner_id,jsonb_build_object('mode',p_mode));
 return myrank_private.attempt_payload(v_id);
end; $$;
create function public.get_attempt(p_attempt_id uuid,p_child_token text default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v public.mr_attempts;
begin
 select * into v from public.mr_attempts where id=p_attempt_id;
 if v.id is null then raise exception 'Attempt unavailable' using errcode='42501'; end if;
 perform myrank_private.require_learner(v.learner_id,p_child_token,false);
 return myrank_private.attempt_payload(v.id);
end; $$;
create function public.save_answer(p_attempt_id uuid,p_question_version_id uuid,p_answer text,p_revision integer default 1,p_child_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_attempts; r public.mr_responses;
begin
 select * into v from public.mr_attempts where id=p_attempt_id for update;
 if v.id is null then raise exception 'Attempt unavailable' using errcode='42501'; end if;
 perform myrank_private.require_learner(v.learner_id,p_child_token,true);
 perform myrank_private.consume_limit('save_answer',180,60,p_child_token);
 if v.status<>'in_progress' then raise exception 'This attempt is already submitted'; end if;
 if v.deadline_at is not null and now()>v.deadline_at then raise exception 'Time has ended; submit your saved answers'; end if;
 if not exists(select 1 from myrank_private.attempt_keys where attempt_id=v.id and question_version_id=p_question_version_id) then raise exception 'Question is not in this attempt'; end if;
 if p_revision is null or p_revision<1 or p_revision>1000000 then raise exception 'Invalid response revision'; end if;
 if p_answer is not null and p_answer not in ('A','B','C','D') then raise exception 'Choose one of the available answers'; end if;
 select * into r from public.mr_responses where attempt_id=v.id and question_version_id=p_question_version_id;
 if r.revision>p_revision then return jsonb_build_object('saved',true,'revision',r.revision,'saved_at',r.saved_at,'stale',true,'answer',r.answer); end if;
 if r.revision=p_revision then
 if r.answer is distinct from p_answer then raise exception 'Answer conflict: refresh this attempt before continuing'; end if;
 return jsonb_build_object('saved',true,'revision',r.revision,'saved_at',r.saved_at,'answer',r.answer);
 end if;
 insert into public.mr_responses(attempt_id,question_version_id,answer,revision) values(v.id,p_question_version_id,p_answer,p_revision)
 on conflict(attempt_id,question_version_id) do update set answer=excluded.answer,revision=excluded.revision,saved_at=now() returning * into r;
 return jsonb_build_object('saved',true,'revision',r.revision,'saved_at',r.saved_at,'answer',r.answer);
end; $$;
create function public.submit_attempt(p_attempt_id uuid,p_request_id uuid,p_child_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_attempts; v_score integer;
begin
 select * into v from public.mr_attempts where id=p_attempt_id for update;
 if v.id is null then raise exception 'Attempt unavailable' using errcode='42501'; end if;
 perform myrank_private.require_learner(v.learner_id,p_child_token,true);
 perform myrank_private.consume_limit('submit_attempt',60,3600,p_child_token);
 if v.status='submitted' then return myrank_private.attempt_payload(v.id); end if;
 if p_request_id is null then raise exception 'Submission reference required'; end if;
 select count(*) filter(where r.answer=k.correct_answer) into v_score from myrank_private.attempt_keys k left join public.mr_responses r on r.attempt_id=k.attempt_id and r.question_version_id=k.question_version_id where k.attempt_id=v.id;
 update public.mr_attempts set raw_score=v_score,status='submitted',submitted_at=now(),submit_request_id=p_request_id where id=v.id;
 insert into public.mr_reward_events(learner_id,source,source_id,xp) values(v.learner_id,'online_server_marked',v.id,50) on conflict do nothing;
 perform myrank_private.audit('attempt.submitted',v.id,v.learner_id,jsonb_build_object('raw_score',v_score,'max_score',v.max_score));
 return myrank_private.attempt_payload(v.id);
end; $$;
create function public.get_hint(p_attempt_id uuid,p_question_version_id uuid,p_child_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_attempts; v_skill text; v_inserted integer;
begin
 select * into v from public.mr_attempts where id=p_attempt_id for update;
 if v.id is null then raise exception 'Attempt unavailable' using errcode='42501'; end if;
 perform myrank_private.require_learner(v.learner_id,p_child_token,true);
 if v.mode<>'practice' or v.status<>'in_progress' then raise exception 'Hints are available during supported practice only'; end if;
 select x->>'skill' into v_skill from jsonb_array_elements(v.content_manifest) x where (x->>'id')::uuid=p_question_version_id;
 if v_skill is null then raise exception 'Question unavailable'; end if;
 insert into public.mr_help_events(attempt_id,question_version_id) values(v.id,p_question_version_id) on conflict do nothing;
 get diagnostics v_inserted=row_count;
 if v_inserted>0 then update public.mr_attempts set help_used=help_used+1 where id=v.id; end if;
 return jsonb_build_object('hint','Read the question once more. Write down what you know, then try each choice. You can use paper to work it out.','skill',v_skill,'source','reviewed_generic_scaffold','help_recorded',true);
end; $$;
create function public.get_vocabulary(p_child_token text default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_id uuid;
begin
 if p_child_token is not null then v_id:=myrank_private.child_learner(p_child_token);
 elsif myrank_private.role() is null then raise exception 'Sign in to continue' using errcode='42501'; end if;
 return jsonb_build_object('words',(select coalesce(jsonb_agg(to_jsonb(w) order by word),'[]') from public.mr_vocabulary_words w where status='published'),
 'reviews',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from public.mr_vocabulary_reviews r where case when v_id is not null then learner_id=v_id else myrank_private.can_read(learner_id) end));
end; $$;
create function public.review_vocabulary(p_word_id uuid,p_rating integer,p_learner_id uuid,p_child_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_vocabulary_reviews;
begin
 perform myrank_private.require_learner(p_learner_id,p_child_token,true);
 perform myrank_private.consume_limit('vocabulary',120,60,p_child_token);
 if not exists(select 1 from public.mr_vocabulary_words where id=p_word_id and status='published') then raise exception 'Word unavailable'; end if;
 if p_rating not between 1 and 3 then raise exception 'Choose a review rating'; end if;
 insert into public.mr_vocabulary_reviews(learner_id,word_id,rating,next_review_at) values(p_learner_id,p_word_id,p_rating,now()+make_interval(days=>case p_rating when 1 then 1 when 2 then 3 else 7 end))
 on conflict(learner_id,word_id) do update set rating=excluded.rating,reviews=public.mr_vocabulary_reviews.reviews+1,reviewed_at=now(),next_review_at=excluded.next_review_at returning * into v;
 insert into public.mr_reward_events(learner_id,source,source_id,xp) values(p_learner_id,'vocabulary_self_review',p_word_id,5) on conflict do nothing;
 return to_jsonb(v)||jsonb_build_object('stats',myrank_private.stats(p_learner_id),'evidence_type','self_reported_confidence');
end; $$;
create function public.get_progress(p_learner_id uuid,p_child_token text default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform myrank_private.require_learner(p_learner_id,p_child_token,false);
 return jsonb_build_object('stats',myrank_private.stats(p_learner_id),
 'subjects',(select coalesce(jsonb_agg(q),'[]') from (select subject,count(*) as attempts,sum(raw_score) as raw_score,sum(max_score) as max_score,max(submitted_at) as last_attempt_at,sum(help_used) as help_used from public.mr_attempts where learner_id=p_learner_id and status='submitted' group by subject) q),
 'attempts',(select coalesce(jsonb_agg(q),'[]') from (select id,title,subject,mode,raw_score,max_score,help_used,submitted_at from public.mr_attempts where learner_id=p_learner_id and status='submitted' order by submitted_at desc limit 100) q),
 'offline_results',(select coalesce(jsonb_agg(to_jsonb(o)||jsonb_build_object('title',m.title,'subject',p.subject,'source','offline_adult_verified')),'[]') from public.mr_offline_results o join public.mr_print_manifests m on m.id=o.manifest_id join public.mr_papers p on p.id=m.paper_id where o.learner_id=p_learner_id and o.verified_at is not null),
 'mistakes',(select coalesce(jsonb_agg(q),'[]') from (select distinct on(k.question_version_id) k.question_version_id,x.item->>'stem' as stem,x.item->>'skill' as skill,x.item->>'subject' as subject,r.answer,k.correct_answer,k.explanation,a.id as attempt_id,a.submitted_at
 from public.mr_attempts a join myrank_private.attempt_keys k on k.attempt_id=a.id cross join lateral jsonb_array_elements(a.content_manifest) x(item)
 left join public.mr_responses r on r.attempt_id=a.id and r.question_version_id=k.question_version_id
 where a.learner_id=p_learner_id and a.status='submitted' and (x.item->>'id')::uuid=k.question_version_id and r.answer is distinct from k.correct_answer order by k.question_version_id,a.submitted_at desc) q));
end; $$;

create function public.create_print_manifest(p_paper_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_papers; v_id uuid; v_content jsonb; v_key jsonb; v_count integer;
begin
 perform myrank_private.require_role(array['parent','tutor','editor','admin']);
 perform myrank_private.consume_limit('print',30,3600);
 select * into v from public.mr_papers where id=p_paper_id and status='published';
 if v.id is null or exists(select 1 from public.mr_paper_items i join public.mr_question_versions q on q.id=i.question_version_id where i.paper_id=v.id and q.status<>'published') then raise exception 'Paper unavailable'; end if;
 select jsonb_agg(jsonb_build_object('id',q.id,'position',i.position,'stem',q.stem,'options',q.options,'subject',c.subject,'skill',c.skill) order by i.position),
 jsonb_agg(jsonb_build_object('position',i.position,'question_version_id',q.id,'stem',q.stem,'correct_answer',k.correct_answer,'explanation',k.explanation) order by i.position),count(*)
 into v_content,v_key,v_count from public.mr_paper_items i join public.mr_question_versions q on q.id=i.question_version_id join public.mr_questions c on c.id=q.question_id join myrank_private.answer_keys k on k.question_version_id=q.id where i.paper_id=v.id;
 if v_count=0 then raise exception 'Paper has no printable questions'; end if;
 insert into public.mr_print_manifests(paper_id,created_by,title,content_manifest,max_score) values(v.id,auth.uid(),v.title,v_content,v_count) returning id into v_id;
 insert into myrank_private.print_keys(manifest_id,answer_pack) values(v_id,v_key);
 perform myrank_private.audit('paper.print_created',v_id);
 return jsonb_build_object('manifest',(select to_jsonb(m) from public.mr_print_manifests m where id=v_id),'answer_pack',v_key);
end; $$;
create function public.get_print_manifest(p_manifest_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v public.mr_print_manifests;
begin
 perform myrank_private.require_role(array['parent','tutor','editor','admin']);
 select * into v from public.mr_print_manifests where id=p_manifest_id and created_by=auth.uid();
 if v.id is null then raise exception 'Print manifest unavailable' using errcode='42501'; end if;
 return jsonb_build_object('manifest',to_jsonb(v),'answer_pack',(select answer_pack from myrank_private.print_keys where manifest_id=v.id));
end; $$;
create function public.record_offline_result(p_learner_id uuid,p_manifest_id uuid,p_raw_score integer,p_max_score integer,p_note text default '') returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_offline_results; v_max integer;
begin
 if not myrank_private.can_assign(p_learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 select max_score into v_max from public.mr_print_manifests where id=p_manifest_id;
 if v_max is null or v_max<>p_max_score then raise exception 'Total must match the printed paper'; end if;
 insert into public.mr_offline_results(learner_id,manifest_id,raw_score,max_score,recorded_by,note) values(p_learner_id,p_manifest_id,p_raw_score,v_max,auth.uid(),p_note) returning * into v;
 perform myrank_private.audit('offline.recorded',v.id,p_learner_id); return to_jsonb(v);
end; $$;
create function public.verify_offline_result(p_result_id uuid,p_note text default '') returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_offline_results;
begin
 select * into v from public.mr_offline_results where id=p_result_id for update;
 if v.id is null or not myrank_private.can_assign(v.learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_note is null or length(trim(p_note))<3 then raise exception 'Add a short verification note'; end if;
 if v.verified_at is not null then return to_jsonb(v); end if;
 update public.mr_offline_results set verified_by=auth.uid(),verified_at=now(),note=left(note||case when note='' then '' else E'\n' end||'Verification: '||trim(p_note),1000) where id=v.id returning * into v;
 insert into public.mr_reward_events(learner_id,source,source_id,xp) values(v.learner_id,'offline_adult_verified',v.id,25) on conflict do nothing;
 perform myrank_private.audit('offline.verified',v.id,v.learner_id); return to_jsonb(v)||jsonb_build_object('source','offline_adult_verified');
end; $$;
create function public.correct_offline_result(p_result_id uuid,p_raw_score integer,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_offline_results;
begin
 select * into v from public.mr_offline_results where id=p_result_id for update;
 if v.id is null or not myrank_private.can_assign(v.learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_reason is null or length(trim(p_reason))<10 then raise exception 'Explain the correction'; end if;
 perform myrank_private.audit('offline.corrected',v.id,v.learner_id,jsonb_build_object('previous_raw_score',v.raw_score,'new_raw_score',p_raw_score,'reason',left(p_reason,1000)));
 update public.mr_offline_results set raw_score=p_raw_score,verified_by=null,verified_at=null,note=left('Correction: '||p_reason,1000) where id=v.id returning * into v;
 delete from public.mr_reward_events where source='offline_adult_verified' and source_id=v.id;
 return to_jsonb(v);
end; $$;
create unique index unique_opted_in_nickname on public.mr_leaderboard_preferences(lower(nickname)) where opt_in;
create function public.set_leaderboard_preference(p_learner_id uuid,p_opt_in boolean,p_nickname text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_leaderboard_preferences;
begin
 if not myrank_private.is_parent(p_learner_id) then raise exception 'Only a linked parent can choose this' using errcode='42501'; end if;
 if p_opt_in and (p_nickname is null or trim(p_nickname)!~'^[A-Za-z][A-Za-z0-9 _-]{2,19}$') then raise exception 'Choose a nickname of 3-20 letters, numbers, spaces, - or _; do not use a real name'; end if;
 insert into public.mr_leaderboard_preferences(learner_id,opt_in,nickname,updated_by) values(p_learner_id,p_opt_in,case when p_opt_in then trim(p_nickname) else null end,auth.uid())
 on conflict(learner_id) do update set opt_in=excluded.opt_in,nickname=excluded.nickname,updated_by=auth.uid(),updated_at=now() returning * into v;
 perform myrank_private.audit('leaderboard.preference_changed',p_learner_id,p_learner_id,jsonb_build_object('opt_in',p_opt_in)); return to_jsonb(v);
end; $$;
create function public.get_leaderboard(p_period text default 'weekly',p_child_token text default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_start timestamptz; v_count integer; v_entries jsonb;
begin
 if p_child_token is not null then perform myrank_private.child_learner(p_child_token); elsif myrank_private.role() is null then raise exception 'Sign in to continue' using errcode='42501'; end if;
 if p_period not in ('weekly','overall') then raise exception 'Choose weekly or overall'; end if;
 v_start:=case when p_period='weekly' then date_trunc('week',now()) else '-infinity'::timestamptz end;
 select count(*) into v_count from public.mr_leaderboard_preferences lp where lp.opt_in and exists(select 1 from public.mr_reward_events r where r.learner_id=lp.learner_id and r.created_at>=v_start and r.source in ('online_server_marked','offline_adult_verified'));
 if v_count<3 then return jsonb_build_object('entries','[]'::jsonb,'period',p_period,'message','The leaderboard appears when at least three families opt in and have eligible activity.','minimum_participants',3); end if;
 select coalesce(jsonb_agg(q),'[]') into v_entries from (
 select lp.nickname,sum(r.xp) as xp,sum(r.xp) filter(where source='online_server_marked') as online_xp,
 coalesce(sum(r.xp) filter(where source='offline_adult_verified'),0) as offline_xp,
 case when count(distinct source)>1 then 'mixed' else min(source) end as source,
 (array_agg(r.created_at order by r.created_at desc))[1] as completion_date,
 (array_agg(case when r.source='online_server_marked' then (select jsonb_build_object('raw_score',a.raw_score,'max_score',a.max_score,'subject',a.subject,'test',a.title,'completion_date',a.submitted_at,'verification_source','online_server_marked') from public.mr_attempts a where a.id=r.source_id) else (select jsonb_build_object('raw_score',o.raw_score,'max_score',o.max_score,'subject',p.subject,'test',m.title,'completion_date',o.created_at,'verified_at',o.verified_at,'verification_source','offline_adult_verified') from public.mr_offline_results o join public.mr_print_manifests m on m.id=o.manifest_id join public.mr_papers p on p.id=m.paper_id where o.id=r.source_id) end order by r.created_at desc))[1] as latest_result
 from public.mr_leaderboard_preferences lp join public.mr_reward_events r on r.learner_id=lp.learner_id
 where lp.opt_in and r.created_at>=v_start and r.source in ('online_server_marked','offline_adult_verified')
 group by lp.learner_id,lp.nickname order by sum(r.xp) desc,lp.nickname limit 50
 ) q;
 return jsonb_build_object('entries',v_entries,'period',p_period,'message','Optional nicknames and practice points. These are not national ranks or admission predictions.');
end; $$;

create function myrank_private.validate_options(p_options jsonb) returns void language plpgsql set search_path='' as $$
begin
 if p_options is null or jsonb_typeof(p_options)<>'array' or jsonb_array_length(p_options)<>4 then raise exception 'Four answer options are required'; end if;
 if (select count(distinct x->>'id') from jsonb_array_elements(p_options) x where x->>'id' in ('A','B','C','D') and length(trim(x->>'text')) between 1 and 1000)<>4 then raise exception 'Options need distinct IDs A-D and non-empty text'; end if;
end; $$;
create function public.save_question_draft(p_subject text,p_skill text,p_stem text,p_options jsonb,p_correct_answer text,p_explanation text,p_provenance text,p_difficulty text default 'foundation') returns jsonb language plpgsql security definer set search_path='' as $$
declare q public.mr_questions; v public.mr_question_versions;
begin
 perform myrank_private.require_role(array['editor','admin']);
 perform myrank_private.consume_limit('draft',30,3600); perform myrank_private.validate_options(p_options);
 insert into public.mr_questions(subject,skill,difficulty,created_by) values(p_subject,trim(p_skill),p_difficulty,auth.uid()) returning * into q;
 insert into public.mr_question_versions(question_id,version,stem,options,provenance,created_by) values(q.id,1,trim(p_stem),p_options,trim(p_provenance),auth.uid()) returning * into v;
 insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values(v.id,p_correct_answer,trim(p_explanation));
 perform myrank_private.audit('question.draft_created',v.id); return jsonb_build_object('question',to_jsonb(q),'version',to_jsonb(v));
end; $$;
create function public.revise_question(p_version_id uuid,p_stem text,p_options jsonb,p_correct_answer text,p_explanation text,p_provenance text) returns jsonb language plpgsql security definer set search_path='' as $$
declare old_v public.mr_question_versions; v public.mr_question_versions; n integer;
begin
 perform myrank_private.require_role(array['editor','admin']); perform myrank_private.validate_options(p_options);
 select * into old_v from public.mr_question_versions where id=p_version_id;
 if old_v.id is null then raise exception 'Question unavailable'; end if;
 perform 1 from public.mr_questions where id=old_v.question_id for update;
 select max(version)+1 into n from public.mr_question_versions where question_id=old_v.question_id;
 insert into public.mr_question_versions(question_id,version,stem,options,provenance,created_by) values(old_v.question_id,n,trim(p_stem),p_options,trim(p_provenance),auth.uid()) returning * into v;
 insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values(v.id,p_correct_answer,trim(p_explanation));
 perform myrank_private.audit('question.new_version',v.id,null,jsonb_build_object('previous_version_id',old_v.id));
 return jsonb_build_object('question',(select to_jsonb(q) from public.mr_questions q where id=v.question_id),'version',to_jsonb(v));
end; $$;
create function public.list_editorial() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['editor','admin']);
 return jsonb_build_object('questions',(select coalesce(jsonb_agg(q),'[]') from (
 select v.*,c.subject,c.skill,c.difficulty,k.correct_answer,k.explanation from public.mr_question_versions v join public.mr_questions c on c.id=v.question_id join myrank_private.answer_keys k on k.question_version_id=v.id order by v.created_at desc limit 300) q),
 'papers',(select coalesce(jsonb_agg(to_jsonb(p) order by created_at desc),'[]') from public.mr_papers p),
 'jobs',(select coalesce(jsonb_agg(q),'[]') from (select * from public.mr_ai_generation_jobs order by created_at desc limit 30) q));
end; $$;
create function public.submit_question_for_review(p_version_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_question_versions;
begin
 perform myrank_private.require_role(array['editor','admin']);
 update public.mr_question_versions set status='review',approved_by=null,approved_at=null,review_checks=null,review_note=null where id=p_version_id and status in ('draft','rejected') returning * into v;
 if v.id is null then raise exception 'Only draft or rejected content can enter review'; end if;
 perform myrank_private.audit('question.sent_for_review',v.id); return to_jsonb(v);
end; $$;
create function public.review_question(p_version_id uuid,p_approve boolean,p_checks jsonb,p_note text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_question_versions; c text;
begin
 perform myrank_private.require_role(array['editor','admin']);
 if p_note is null or length(trim(p_note))<10 then raise exception 'Add a meaningful review note'; end if;
 if p_approve then
 foreach c in array array['accuracy','answer','explanation','age_appropriate','rights','accessibility'] loop
  if (p_checks->c) is distinct from 'true'::jsonb then raise exception 'Complete every review check before approving'; end if;
 end loop; end if;
 update public.mr_question_versions set status=case when p_approve then 'approved' else 'rejected' end,approved_by=case when p_approve then auth.uid() else null end,approved_at=case when p_approve then now() else null end,review_checks=p_checks,review_note=left(trim(p_note),2000) where id=p_version_id and status='review' returning * into v;
 if v.id is null then raise exception 'This exact version must be in review'; end if;
 perform myrank_private.audit(case when p_approve then 'question.approved' else 'question.rejected' end,v.id); return to_jsonb(v);
end; $$;
create function public.publish_question(p_version_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_question_versions;
begin
 perform myrank_private.require_role(array['editor','admin']);
 update public.mr_question_versions set status='published',published_at=now() where id=p_version_id and status='approved' and approved_by is not null returning * into v;
 if v.id is null then raise exception 'Only an approved exact version can be published'; end if;
 perform myrank_private.audit('question.published',v.id); return to_jsonb(v);
end; $$;
create function public.withdraw_question(p_version_id uuid,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_question_versions;
begin
 perform myrank_private.require_role(array['editor','admin']);
 if p_reason is null or length(trim(p_reason))<10 then raise exception 'Explain why this version is being withdrawn'; end if;
 update public.mr_question_versions set status='withdrawn',withdrawn_at=now() where id=p_version_id and status in ('approved','published') returning * into v;
 if v.id is null then raise exception 'Question version unavailable for withdrawal'; end if;
 perform myrank_private.audit('question.withdrawn',v.id,null,jsonb_build_object('reason',left(p_reason,2000))); return to_jsonb(v);
end; $$;

create function public.create_paper(p_title text,p_subject text,p_question_version_ids uuid[],p_duration_minutes integer default 15,p_description text default '') returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_papers; v_count integer;
begin
 perform myrank_private.require_role(array['editor','admin']);
 if coalesce(array_length(p_question_version_ids,1),0) not between 1 and 40 then raise exception 'Choose 1-40 approved questions'; end if;
 select count(distinct id) into v_count from public.mr_question_versions where id=any(p_question_version_ids) and status='published';
 if v_count<>array_length(p_question_version_ids,1) then raise exception 'Every question must be distinct and published'; end if;
 insert into public.mr_papers(title,subject,description,duration_minutes,status,created_by) values(trim(p_title),p_subject,p_description,p_duration_minutes,'published',auth.uid()) returning * into v;
 insert into public.mr_paper_items(paper_id,position,question_version_id) select v.id,ordinal::integer,id from unnest(p_question_version_ids) with ordinality x(id,ordinal);
 perform myrank_private.audit('paper.created',v.id); return to_jsonb(v);
end; $$;
create function public.begin_generation_job(p_subject text,p_skill text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_ai_generation_jobs;
begin
 perform myrank_private.require_role(array['editor','admin']);
 if p_subject is null or p_skill is null or p_subject not in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning') or length(trim(p_skill)) not between 1 and 100 then raise exception 'Choose a supported subject and topic'; end if;
 if (select count(*) from public.mr_ai_generation_jobs where requested_by=auth.uid() and created_at>now()-interval '1 hour')>=5 then raise exception 'Generation limit reached; try later'; end if;
 insert into public.mr_ai_generation_jobs(requested_by,subject,skill,status) values(auth.uid(),p_subject,trim(p_skill),'running') returning * into v;
 perform myrank_private.audit('ai.requested',v.id); return to_jsonb(v);
end; $$;
create function public.complete_generation_job(p_job_id uuid,p_version_id uuid,p_provider text,p_model text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_ai_generation_jobs;
begin
 perform myrank_private.require_role(array['editor','admin']);
 if not exists(select 1 from public.mr_question_versions where id=p_version_id and created_by=auth.uid() and status='draft') then raise exception 'Generated content must be an unpublished draft'; end if;
 update public.mr_ai_generation_jobs set status='completed',question_version_id=p_version_id,provider=left(p_provider,60),model=left(p_model,100),completed_at=now() where id=p_job_id and requested_by=auth.uid() and status in ('queued','running') returning * into v;
 if v.id is null then raise exception 'Generation job unavailable'; end if;
 perform myrank_private.audit('ai.draft_saved',v.id,null,jsonb_build_object('version_id',p_version_id)); return to_jsonb(v);
end; $$;
create function public.fail_generation_job(p_job_id uuid,p_error text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_ai_generation_jobs;
begin
 perform myrank_private.require_role(array['editor','admin']);
 update public.mr_ai_generation_jobs set status='failed',error_message=left(p_error,300),completed_at=now() where id=p_job_id and requested_by=auth.uid() and status in ('queued','running') returning * into v;
 return to_jsonb(v);
end; $$;
create function public.get_relationships() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if myrank_private.role() is null then raise exception 'Sign in to continue' using errcode='42501'; end if;
 return jsonb_build_object('parents',(select coalesce(jsonb_agg(to_jsonb(l)||jsonb_build_object('display_name',p.display_name)),'[]') from public.mr_parent_learner_links l join public.mr_profiles p on p.id=l.parent_id where myrank_private.is_parent(l.learner_id)),
 'grants',(select coalesce(jsonb_agg(to_jsonb(g)||jsonb_build_object('display_name',p.display_name)),'[]') from public.mr_tutor_grants g join public.mr_profiles p on p.id=g.tutor_id where myrank_private.can_read(g.learner_id)),
 'invitations',(select coalesce(jsonb_agg(to_jsonb(i)-'token_hash'),'[]') from myrank_private.invitations i where myrank_private.is_parent(i.learner_id) and i.accepted_at is null and i.revoked_at is null));
end; $$;
create function public.revoke_relationship_invite(p_invite_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v myrank_private.invitations;
begin
 select * into v from myrank_private.invitations where id=p_invite_id;
 if v.id is null or not myrank_private.is_parent(v.learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 update myrank_private.invitations set revoked_at=now() where id=v.id;
 perform myrank_private.audit('invitation.revoked',v.id,v.learner_id); return jsonb_build_object('revoked',true);
end; $$;
create function public.revoke_parent_link(p_learner_id uuid,p_parent_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['parent','tutor','editor','admin']);
 perform 1 from public.mr_learners where id=p_learner_id for update;
 if not exists(select 1 from public.mr_parent_learner_links where learner_id=p_learner_id and parent_id=auth.uid() and status='active' and (relationship='owner' or p_parent_id=auth.uid())) then raise exception 'Access denied' using errcode='42501'; end if;
 if exists(select 1 from public.mr_parent_learner_links where learner_id=p_learner_id and parent_id=p_parent_id and relationship='owner' and status='active') and (select count(*) from public.mr_parent_learner_links where learner_id=p_learner_id and relationship='owner' and status='active')<=1 then raise exception 'The last owner cannot be removed'; end if;
 update public.mr_parent_learner_links set status='revoked' where learner_id=p_learner_id and parent_id=p_parent_id;
 update myrank_private.child_sessions set revoked_at=now() where learner_id=p_learner_id and parent_id=p_parent_id and revoked_at is null;
 perform myrank_private.audit('parent.revoked',p_parent_id,p_learner_id); return jsonb_build_object('revoked',true);
end; $$;
create function public.request_privacy_action(p_kind text,p_learner_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_privacy_requests;
begin
 if myrank_private.role() is null or (p_learner_id is not null and not myrank_private.is_parent(p_learner_id)) then raise exception 'Access denied' using errcode='42501'; end if;
 if (select count(*) from public.mr_privacy_requests where requested_by=auth.uid() and status='requested')>=5 then raise exception 'A request is already pending'; end if;
 insert into public.mr_privacy_requests(requested_by,learner_id,kind) values(auth.uid(),p_learner_id,p_kind) returning * into v;
 perform myrank_private.audit('privacy.requested',v.id,p_learner_id,jsonb_build_object('kind',p_kind)); return to_jsonb(v);
end; $$;
create function public.export_learner_data(p_learner_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not myrank_private.is_parent(p_learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 perform myrank_private.audit('learner.exported',p_learner_id,p_learner_id);
 perform myrank_private.consume_limit('export',10,3600);
 return jsonb_build_object('exported_at',now(),'learner',(select to_jsonb(l) from public.mr_learners l where id=p_learner_id),
 'attempts',(select coalesce(jsonb_agg(myrank_private.attempt_payload(a.id) order by started_at),'[]') from public.mr_attempts a where learner_id=p_learner_id),
 'vocabulary_reviews',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from public.mr_vocabulary_reviews r where learner_id=p_learner_id),
 'assignments',(select coalesce(jsonb_agg(to_jsonb(a)),'[]') from public.mr_assignments a where learner_id=p_learner_id),
 'offline_results',(select coalesce(jsonb_agg(to_jsonb(o)),'[]') from public.mr_offline_results o where learner_id=p_learner_id),
 'encouragements',(select coalesce(jsonb_agg(to_jsonb(e)),'[]') from public.mr_encouragements e where learner_id=p_learner_id),
 'rewards',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from public.mr_reward_events r where learner_id=p_learner_id),
 'leaderboard_preference',(select to_jsonb(p) from public.mr_leaderboard_preferences p where learner_id=p_learner_id));
end; $$;
create function public.get_admin_overview() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['admin']); perform myrank_private.audit('admin.overview_read');
 return jsonb_build_object('counts',jsonb_build_object('accounts',(select count(*) from public.mr_profiles),'learners',(select count(*) from public.mr_learners),'questions',(select count(*) from public.mr_question_versions),'attempts',(select count(*) from public.mr_attempts)),
 'accounts',(select coalesce(jsonb_agg(q),'[]') from (select id,display_name,role,disabled_at,created_at from public.mr_profiles order by created_at desc limit 100) q),
 'learners',(select coalesce(jsonb_agg(q),'[]') from (select id,display_name,year_group,created_at from public.mr_learners order by created_at desc limit 100) q),
 'links',(select coalesce(jsonb_agg(q),'[]') from (select * from public.mr_parent_learner_links order by created_at desc limit 200) q),
 'grants',(select coalesce(jsonb_agg(q),'[]') from (select * from public.mr_tutor_grants order by created_at desc limit 200) q),
 'results',(select coalesce(jsonb_agg(q),'[]') from (select id,learner_id,title,mode,status,raw_score,max_score,submitted_at from public.mr_attempts order by started_at desc limit 100) q),
 'content_issues',(select coalesce(jsonb_agg(q),'[]') from (select * from public.mr_content_issues order by created_at desc limit 100) q),
 'privacy_requests',(select coalesce(jsonb_agg(q),'[]') from (select * from public.mr_privacy_requests order by created_at desc limit 100) q),
 'audit',(select coalesce(jsonb_agg(q),'[]') from (select action,target_id,learner_id,actor_id,occurred_at from myrank_private.audit_events order by id desc limit 100) q));
end; $$;
create function public.set_account_disabled(p_profile_id uuid,p_disabled boolean) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['admin']);
 if p_profile_id=auth.uid() then raise exception 'You cannot disable your own administrative account'; end if;
 update public.mr_profiles set disabled_at=case when p_disabled then now() else null end where id=p_profile_id;
 if not found then raise exception 'Account unavailable'; end if;
 if p_disabled then update myrank_private.child_sessions set revoked_at=now() where parent_id=p_profile_id and revoked_at is null; end if;
 perform myrank_private.audit('account.status_changed',p_profile_id,null,jsonb_build_object('disabled',p_disabled)); return jsonb_build_object('id',p_profile_id,'disabled',p_disabled);
end; $$;

create table myrank_private.rate_buckets (
 actor_key text not null, action text not null, bucket timestamptz not null, hits integer not null,
 primary key(actor_key,action,bucket)
);
create function myrank_private.consume_limit(p_action text,p_max integer,p_window integer,p_child_token text default null) returns void language plpgsql security definer set search_path='' as $$
declare v_key text; v_bucket timestamptz; v_hits integer;
begin
 v_key:=case when p_child_token is null then auth.uid()::text else encode(extensions.digest(p_child_token,'sha256'),'hex') end;
 if v_key is null then raise exception 'Sign in to continue' using errcode='42501'; end if;
 v_bucket:=to_timestamp(floor(extract(epoch from now())/p_window)*p_window);
 insert into myrank_private.rate_buckets(actor_key,action,bucket,hits) values(v_key,p_action,v_bucket,1)
 on conflict(actor_key,action,bucket) do update set hits=myrank_private.rate_buckets.hits+1 returning hits into v_hits;
 if v_hits>p_max then raise exception 'Too many requests; please wait and try again' using errcode='P0001'; end if;
end; $$;
create function public.set_learner_settings(p_learner_id uuid,p_extra_time_percent integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_learner_settings;
begin
 if not myrank_private.is_parent(p_learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 insert into public.mr_learner_settings(learner_id,extra_time_percent,updated_by) values(p_learner_id,p_extra_time_percent,auth.uid())
 on conflict(learner_id) do update set extra_time_percent=excluded.extra_time_percent,updated_by=auth.uid(),updated_at=now() returning * into v;
 perform myrank_private.audit('learner.settings_changed',p_learner_id,p_learner_id,jsonb_build_object('extra_time_percent',p_extra_time_percent));return to_jsonb(v);
end; $$;
create table public.mr_content_issues (
 id uuid primary key default gen_random_uuid(), learner_id uuid not null references public.mr_learners(id), attempt_id uuid not null references public.mr_attempts(id),
 question_version_id uuid not null references public.mr_question_versions(id), description text not null check(length(description) between 10 and 1000),
 status text not null default 'open' check(status in ('open','resolved')), created_at timestamptz not null default now()
);
alter table public.mr_content_issues enable row level security;
revoke all on public.mr_content_issues from anon,authenticated;
create function public.report_question_issue(p_attempt_id uuid,p_question_version_id uuid,p_description text,p_child_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_attempts; v_id uuid;
begin
 select * into v from public.mr_attempts where id=p_attempt_id;
 if v.id is null then raise exception 'Attempt unavailable' using errcode='42501'; end if;
 perform myrank_private.require_learner(v.learner_id,p_child_token,false);
 perform myrank_private.consume_limit('content_issue',10,3600,p_child_token);
 if not exists(select 1 from myrank_private.attempt_keys where attempt_id=v.id and question_version_id=p_question_version_id) then raise exception 'Question unavailable'; end if;
 insert into public.mr_content_issues(learner_id,attempt_id,question_version_id,description) values(v.learner_id,v.id,p_question_version_id,trim(p_description)) returning id into v_id;
 perform myrank_private.audit('content.issue_reported',v_id,v.learner_id);return jsonb_build_object('id',v_id,'status','open');
end; $$;
create function public.run_housekeeping() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_sessions integer;v_invites integer;v_buckets integer;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Service operation only' using errcode='42501';end if;
 delete from myrank_private.child_sessions where expires_at<now()-interval '7 days';get diagnostics v_sessions=row_count;
 delete from myrank_private.invitations where expires_at<now()-interval '30 days';get diagnostics v_invites=row_count;
 delete from myrank_private.rate_buckets where bucket<now()-interval '2 days';get diagnostics v_buckets=row_count;
 return jsonb_build_object('expired_sessions',v_sessions,'expired_invites',v_invites,'old_rate_buckets',v_buckets);
end; $$;


-- Only a DB-operator-configured, verified owner email can bootstrap administrative access.
create function public.ensure_profile() returns jsonb language plpgsql security definer set search_path='' as $$
declare u auth.users;v public.mr_profiles;
begin
 if auth.uid() is null then raise exception 'Sign in to continue' using errcode='42501';end if;
 select * into u from auth.users where id=auth.uid();
 if u.id is null or u.email_confirmed_at is null then raise exception 'Confirm your email before using the platform' using errcode='42501';end if;
 insert into public.mr_profiles(id,display_name,role) values(u.id,left(coalesce(nullif(trim(u.raw_user_meta_data->>'display_name'),''),'My account'),80),'parent') on conflict do nothing;
 if exists(select 1 from myrank_private.owner_bootstrap where email=lower(u.email)) then
  update public.mr_profiles set role='admin' where id=u.id and role<>'admin' and disabled_at is null;
  if found then perform myrank_private.audit('owner.verified_bootstrap',u.id);end if;
 end if;
 select * into v from public.mr_profiles where id=u.id and disabled_at is null;
 if v.id is null then raise exception 'Account disabled; contact support' using errcode='42501';end if;
 return to_jsonb(v)-'disabled_at';
end; $$;
create function myrank_private.owner_confirmed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.email_confirmed_at is not null and exists(select 1 from myrank_private.owner_bootstrap where email=lower(new.email)) then
  update public.mr_profiles set role='admin' where id=new.id and role<>'admin' and disabled_at is null;
 end if;return new;
end; $$;
create trigger myrank_owner_confirmed after update of email_confirmed_at on auth.users for each row execute function myrank_private.owner_confirmed();

-- Revoke the PostgreSQL default PUBLIC function execution grant.
revoke all on function public.app_bootstrap(text) from public,anon,authenticated;
grant execute on function public.app_bootstrap(text) to anon,authenticated;
revoke all on function public.get_child_home(text) from public,anon,authenticated;
grant execute on function public.get_child_home(text) to anon,authenticated;
revoke all on function public.create_learner(text,integer,text) from public,anon,authenticated;
grant execute on function public.create_learner(text,integer,text) to authenticated;
revoke all on function public.open_child_session(uuid) from public,anon,authenticated;
grant execute on function public.open_child_session(uuid) to authenticated;
revoke all on function public.close_child_session(text) from public,anon,authenticated;
grant execute on function public.close_child_session(text) to anon,authenticated;
revoke all on function public.create_relationship_invite(uuid,text,text) from public,anon,authenticated;
grant execute on function public.create_relationship_invite(uuid,text,text) to authenticated;
revoke all on function public.accept_relationship_invite(text) from public,anon,authenticated;
grant execute on function public.accept_relationship_invite(text) to authenticated;
revoke all on function public.revoke_tutor_grant(uuid) from public,anon,authenticated;
grant execute on function public.revoke_tutor_grant(uuid) to authenticated;
revoke all on function public.assign_paper(uuid,uuid,date,text) from public,anon,authenticated;
grant execute on function public.assign_paper(uuid,uuid,date,text) to authenticated;
revoke all on function public.send_encouragement(uuid,text) from public,anon,authenticated;
grant execute on function public.send_encouragement(uuid,text) to authenticated;
revoke all on function public.start_attempt(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.start_attempt(uuid,uuid,text,text) to anon,authenticated;
revoke all on function public.get_attempt(uuid,text) from public,anon,authenticated;
grant execute on function public.get_attempt(uuid,text) to anon,authenticated;
revoke all on function public.save_answer(uuid,uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.save_answer(uuid,uuid,text,integer,text) to anon,authenticated;
revoke all on function public.submit_attempt(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.submit_attempt(uuid,uuid,text) to anon,authenticated;
revoke all on function public.get_hint(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.get_hint(uuid,uuid,text) to anon,authenticated;
revoke all on function public.get_vocabulary(text) from public,anon,authenticated;
grant execute on function public.get_vocabulary(text) to anon,authenticated;
revoke all on function public.review_vocabulary(uuid,integer,uuid,text) from public,anon,authenticated;
grant execute on function public.review_vocabulary(uuid,integer,uuid,text) to anon,authenticated;
revoke all on function public.get_progress(uuid,text) from public,anon,authenticated;
grant execute on function public.get_progress(uuid,text) to anon,authenticated;
revoke all on function public.create_print_manifest(uuid) from public,anon,authenticated;
grant execute on function public.create_print_manifest(uuid) to authenticated;
revoke all on function public.get_print_manifest(uuid) from public,anon,authenticated;
grant execute on function public.get_print_manifest(uuid) to authenticated;
revoke all on function public.record_offline_result(uuid,uuid,integer,integer,text) from public,anon,authenticated;
grant execute on function public.record_offline_result(uuid,uuid,integer,integer,text) to authenticated;
revoke all on function public.verify_offline_result(uuid,text) from public,anon,authenticated;
grant execute on function public.verify_offline_result(uuid,text) to authenticated;
revoke all on function public.correct_offline_result(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.correct_offline_result(uuid,integer,text) to authenticated;
revoke all on function public.set_leaderboard_preference(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.set_leaderboard_preference(uuid,boolean,text) to authenticated;
revoke all on function public.get_leaderboard(text,text) from public,anon,authenticated;
grant execute on function public.get_leaderboard(text,text) to anon,authenticated;
revoke all on function public.save_question_draft(text,text,text,jsonb,text,text,text,text) from public,anon,authenticated;
grant execute on function public.save_question_draft(text,text,text,jsonb,text,text,text,text) to authenticated;
revoke all on function public.revise_question(uuid,text,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.revise_question(uuid,text,jsonb,text,text,text) to authenticated;
revoke all on function public.list_editorial() from public,anon,authenticated;
grant execute on function public.list_editorial() to authenticated;
revoke all on function public.submit_question_for_review(uuid) from public,anon,authenticated;
grant execute on function public.submit_question_for_review(uuid) to authenticated;
revoke all on function public.review_question(uuid,boolean,jsonb,text) from public,anon,authenticated;
grant execute on function public.review_question(uuid,boolean,jsonb,text) to authenticated;
revoke all on function public.publish_question(uuid) from public,anon,authenticated;
grant execute on function public.publish_question(uuid) to authenticated;
revoke all on function public.withdraw_question(uuid,text) from public,anon,authenticated;
grant execute on function public.withdraw_question(uuid,text) to authenticated;
revoke all on function public.create_paper(text,text,uuid[],integer,text) from public,anon,authenticated;
grant execute on function public.create_paper(text,text,uuid[],integer,text) to authenticated;
revoke all on function public.begin_generation_job(text,text) from public,anon,authenticated;
grant execute on function public.begin_generation_job(text,text) to authenticated;
revoke all on function public.complete_generation_job(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.complete_generation_job(uuid,uuid,text,text) to authenticated;
revoke all on function public.fail_generation_job(uuid,text) from public,anon,authenticated;
grant execute on function public.fail_generation_job(uuid,text) to authenticated;
revoke all on function public.get_relationships() from public,anon,authenticated;
grant execute on function public.get_relationships() to authenticated;
revoke all on function public.revoke_relationship_invite(uuid) from public,anon,authenticated;
grant execute on function public.revoke_relationship_invite(uuid) to authenticated;
revoke all on function public.revoke_parent_link(uuid,uuid) from public,anon,authenticated;
grant execute on function public.revoke_parent_link(uuid,uuid) to authenticated;
revoke all on function public.request_privacy_action(text,uuid) from public,anon,authenticated;
grant execute on function public.request_privacy_action(text,uuid) to authenticated;
revoke all on function public.export_learner_data(uuid) from public,anon,authenticated;
grant execute on function public.export_learner_data(uuid) to authenticated;
revoke all on function public.get_admin_overview() from public,anon,authenticated;
grant execute on function public.get_admin_overview() to authenticated;
revoke all on function public.set_account_disabled(uuid,boolean) from public,anon,authenticated;
grant execute on function public.set_account_disabled(uuid,boolean) to authenticated;
revoke all on function public.set_learner_settings(uuid,integer) from public,anon,authenticated;
grant execute on function public.set_learner_settings(uuid,integer) to authenticated;
revoke all on function public.report_question_issue(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.report_question_issue(uuid,uuid,text,text) to anon,authenticated;
revoke all on function public.run_housekeeping() from public,anon,authenticated;
grant execute on function public.run_housekeeping() to service_role;
revoke all on function public.ensure_profile() from public,anon,authenticated;
grant execute on function public.ensure_profile() to authenticated;
revoke all on all functions in schema myrank_private from public,anon,authenticated;
grant usage on schema myrank_private to authenticated;
grant execute on function myrank_private.role(),myrank_private.is_parent(uuid),myrank_private.can_read(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
