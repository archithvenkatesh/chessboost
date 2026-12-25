/**
 * Public settings for hosted services. These values are safe to commit: the Supabase "anon" key is public by
 * design and every table is protected by row-level security (docs/ACCOUNTS.md).
 * Leave url empty to run without accounts: progress then stays in this browser only.
 */
export const SUPABASE = {
  url: 'https://ixkxglundjliafizpqte.supabase.co',
  anonKey: 'sb_publishable_vwFNC3W1z7XmvTu_Y12iiA_nAOcRzvG', // the publishable key, never a secret key
};

/** Where Supabase sends people back after they confirm their email or reset their password. */
export const SITE_URL = 'https://archithvenkatesh.github.io/chessboost/';

/**
 * Payments (docs/ACCOUNTS.md, Billing). While off, Pro is free for everyone and nothing is charged.
 * Switch on only after the Stripe steps are done: Pro then comes from the server and the Pro lessons leave the public files.
 */
export const BILLING = { on: false };

/** Public address for questions. Empty: people are sent to the GitHub issues page. */
export const CONTACT = '';
