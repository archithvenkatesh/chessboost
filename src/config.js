/**
 * Public settings for hosted services. These values are safe to commit: the Supabase "anon" key is public by
 * design and every table is protected by row-level security (docs/ACCOUNTS.md).
 * Leave url empty to run without accounts: progress then stays in this browser only.
 */
export const SUPABASE = {
  url: '',      // e.g. 'https://abcdefghijkl.supabase.co'
  anonKey: '',  // Project Settings > API > Project API keys > anon public
  google: false, // true once Authentication > Providers > Google is switched on
};

/** Where Supabase sends people back after they confirm their email or reset their password. */
export const SITE_URL = 'https://archithvenkatesh.github.io/chessboost/';
