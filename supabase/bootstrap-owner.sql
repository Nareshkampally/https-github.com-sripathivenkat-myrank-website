-- Run inside a transaction with SET LOCAL myrank.owner_email on the same connection.
-- The normal sign-in flow assigns the administrator role to the verified owner.
do $bootstrap$
declare
  owner_email text := lower(trim(current_setting('myrank.owner_email', true)));
begin
  if coalesce(owner_email, '') = '' then
    raise exception 'Set myrank.owner_email before running bootstrap-owner.sql';
  end if;

  if (select count(*) from auth.users where lower(email) = owner_email
      and email_confirmed_at is not null) <> 1 then
    raise exception 'Expected exactly one verified account for the owner email';
  end if;

  insert into myrank_private.owner_bootstrap(email)
    values (owner_email) on conflict (email) do nothing;
end
$bootstrap$;
