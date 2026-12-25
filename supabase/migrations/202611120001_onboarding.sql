begin;

alter table public.mr_learners
  add column username text check (username ~ '^[A-Za-z0-9][A-Za-z0-9_-]{2,19}$');

create function public.complete_learner_onboarding(p_username text, p_avatar text, p_theme text, p_child_token text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  learner_id uuid := myrank_private.child_learner(p_child_token);
  chosen_name text := trim(p_username);
  saved public.mr_learners;
begin
  if chosen_name is null or chosen_name !~ '^[A-Za-z0-9][A-Za-z0-9_-]{2,19}$' then
    raise exception 'Choose a username with 3 to 20 letters, numbers, dashes or underscores. Start with a letter or number.' using errcode='22023';
  end if;
  perform myrank_private.consume_limit('complete_learner_onboarding',30,60,p_child_token);
  update public.mr_learners
    set username=chosen_name, avatar=p_avatar, theme=p_theme
    where id=learner_id
    returning * into strict saved;
  return jsonb_build_object('username',saved.username,'avatar',saved.avatar,'theme',saved.theme);
end;
$$;

create or replace function myrank_private.profile_created()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.mr_profiles(id,display_name,role) values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''),'My account'),80),
    case
      when new.email_confirmed_at is not null and exists (
        select 1 from myrank_private.owner_bootstrap where email=lower(new.email)
      ) then 'admin'
      when new.raw_user_meta_data->>'account_type'='tutor' then 'tutor'
      else 'parent'
    end
  );
  return new;
end;
$$;

create function public.accept_tutor_onboarding_invite(p_token text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare accepted jsonb;
begin
  perform myrank_private.require_role(array['parent','tutor']);
  accepted := public.accept_relationship_invite(p_token);
  if accepted->>'kind' <> 'tutor' then
    raise exception 'This invitation is for a guardian. Open the original link to accept it.' using errcode='22023';
  end if;
  update public.mr_profiles set role='tutor'
    where id=auth.uid() and role='parent'
    and not exists (
      select 1 from public.mr_parent_learner_links where parent_id=auth.uid() and status='active'
    );
  return accepted;
end;
$$;

revoke all on function public.complete_learner_onboarding(text,text,text,text) from public,anon,authenticated;
grant execute on function public.complete_learner_onboarding(text,text,text,text) to anon,authenticated;
revoke all on function public.accept_tutor_onboarding_invite(text) from public,anon,authenticated;
grant execute on function public.accept_tutor_onboarding_invite(text) to authenticated;

commit;
