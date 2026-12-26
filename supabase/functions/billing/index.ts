/**
 * POST { action: 'checkout', plan: 'year' | 'month' } or { action: 'portal' }, with the user's login token.
 * Answers { url }: a Stripe page where the person pays, or manages and cancels the plan.
 * Secrets (Edge Functions > Secrets): STRIPE_SECRET_KEY, PRICE_YEAR, PRICE_MONTH, SITE_URL.
 */
const env = (k: string) => Deno.env.get(k) || '';
const service = () => env('SUPABASE_SERVICE_ROLE_KEY');
const site = env('SITE_URL').replace(/\/?$/, '/');
const cors = { 'access-control-allow-origin': site ? new URL(site).origin : '*', 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

async function stripe(path: string, form: Record<string, string>) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, { method: 'POST', headers: { authorization: `Bearer ${env('STRIPE_SECRET_KEY')}` }, body: new URLSearchParams(form) });
  const j = await r.json();
  if (!r.ok) { console.error('stripe', path, j.error?.message); throw new Error('The payment page could not be opened. Try again in a minute.'); }
  return j;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const who = await fetch(`${env('SUPABASE_URL')}/auth/v1/user`, { headers: { apikey: service(), authorization: req.headers.get('authorization') || '' } });
    if (!who.ok) return reply({ message: 'Log in first.' }, 401);
    const user = await who.json();
    const { action, plan } = await req.json();
    const got = await fetch(`${env('SUPABASE_URL')}/rest/v1/entitlements?user_id=eq.${user.id}`, { headers: { apikey: service(), authorization: `Bearer ${service()}` } });
    if (!got.ok) throw new Error('Your plan could not be checked. Try again in a minute.');
    const row = (await got.json())[0];
    if (action === 'portal' || row?.pro) {
      if (!row?.stripe_customer) return reply({ message: 'There is no paid plan on this account.' }, 400);
      return reply({ url: (await stripe('billing_portal/sessions', { customer: row.stripe_customer, return_url: `${site}#pro` })).url });
    }
    if (action !== 'checkout') return reply({ message: 'Unknown request.' }, 400);
    const form: Record<string, string> = {
      mode: 'subscription', 'line_items[0][price]': plan === 'month' ? env('PRICE_MONTH') : env('PRICE_YEAR'), 'line_items[0][quantity]': '1',
      client_reference_id: user.id, 'subscription_data[metadata][user_id]': user.id, 'subscription_data[metadata][plan]': plan === 'month' ? 'month' : 'year',
      success_url: `${site}#pro-thanks`, cancel_url: `${site}#pro`,
    };
    if (row?.stripe_customer) form.customer = row.stripe_customer; // the free trial is for the first time only
    else { form.customer_email = user.email; form['subscription_data[trial_period_days]'] = '3'; }
    return reply({ url: (await stripe('checkout/sessions', form)).url });
  } catch (e) { return reply({ message: (e as Error).message }, 500); }
});
