-- ChessBoost database. Paste into Supabase > SQL Editor and run. Safe to run again: it never deletes data.

-- Saved progress, one row per user.
create table if not exists public.progress (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.progress enable row level security;
drop policy if exists "read own progress" on public.progress;
drop policy if exists "insert own progress" on public.progress;
drop policy if exists "update own progress" on public.progress;
drop policy if exists "delete own progress" on public.progress;
create policy "read own progress"   on public.progress for select using (auth.uid() = user_id);
create policy "insert own progress" on public.progress for insert with check (auth.uid() = user_id);
create policy "update own progress" on public.progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own progress" on public.progress for delete using (auth.uid() = user_id);
grant select, insert, update, delete on public.progress to authenticated;

-- Pro status. Written only by the Stripe webhook; people can read their own row and nothing else.
create table if not exists public.entitlements (
  user_id uuid primary key references auth.users on delete cascade,
  pro boolean not null default false,
  plan text,
  renews_at timestamptz,
  stripe_customer text
);
alter table public.entitlements add column if not exists status text;
alter table public.entitlements add column if not exists cancels boolean not null default false;
alter table public.entitlements enable row level security;
drop policy if exists "read own entitlement" on public.entitlements;
create policy "read own entitlement" on public.entitlements for select using (auth.uid() = user_id);
revoke insert, update, delete on public.entitlements from anon, authenticated;
grant select on public.entitlements to authenticated;
grant all on public.entitlements to service_role;

-- Pro lessons, one row per course. Only people with Pro can read them. Filled by the deploy (scripts/split-pro.mjs).
create table if not exists public.pro_content (id text primary key, data jsonb not null);
alter table public.pro_content enable row level security;
drop policy if exists "pro reads lessons" on public.pro_content;
create policy "pro reads lessons" on public.pro_content for select using (
  exists (select 1 from public.entitlements e where e.user_id = auth.uid() and e.pro and (e.renews_at is null or e.renews_at > now() - interval '3 days')));
revoke insert, update, delete on public.pro_content from anon, authenticated;
grant select on public.pro_content to authenticated;
grant all on public.pro_content to service_role;

-- "Delete my account" in Preferences. Removes the login; the rows above go with it.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  if exists (select 1 from public.entitlements where user_id = auth.uid() and pro and stripe_customer is not null and not cancels) then
    raise exception 'Cancel your Pro plan first, so you are not charged again.';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Visitor numbers: daily totals only. No names, no addresses, nothing about a single person.
create table if not exists public.daily_totals (day date not null default current_date, name text not null, n integer not null default 0, primary key (day, name));
alter table public.daily_totals enable row level security;
revoke all on public.daily_totals from anon, authenticated;
create or replace function public.track(event text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if event not in ('visit', 'new_visitor', 'line_finished', 'sign_up', 'paywall', 'pro_click') then return; end if;
  insert into public.daily_totals as t (day, name, n) values (current_date, event, 1)
  on conflict (day, name) do update set n = t.n + 1;
end $$;
revoke all on function public.track(text) from public;
grant execute on function public.track(text) to anon, authenticated;
