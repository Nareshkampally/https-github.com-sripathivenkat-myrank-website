begin;
-- Hosted PostgreSQL has pg_cron. The isolated local WASM test database does not.
do $$begin
 if exists(select 1 from pg_available_extensions where name='pg_cron') then
  if to_regprocedure('myrank_private.apply_privacy_retention(boolean)') is null then
   raise exception 'Install and verify the privacy retention worker before scheduling';
  end if;
  create extension if not exists pg_cron with schema pg_catalog;
  execute 'grant usage on schema cron to postgres';
  execute 'grant all privileges on all tables in schema cron to postgres';
  execute $sql$select cron.schedule('myrank-privacy-retention','17 3 * * *','select myrank_private.apply_privacy_retention(false);')$sql$;
 end if;
end;$$;
commit;
