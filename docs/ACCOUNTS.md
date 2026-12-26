# Accounts and sync

ChessDart uses [Supabase](https://supabase.com) for sign-in and for saving progress, connected since v1.2 and called with plain `fetch`
from `src/core/cloud.js` (no SDK, no build step). Without a project configured, the app runs locally and the
sign-up sheet says that accounts are a preview.

## Set up (about ten minutes, once)

1. Create a free project at supabase.com. Pick a region near most users and save the database password in a
   password manager (the app never needs it).
2. **SQL Editor > New query**, paste all of `supabase/setup.sql` and run it. Run it again whenever that file changes.
3. **Authentication > URL Configuration**: set *Site URL* to `https://chessdart.com/` and add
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

The SQL is in [`supabase/setup.sql`](../supabase/setup.sql). It is safe to run again after an update.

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

## Delete account

Preferences > Account > *Delete account* calls `delete_my_account()` from `setup.sql`. It removes the login, and the
progress and Pro rows go with it. Someone with a running Pro plan has to cancel first.

## Visitor numbers

`src/core/track.js` adds one to a daily total: `visit`, `new_visitor`, `line_finished`, `sign_up`, `paywall`,
`pro_click`. No ids, accounts or addresses are sent or stored. Read them in Supabase under **Table Editor > daily_totals**.

## Leaderboard

`setup.sql` also creates `players`, `week_points`, `posts` and `cheers`. The app reaches them only through the `lb_` functions.
Until the file has been run again, the page says that the first week starts soon. To hide a rude name, open
**Table Editor > players** and set `hidden` to true. Points come from the browser, so the database caps them per day;
someone determined can still cheat within that ceiling. A fully safe score would need every move checked on a server.

## Billing

The code is finished but switched off, and it has only been tested with a simulated Stripe. While `BILLING.on` is false in
`src/config.js`, Pro is free for everyone. To switch it on:

1. Run `supabase/setup.sql`.
2. In Stripe (start in test mode) create one product "ChessDart Pro" with a yearly and a monthly price, and switch on
   the customer portal under **Settings > Billing > Customer portal**.
3. In Supabase under **Edge Functions**, create `billing` and `stripe-webhook` from the files in `supabase/functions/`.
   Switch *Verify JWT* **off** for `stripe-webhook` only: Stripe signs its requests instead.
4. Under **Edge Functions > Secrets** add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `PRICE_YEAR`, `PRICE_MONTH` and
   `SITE_URL`. In Stripe, add a webhook to `https://ixkxglundjliafizpqte.supabase.co/functions/v1/stripe-webhook` for
   `customer.subscription.created`, `.updated` and `.deleted`; it shows the webhook secret.
5. In GitHub under **Settings > Secrets and variables > Actions** add `SUPABASE_SERVICE_KEY` (the Supabase secret key).
   The deploy then takes the Pro lessons out of the public site and stores them in `pro_content`
   (`scripts/split-pro.mjs`), where only people with Pro can read them.
6. Make the repository private, or the lessons can still be read there. GitHub Pages needs a paid plan for private
   repositories and is not meant for running a business, so move the hosting first.
7. Set `BILLING.on` to true, push, and buy Pro with Stripe's test card before using live keys.

Secret keys belong only in Supabase and GitHub settings, never in this repository.

## Moving to an own domain

Change the address in `SITE_URL` (`src/config.js`), the tags in `index.html`, and `robots.txt` (the opening pages and the sitemap follow `SITE_URL`). Add the new address in Google Search
Console and submit its sitemap. In Supabase update **Authentication > URL Configuration** and the `SITE_URL` secret. In
Google Cloud add the domain to the consent screen's authorised domains. Keep the old address redirecting for a while:
progress of people without an account is stored per address and does not move by itself.

## Server-side new-game alerts (next step)

Today the app checks Chess.com for new games when it opens. To alert people who have not opened it, add a
scheduled Edge Function that reads each user's Chess.com username from `progress.data.profile.chesscom` and sends
an email or a web push notification.
