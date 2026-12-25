create function public.reveal_daily_riddle(p_day date,p_riddle_id integer,p_child_token text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  progress myrank_private.learner_riddle_progress;
  puzzle myrank_private.daily_riddles;
begin
  progress := myrank_private.riddle_progress_for_today(myrank_private.child_learner(p_child_token));
  puzzle := myrank_private.riddle_by_sequence(progress.sequence_number);
  if progress.riddle_day=p_day and progress.solved_count<3 and puzzle.id=p_riddle_id then
    return jsonb_build_object('answer',puzzle.answers[1]);
  end if;
  return '{}'::jsonb;
end $$;

create table myrank_private.ai_accounts (
  parent_id uuid primary key references public.mr_profiles(id) on delete cascade,
  plan text not null default 'starter' check(plan in ('starter','practice-plus','family')),
  period date not null,
  used integer not null default 0 check(used>=0)
);
alter table myrank_private.ai_accounts enable row level security;
revoke all on myrank_private.ai_accounts from public,anon,authenticated;

-- The child session identifies the paying parent. Only trusted administration can change the plan.
create function public.training_credits(p_action text,p_child_token text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  learner uuid := myrank_private.child_learner(p_child_token);
  owner_id uuid;
  account myrank_private.ai_accounts;
  month_start date := date_trunc('month',now() at time zone 'Europe/London')::date;
  cost integer := case p_action when 'balance' then 0 when 'reply' then 1 when 'scan' then 3 end;
  cap integer;
begin
  if cost is null then raise exception 'Unknown training action'; end if;
  if exists(select 1 from public.mr_attempts where learner_id=learner and status='in_progress' and mode in ('timed','independent')) then
    return jsonb_build_object('locked',true);
  end if;
  select parent_id into strict owner_id from myrank_private.child_sessions
    where token_hash=encode(extensions.digest(p_child_token,'sha256'),'hex') and learner_id=learner;
  insert into myrank_private.ai_accounts(parent_id,period) values(owner_id,month_start)
    on conflict(parent_id) do nothing;
  select * into strict account from myrank_private.ai_accounts where parent_id=owner_id for update;
  cap := case account.plan when 'family' then 1200 when 'practice-plus' then 500 else 20 end;
  if account.period<>month_start then account.used:=0; end if;
  if account.used+cost>cap then
    return jsonb_build_object('ok',false,'remaining',greatest(0,cap-account.used),'cap',cap,'plan',account.plan);
  end if;
  update myrank_private.ai_accounts set period=month_start,used=account.used+cost where parent_id=owner_id;
  return jsonb_build_object('ok',true,'remaining',cap-account.used-cost,'cap',cap,'plan',account.plan);
end $$;
revoke all on function public.reveal_daily_riddle(date,integer,text), public.training_credits(text,text) from public,anon,authenticated;
grant execute on function public.reveal_daily_riddle(date,integer,text), public.training_credits(text,text) to anon;
