-- Saved results. Run once in Supabase: SQL Editor > paste this file > Run.
-- The database itself decides who may see what, so the website cannot get it wrong.

create table public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('student', 'recruiter')),
  title text not null check (char_length(title) between 1 and 120),
  summary jsonb not null check (jsonb_typeof(summary) = 'object' and octet_length(summary::text) <= 20000),
  created_at timestamptz not null default now()
);

create index analyses_by_user on public.analyses (user_id, created_at desc);

alter table public.analyses enable row level security;

-- nobody gets anything by default; signed-in people get only what is listed here
revoke all on public.analyses from anon, authenticated;
grant select, delete on public.analyses to authenticated;
-- user_id, id and created_at cannot be chosen by the browser, and nothing can be edited
grant insert (kind, title, summary) on public.analyses to authenticated;

create policy "read own" on public.analyses for select to authenticated using (user_id = (select auth.uid()));
create policy "add own" on public.analyses for insert to authenticated with check (user_id = (select auth.uid()));
create policy "delete own" on public.analyses for delete to authenticated using (user_id = (select auth.uid()));

-- one account cannot fill the database
create function public.limit_analyses() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.analyses where user_id = new.user_id) >= 100 then
    raise exception 'History is full. Delete some results first.';
  end if;
  return new;
end $$;

create trigger limit_analyses before insert on public.analyses
  for each row execute function public.limit_analyses();

-- a person can delete their own account; their saved results go with it
create function public.delete_my_account() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
