begin;

-- The dashboard or Content Studio can store review copies here. Access is
-- limited to active editorial staff. The learner papers and marking keys
-- continue through the existing, separately reviewed publication workflow.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('myrank-paper-files','myrank-paper-files',false,26214400,array['application/pdf'])
on conflict (id) do nothing;

do $$
begin
  if not exists(select 1 from storage.buckets where id='myrank-paper-files'
    and public=false and file_size_limit=26214400 and allowed_mime_types=array['application/pdf']) then
    raise exception 'MyRank paper bucket exists with unexpected security settings.';
  end if;
end;
$$;

create table myrank_private.question_paper_files (
  id uuid primary key default gen_random_uuid(),
  sha256 text not null unique check(sha256 ~ '^[a-f0-9]{64}$'),
  title text not null check(length(title) between 3 and 160),
  kind text not null check(kind in ('question_paper','mark_scheme','guidance')),
  rights_reference text not null check(length(rights_reference) between 8 and 500),
  size_bytes bigint not null check(size_bytes between 1 and 26214400),
  uploaded_by uuid not null references public.mr_profiles(id),
  created_at timestamptz not null default now(),
  stored_at timestamptz
);
revoke all on myrank_private.question_paper_files from public,anon,authenticated;

create function myrank_private.can_access_question_paper_object(p_name text,p_upload boolean)
returns boolean language sql stable security definer set search_path='' as $$
  select case
    when coalesce(myrank_private.role(),'') not in ('admin','editor') or coalesce(p_name,'') !~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}\.pdf$' then false
    else exists (
      select 1 from myrank_private.question_paper_files
       where id=left(p_name,36)::uuid and (
         (p_upload and stored_at is null and uploaded_by=auth.uid()) or
         (not p_upload and (stored_at is not null or uploaded_by=auth.uid()))
       )
    )
  end;
$$;
revoke all on function myrank_private.can_access_question_paper_object(text,boolean) from public,anon,authenticated;
grant execute on function myrank_private.can_access_question_paper_object(text,boolean) to authenticated;

-- Restrictive policies also prevent broad policies on another bucket from
-- inadvertently granting access to this one.
create policy myrank_paper_staff_insert on storage.objects for insert to authenticated
with check(bucket_id='myrank-paper-files' and myrank_private.can_access_question_paper_object(name,true));
create policy myrank_paper_staff_select on storage.objects for select to authenticated
using(bucket_id='myrank-paper-files' and myrank_private.can_access_question_paper_object(name,false));
create policy myrank_paper_limit_insert on storage.objects as restrictive for insert to authenticated
with check(bucket_id<>'myrank-paper-files' or myrank_private.can_access_question_paper_object(name,true));
create policy myrank_paper_limit_select on storage.objects as restrictive for select to authenticated
using(bucket_id<>'myrank-paper-files' or myrank_private.can_access_question_paper_object(name,false));
create policy myrank_paper_no_anonymous on storage.objects as restrictive for all to anon
using(bucket_id<>'myrank-paper-files') with check(bucket_id<>'myrank-paper-files');
create policy myrank_paper_no_browser_update on storage.objects as restrictive for update to authenticated
using(bucket_id<>'myrank-paper-files') with check(bucket_id<>'myrank-paper-files');
create policy myrank_paper_no_browser_delete on storage.objects as restrictive for delete to authenticated
using(bucket_id<>'myrank-paper-files');

create function public.register_question_paper_file(
  p_title text,p_kind text,p_rights_reference text,p_sha256 text,p_size_bytes bigint
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v myrank_private.question_paper_files;
begin
  perform myrank_private.require_role(array['admin','editor']);
  perform myrank_private.consume_limit('question_paper_file_register',30,60);
  if p_title is null or length(trim(p_title)) not between 3 and 160 or
     p_kind is null or p_kind not in ('question_paper','mark_scheme','guidance') or
     p_rights_reference is null or length(trim(p_rights_reference)) not between 8 and 500 or
     p_sha256 is null or p_sha256 !~ '^[a-f0-9]{64}$' or p_size_bytes is null or p_size_bytes not between 1 and 26214400 then
    raise exception 'Enter a title, valid PDF and permission reference.' using errcode='22023';
  end if;
  insert into myrank_private.question_paper_files(sha256,title,kind,rights_reference,size_bytes,uploaded_by)
    values(p_sha256,trim(p_title),p_kind,trim(p_rights_reference),p_size_bytes,auth.uid())
    on conflict(sha256) do nothing returning * into v;
  if found then
    perform myrank_private.audit('question_paper_file.registered',v.id);
  else
    select * into strict v from myrank_private.question_paper_files where sha256=p_sha256;
    if v.size_bytes<>p_size_bytes or v.kind<>p_kind
      or (v.stored_at is null and v.uploaded_by<>auth.uid()) then
      raise exception 'This PDF has already been registered. Ask an editor to check the existing record.' using errcode='23505';
    end if;
  end if;
  return jsonb_build_object('id',v.id,'stored',v.stored_at is not null);
end;
$$;

create function public.complete_question_paper_file(p_file_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v myrank_private.question_paper_files;
begin
  perform myrank_private.require_role(array['admin','editor']);
  select * into v from myrank_private.question_paper_files where id=p_file_id for update;
  if v.id is null or v.uploaded_by<>auth.uid() then raise exception 'Access denied' using errcode='42501'; end if;
  if not exists (
    select 1 from storage.objects o where o.bucket_id='myrank-paper-files' and o.name=v.id::text||'.pdf'
     and o.metadata->>'size'=v.size_bytes::text and o.metadata->>'mimetype'='application/pdf'
  ) then
    raise exception 'Supabase Storage has not confirmed the complete PDF.' using errcode='22023';
  end if;
  if v.stored_at is null then
    update myrank_private.question_paper_files set stored_at=now() where id=p_file_id;
    perform myrank_private.audit('question_paper_file.stored',v.id);
  end if;
  return jsonb_build_object('id',v.id,'stored',true);
end;
$$;

create function public.list_question_paper_files(p_after uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform myrank_private.require_role(array['admin','editor']);
  return (with rows as materialized (
    select id,title,kind,rights_reference,size_bytes,sha256,stored_at
    from myrank_private.question_paper_files
    where p_after is null or id>p_after
    order by id limit 41
  ), page as (select * from rows order by id limit 40)
  select jsonb_build_object('files',coalesce(jsonb_agg(to_jsonb(page) order by id),'[]'::jsonb),
    'next_cursor',case when (select count(*) from rows)>40 then (select id from page order by id desc limit 1) else null end)
  from page);
end;
$$;

revoke all on function public.register_question_paper_file(text,text,text,text,bigint),
  public.complete_question_paper_file(uuid),public.list_question_paper_files(uuid) from public,anon,authenticated;
grant execute on function public.register_question_paper_file(text,text,text,text,bigint),
  public.complete_question_paper_file(uuid),public.list_question_paper_files(uuid) to authenticated;

create or replace function myrank_private.profile_created()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.mr_profiles(id,display_name,role) values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''),
      nullif(trim(new.raw_user_meta_data->>'full_name'),''),'My account'),80),
    case when new.email_confirmed_at is not null and exists (
      select 1 from myrank_private.owner_bootstrap where email=lower(new.email)
    ) then 'admin'
    when new.raw_user_meta_data->>'account_type'='tutor' then 'tutor'
    else 'parent' end
  );
  return new;
end;
$$;

notify pgrst,'reload schema';
commit;
