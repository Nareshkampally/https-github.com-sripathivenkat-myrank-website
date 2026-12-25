create table public.myrank_keepalive (
  ok boolean primary key default true check (ok)
);

insert into public.myrank_keepalive (ok) values (true);

alter table public.myrank_keepalive enable row level security;
revoke all on table public.myrank_keepalive from public, anon, authenticated;
grant select (ok) on table public.myrank_keepalive to anon, authenticated;

create policy myrank_keepalive_read
  on public.myrank_keepalive
  for select
  to anon, authenticated
  using (ok);
