begin;
create table myrank_private.feature_flags(name text primary key,enabled boolean not null default false);
insert into myrank_private.feature_flags values('tutors',false);
revoke all on myrank_private.feature_flags from public,anon,authenticated;
create function myrank_private.tutors_enabled() returns boolean language sql stable security definer set search_path='' as $$select coalesce((select enabled from myrank_private.feature_flags where name='tutors'),false)$$;
create or replace function myrank_private.role() returns text language sql stable security definer set search_path='' as $$
select p.role from public.mr_profiles p join auth.users u on u.id=p.id where p.id=auth.uid() and p.disabled_at is null and u.email_confirmed_at is not null and (p.role<>'tutor' or myrank_private.tutors_enabled());$$;
create or replace function myrank_private.can_read(p_learner_id uuid) returns boolean language sql stable security definer set search_path='' as $$
select myrank_private.is_parent(p_learner_id) or (myrank_private.tutors_enabled() and myrank_private.role() is not null and exists(select 1 from public.mr_tutor_grants where learner_id=p_learner_id and tutor_id=auth.uid() and status='active'));$$;
create or replace function myrank_private.can_assign(p_learner_id uuid) returns boolean language sql stable security definer set search_path='' as $$
select myrank_private.is_parent(p_learner_id) or (myrank_private.tutors_enabled() and myrank_private.role() is not null and exists(select 1 from public.mr_tutor_grants where learner_id=p_learner_id and tutor_id=auth.uid() and status='active' and can_assign));$$;
create function myrank_private.guard_tutor_launch() returns trigger language plpgsql security definer set search_path='' as $$
begin if (TG_TABLE_NAME='invitations' and to_jsonb(new)->>'kind'='tutor') or (TG_TABLE_NAME='mr_tutor_grants' and to_jsonb(new)->>'status'='active') then
if not myrank_private.tutors_enabled() then raise exception 'Tutor access is not available yet' using errcode='42501';end if;end if;return new;end;$$;
create trigger tutor_invite_launch before insert on myrank_private.invitations for each row execute function myrank_private.guard_tutor_launch();
create trigger tutor_grant_launch before insert or update on public.mr_tutor_grants for each row execute function myrank_private.guard_tutor_launch();
revoke all on function myrank_private.tutors_enabled(),myrank_private.guard_tutor_launch() from public,anon,authenticated;
commit;
