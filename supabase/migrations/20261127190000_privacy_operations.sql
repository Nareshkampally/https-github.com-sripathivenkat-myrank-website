begin;
-- Legacy table has no application callers; preserve its rows but close unintended API access.
do $$begin if to_regclass('public.reviews') is not null then
 alter table public.reviews enable row level security;
 revoke all on public.reviews from anon,authenticated;
end if;end;$$;

create or replace function myrank_private.correct_learner_record(p_learner_id uuid,p_name text,p_year_group integer,p_instruction_reference text)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if p_instruction_reference is null or length(trim(p_instruction_reference))<12 then raise exception 'Documented controller instruction required' using errcode='22023';end if;
 if p_name is null or length(trim(p_name)) not between 1 and 50 or p_year_group is null or p_year_group not between 3 and 7 then raise exception 'Invalid correction' using errcode='22023';end if;
 update public.mr_learners set display_name=trim(p_name),year_group=p_year_group where id=p_learner_id;
 if not found then raise exception 'Learner unavailable' using errcode='22023';end if;
 insert into myrank_private.audit_events(action,learner_id,target_id,detail) values('privacy.corrected',p_learner_id,p_learner_id,jsonb_build_object('instruction_reference',p_instruction_reference,'fields',jsonb_build_array('display_name','year_group')));
 return jsonb_build_object('corrected',true,'learner_id',p_learner_id);
end;$$;
revoke all on function myrank_private.correct_learner_record(uuid,text,integer,text) from public,anon,authenticated,service_role;

create or replace function myrank_private.erase_learner_record(p_learner_id uuid,p_instruction_reference text,p_dry_run boolean default true)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r record;v_count bigint;v_counts jsonb:='{}';v_attempts uuid[];v_offline uuid[];
begin
 if p_instruction_reference is null or length(trim(p_instruction_reference))<12 then raise exception 'Documented controller instruction required' using errcode='22023';end if;
 perform 1 from public.mr_learners where id=p_learner_id for update;
 if not found then raise exception 'Learner unavailable' using errcode='22023';end if;
 if p_dry_run is null then raise exception 'Choose dry run or approved execution explicitly' using errcode='22023';end if;
 if exists(select 1 from myrank_private.training_export_members where learner_id=p_learner_id) then
 raise exception 'Training export membership requires a separate derived-data and recipient review before erasure' using errcode='22023';end if;
 select coalesce(array_agg(id),'{}') into v_attempts from public.mr_attempts where learner_id=p_learner_id;
 select coalesce(array_agg(id),'{}') into v_offline from public.mr_offline_results where learner_id=p_learner_id;
 for r in select c.table_schema,c.table_name from information_schema.columns c join information_schema.tables t using(table_catalog,table_schema,table_name)
 where c.table_schema in ('public','myrank_private') and c.column_name='learner_id' and t.table_type='BASE TABLE'
 order by case c.table_name when 'mr_content_issues' then 0 when 'mr_attempts' then 2 else 1 end,c.table_schema,c.table_name
 loop
 execute format('select count(*) from %I.%I where learner_id=$1',r.table_schema,r.table_name) into v_count using p_learner_id;
 v_counts:=v_counts||jsonb_build_object(r.table_schema||'.'||r.table_name,v_count);
 if not p_dry_run and r.table_name not in ('mr_privacy_requests','audit_events') then
 execute format('delete from %I.%I where learner_id=$1',r.table_schema,r.table_name) using p_learner_id;end if;
 end loop;
 if p_dry_run then return jsonb_build_object('dry_run',true,'learner_id',p_learner_id,'direct_records',v_counts,'attempts_with_cascades',cardinality(v_attempts),'offline_results_with_cascades',cardinality(v_offline));end if;
 delete from myrank_private.audit_events where learner_id=p_learner_id or target_id=p_learner_id or target_id=any(v_attempts) or target_id=any(v_offline);
 update public.mr_privacy_requests set learner_id=null,status=case when kind='delete' then 'completed' else status end where learner_id=p_learner_id;
 delete from public.mr_learners where id=p_learner_id;
 insert into myrank_private.audit_events(action,detail) values('privacy.erased',jsonb_build_object('instruction_reference',p_instruction_reference,'scope','active learner database records','backups_and_downloads','separate review required'));
 return jsonb_build_object('erased',true,'active_database_only',true,'direct_records',v_counts,'backup_erasure_asserted',false);
end;$$;
revoke all on function myrank_private.erase_learner_record(uuid,text,boolean) from public,anon,authenticated,service_role;
commit;
