-- ChessDart database. Paste into Supabase > SQL Editor and run. Safe to run again: it never deletes data.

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

-- Leaderboard. People choose to join, with a public name. The app only ever calls the lb_ functions below: nobody can
-- read or write these tables directly, and nobody can touch another person's row. To remove a rude name, set
-- players.hidden to true in the Table Editor.
create table if not exists public.players (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null,
  league integer not null default 2 check (league between 2 and 8),
  level integer not null default 1,
  streak integer not null default 0,
  hidden boolean not null default false,
  joined_at timestamptz not null default now()
);
create unique index if not exists players_name on public.players (lower(name));
create table if not exists public.week_points (
  user_id uuid not null references public.players on delete cascade,
  week date not null,
  league integer not null,
  points integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);
create index if not exists week_points_board on public.week_points (week, league, points desc);
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.players on delete cascade,
  badge text not null,
  created_at timestamptz not null default now(),
  unique (user_id, badge)
);
create table if not exists public.cheers (
  post_id bigint not null references public.posts on delete cascade,
  user_id uuid not null references public.players on delete cascade,
  primary key (post_id, user_id)
);
alter table public.players enable row level security;
alter table public.week_points enable row level security;
alter table public.posts enable row level security;
alter table public.cheers enable row level security;
revoke all on public.players, public.week_points, public.posts, public.cheers from anon, authenticated;

-- Weeks start on Monday, 00:00 UTC.
create or replace function public.lb_week() returns date language sql stable set search_path = '' as
$$ select date_trunc('week', now() at time zone 'utc')::date $$;
-- How many move up, and from which place people move down (null: nobody does).
create or replace function public.lb_up(n integer) returns integer language sql immutable set search_path = '' as
$$ select greatest(3, ceil(n * 0.2)::integer) $$;
create or replace function public.lb_down(n integer) returns integer language sql immutable set search_path = '' as
$$ select case when n >= 10 then n - floor(n * 0.2)::integer + 1 end $$;

-- Practice bots. They fill a league up to 15 places, so there is always somebody to beat, and leave as real players come in.
-- The app marks every one of them as a bot. They are worked out from the week and the league, not stored: each trains on
-- some days, at some hour, and stronger leagues have busier bots.
create or replace function public.lb_bots(w date, l integer, real_players integer, upto timestamp) returns table (name text, level integer, points integer)
language sql stable set search_path = '' as $$
  with bots as (
    select b.name, row_number() over (order by md5(w::text || l || b.name)) as i from unnest(array['Gambit Gus', 'Rookie Rita', 'Captain Castle', 'Zugzwang Zoe', 'Bishop Bea', 'Fork Frankie',
      'Endgame Ed', 'Skewer Sue', 'Tempo Tim', 'Pin Pete', 'Stalemate Steve', 'Blitz Betty', 'Passed Pawn Paul', 'Luft Lucy', 'Fianchetto Finn', 'Knightmare Nell', 'Queenside Quinn', 'Tactic Tara',
      'Hanging Hank', 'Outpost Otto', 'Promo Priya', 'Checkmate Chen', 'Sicilian Sal', 'Desperado Dee']) as b(name)),
  days as (
    select b.name, d, ('x' || substr(md5(w::text || l || b.name || d), 1, 6))::bit(24)::integer as h from bots b, generate_series(0, 6) d where b.i <= greatest(0, 15 - real_players))
  select d.name, 1 + ('x' || substr(md5(d.name || l), 1, 6))::bit(24)::integer % (4 * l),
    coalesce(sum(case when h % 10 >= 3 then (1 + (h / 10) % (3 + l)) * 10 end) filter (where w + d.d + make_interval(hours => 6 + (h / 1000) % 17) <= upto), 0)::integer
    from days d group by d.name $$;

-- Opens this week's row. The place in the last week someone played decides whether they move up or down a rank.
create or replace function public.lb_roll(uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare w date := public.lb_week(); last public.week_points; place integer; n integer; l integer;
begin
  select league into l from public.players where user_id = uid;
  if l is null or exists (select 1 from public.week_points where user_id = uid and week = w) then return; end if;
  select * into last from public.week_points where user_id = uid and week < w order by week desc limit 1;
  if found and last.points > 0 then
    select count(*) filter (where p.points > last.points) + 1, count(*) into place, n
      from public.week_points p join public.players q using (user_id)
      where p.week = last.week and p.league = last.league and p.points > 0 and not q.hidden;
    select place + count(*) filter (where b.points > last.points), n + count(*) into place, n
      from public.lb_bots(last.week, last.league, n, (last.week + 7)::timestamp) b where b.points > 0;
    if place <= public.lb_up(n) and last.points >= 50 then l := least(8, l + 1);
    elsif place >= public.lb_down(n) then l := greatest(2, l - 1); end if;
    update public.players set league = l where user_id = uid;
  end if;
  insert into public.week_points (user_id, week, league) values (uid, w, l) on conflict do nothing;
end $$;

-- Joins, or changes the public name.
create or replace function public.lb_join(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare nm text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  if nm !~ '^[A-Za-z0-9][A-Za-z0-9 _.-]{1,18}[A-Za-z0-9_]$' then raise exception 'Use 3 to 20 letters, numbers or spaces.'; end if;
  if nm ~* '(fuck|shit|bitch|cunt|nazi|hitler|porn|nigg|fagg|chess ?dart|admin|moderator)' then raise exception 'Please choose another name.'; end if;
  begin
    insert into public.players (user_id, name) values (auth.uid(), nm) on conflict (user_id) do update set name = excluded.name;
  exception when unique_violation then raise exception 'That name is taken.'; end;
  perform public.lb_roll(auth.uid());
end $$;

-- Saves the points of a week. Points only go up, and there is a ceiling per day, so a faked number cannot run away.
create or replace function public.lb_save(p_week date, p_points integer, p_level integer, p_streak integer) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); w date := public.lb_week(); top integer;
begin
  if uid is null or not exists (select 1 from public.players where user_id = uid) then return; end if;
  perform public.lb_roll(uid);
  update public.players set level = least(greatest(coalesce(p_level, 1), 1), 200), streak = least(greatest(coalesce(p_streak, 0), 0), 5000) where user_id = uid;
  -- West of London the week ends some hours later than here: late points still count for the week they belong to.
  if p_week = w or (p_week = w - 7 and (now() at time zone 'utc') < w + interval '12 hours') then
    top := 1500 * least(7, ((now() at time zone 'utc')::date - p_week) + 2);
    update public.week_points set points = greatest(points, least(p_points, top)), updated_at = now() where user_id = uid and week = p_week and p_points > points;
  end if;
end $$;

-- Everything the page shows. Works without an account too. Never returns ids or email addresses of people.
create or replace function public.lb_board(p_league integer default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); w date := public.lb_week(); mine public.players; l integer; n integer; rows jsonb; me jsonb; feed jsonb;
begin
  if uid is not null then perform public.lb_roll(uid); select * into mine from public.players where user_id = uid; end if;
  l := coalesce(least(8, greatest(2, p_league)), mine.league,
    (select p.league from public.week_points p where p.week = w and p.points > 0 group by p.league order by count(*) desc, p.league desc limit 1), 2);
  with people as (
    select q.user_id, q.name, q.level, q.streak, p.points
      from public.week_points p join public.players q using (user_id) where p.week = w and p.league = l and p.points > 0 and not q.hidden),
  everyone as (
    select people.*, false as bot from people
    union all select null, b.name, b.level, 0, b.points, true from public.lb_bots(w, l, (select count(*)::integer from people), now() at time zone 'utc') b where b.points > 0),
  r as (select e.*, rank() over (order by e.points desc) as place, count(*) over () as total from everyone e)
  select coalesce(max(total), 0),
    jsonb_agg(jsonb_build_object('place', place, 'name', name, 'level', level, 'streak', streak, 'points', points, 'me', coalesce(user_id = uid, false), 'bot', bot) order by place, name) filter (where place <= 50),
    (jsonb_agg(jsonb_build_object('place', place, 'points', points)) filter (where user_id = uid)) -> 0
    into n, rows, me from r;
  select jsonb_agg(x order by x.at desc) into feed from (
    select p.id, q.name, q.level, p.badge, p.created_at as at, p.user_id = uid as me,
      (select count(*) from public.cheers c where c.post_id = p.id) as cheers, exists (select 1 from public.cheers c where c.post_id = p.id and c.user_id = uid) as cheered
      from public.posts p join public.players q using (user_id) where not q.hidden order by p.created_at desc limit 40) x;
  return jsonb_build_object('week', w, 'ends', (w + 7)::timestamp at time zone 'utc', 'league', l, 'n', n, 'up', public.lb_up(n), 'down', public.lb_down(n),
    'rows', coalesce(rows, '[]'), 'place', me, 'feed', coalesce(feed, '[]'),
    'player', case when mine.user_id is not null then jsonb_build_object('name', mine.name, 'league', mine.league,
      'posted', coalesce((select jsonb_agg(badge) from public.posts where user_id = uid), '[]')) end);
end $$;

-- Shows one of your achievements to everyone, once. Only known ids: people cannot write their own text.
create or replace function public.lb_post(p_badge text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.players where user_id = auth.uid()) then raise exception 'Join the leaderboard first.'; end if;
  if p_badge not in ('first-line', 'five-lines', 'twenty-lines', 'strong-5', 'streak-3', 'streak-7', 'days-30', 'moves-500', 'repertoire', 'games', 'account') then raise exception 'Unknown achievement.'; end if;
  insert into public.posts (user_id, badge) values (auth.uid(), p_badge) on conflict do nothing;
end $$;
-- Cheers for a post, or takes the cheer back.
create or replace function public.lb_cheer(p_post bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.players where user_id = auth.uid()) then raise exception 'Join the leaderboard first.'; end if;
  delete from public.cheers where post_id = p_post and user_id = auth.uid();
  if not found then insert into public.cheers (post_id, user_id) select id, auth.uid() from public.posts where id = p_post and user_id <> auth.uid(); end if;
end $$;
-- Leaves: the name, points, posts and cheers are deleted.
create or replace function public.lb_leave() returns void
language sql security definer set search_path = '' as $$ delete from public.players where user_id = auth.uid() $$;

revoke all on function public.lb_week(), public.lb_up(integer), public.lb_down(integer), public.lb_bots(date, integer, integer, timestamp), public.lb_roll(uuid), public.lb_join(text), public.lb_save(date, integer, integer, integer),
  public.lb_board(integer), public.lb_post(text), public.lb_cheer(bigint), public.lb_leave() from public, anon, authenticated;
grant execute on function public.lb_board(integer) to anon, authenticated;
grant execute on function public.lb_join(text), public.lb_save(date, integer, integer, integer), public.lb_post(text), public.lb_cheer(bigint), public.lb_leave() to authenticated;
