-- Recheck structural validity at the publication boundary, including imported
-- drafts that did not originate in the normal browser authoring form.
create or replace function myrank_private.validate_options(p_options jsonb) returns void language plpgsql set search_path='' as $$
begin
 if p_options is null or jsonb_typeof(p_options)<>'array' or jsonb_array_length(p_options)<>4 then raise exception 'Four answer options are required'; end if;
 if (select count(distinct x->>'id') from jsonb_array_elements(p_options) x where x->>'id' in ('A','B','C','D') and length(trim(x->>'text')) between 1 and 1000)<>4 then raise exception 'Options need distinct IDs A-D and non-empty text'; end if;
 if (select count(distinct regexp_replace(lower(trim(x->>'text')),'[[:space:]]+',' ','g')) from jsonb_array_elements(p_options) x)<>4 then raise exception 'Answer option text must be distinct; duplicate choices cannot be published'; end if;
end; $$;
revoke all on function myrank_private.validate_options(jsonb) from public,anon,authenticated;
alter function public.publish_question(uuid) set schema myrank_private;
alter function myrank_private.publish_question(uuid) rename to publish_reviewed_question;
revoke all on function myrank_private.publish_reviewed_question(uuid) from public,anon,authenticated;
create function public.publish_question(p_version_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.mr_question_versions;k myrank_private.answer_keys;
begin
 perform myrank_private.require_role(array['admin','editor']);
 select * into v from public.mr_question_versions where id=p_version_id for update;
 if v.id is null then raise exception 'Question unavailable'; end if;
 perform myrank_private.validate_options(v.options);
 select * into k from myrank_private.answer_keys where question_version_id=v.id;
 if k.question_version_id is null or length(k.explanation)<10 or length(trim(v.stem))<10 then raise exception 'A complete question, exact key and worked explanation are required'; end if;
 return myrank_private.publish_reviewed_question(p_version_id);
end; $$;
revoke all on function public.publish_question(uuid) from public,anon,authenticated;
grant execute on function public.publish_question(uuid) to authenticated;
notify pgrst,'reload schema';
