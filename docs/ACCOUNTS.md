# Accounts and sync

ChessBoost uses [Supabase](https://supabase.com) for sign-in and for saving progress, connected since v1.2 and called with plain `fetch`
from `src/core/cloud.js` (no SDK, no build step). Without a project configured, the app runs locally and the
sign-up sheet says that accounts are a preview.

## Set up (about ten minutes, once)

1. Create a free project at supabase.com. Pick a region near most users and save the database password in a
   password manager (the app never needs it).
2. **SQL Editor > New query**, paste the SQL below and run it.
3. **Authentication > URL Configuration**: set *Site URL* to `https://archithvenkatesh.github.io/chessboost/` and add
   `http://localhost:5173/` under *Redirect URLs* for local work.
4. **Authentication > Providers > Email**: leave it on. Supabase's built-in mail only reaches the project's own team
   and only a few times an hour, so switch "Confirm email" **off** until an own mail service is set under
   **Authentication > Emails > SMTP Settings**. After that, switch it on again. "Forgot password" needs it too.
5. Optional, Google: in Google Cloud create an OAuth client (*Web application*) with the redirect URI
   `https://ixkxglundjliafizpqte.supabase.co/auth/v1/callback`, then paste its client ID and secret under
   **Authentication > Providers > Google** and switch it on. The app asks Supabase which providers are on, so the
   button appears by itself. The client secret belongs only in Supabase, never in this repo.
6. **Project Settings > API**: copy the *Project URL* and the *publishable* (or *anon public*) key into `src/config.js`, commit, push.

The anon key is public by design. Security comes from row-level security: every row belongs to one user and
only that user can read or write it.

```sql
-- One row of saved progress per user.
create table public.progress (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.progress enable row level security;
create policy "read own progress"   on public.progress for select using (auth.uid() = user_id);
create policy "insert own progress" on public.progress for insert with check (auth.uid() = user_id);
create policy "update own progress" on public.progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own progress" on public.progress for delete using (auth.uid() = user_id);

-- Pro status, written only by the server (Stripe webhook, see Billing below). Users can read their own row.
create table public.entitlements (
  user_id uuid primary key references auth.users on delete cascade,
  pro boolean not null default false,
  plan text,
  renews_at timestamptz,
  stripe_customer text
);
alter table public.entitlements enable row level security;
create policy "read own entitlement" on public.entitlements for select using (auth.uid() = user_id);
```

## How sync works

- **Sign-up and log-in**: `POST /auth/v1/signup` and `/auth/v1/token?grant_type=password`. The password goes to
  Supabase over HTTPS and is never stored by the app. The session (access and refresh token) is kept in
  `localStorage` under `chessboost:auth` and refreshed before it expires.
- **On sign-in and on every start**: download the user's row, merge it with this browser's state
  (`merge()` in `cloud.js`, tested in `tests/data.test.mjs`), save the result locally and upload it.
- **After each change**: upload again three seconds later.
- **Merge rules**: each review card keeps the most recently reviewed copy; activity keeps the larger count per day;
  starred openings, achievements and database courses are joined; settings come from the newer copy.
  `pro` is never taken from synced data.
- **Email links** (confirmation, password reset) come back as `#access_token=...`; `captureRedirect()` stores the
  session and switches the address to `#home`.

## Billing (next step)

Stripe Checkout for Pro, with a Supabase Edge Function as the webhook that writes `public.entitlements`.
The app then reads `entitlements.pro` after sign-in instead of the local "Start free trial" switch. Needs a
Stripe account in test mode first; see `docs/ROADMAP.md`.

## Server-side new-game alerts (next step)

Today the app checks Chess.com for new games when it opens. To alert people who have not opened it, add a
scheduled Edge Function that reads each user's Chess.com username from `progress.data.profile.chesscom` and sends
an email or a web push notification.
