/**
 * Stripe calls this after every change to a subscription; it writes public.entitlements.
 * Deploy with "Verify JWT" OFF (Stripe has no login token; the signature below is the check).
 * Stripe events: customer.subscription.created, .updated, .deleted.
 * Secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET.
 */
const env = (k: string) => Deno.env.get(k) || '';

async function signed(body: string, header: string) {
  const parts = header.split(',').map(p => p.split('=')), t = parts.find(p => p[0] === 't')?.[1] || '';
  if (!env('STRIPE_WEBHOOK_SECRET') || Math.abs(Date.now() / 1000 - +t) > 300) return false;
  const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode(env('STRIPE_WEBHOOK_SECRET')), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  for (const [k, v] of parts) {
    if (k !== 'v1' || !/^[0-9a-f]{64}$/.test(v)) continue;
    const sig = Uint8Array.from(v.match(/../g)!, x => parseInt(x, 16));
    if (await crypto.subtle.verify('HMAC', key, sig, enc.encode(`${t}.${body}`))) return true;
  }
  return false;
}

Deno.serve(async req => {
  const body = await req.text();
  if (!await signed(body, req.headers.get('stripe-signature') || '')) return new Response('bad signature', { status: 400 });
  const event = JSON.parse(body);
  if (!event.type.startsWith('customer.subscription.')) return new Response('ignored');
  // Events can arrive late or out of order, so ask Stripe for the subscription as it is now.
  const r = await fetch(`https://api.stripe.com/v1/subscriptions/${event.data.object.id}`, { headers: { authorization: `Bearer ${env('STRIPE_SECRET_KEY')}` } });
  if (!r.ok) return new Response('stripe not reachable', { status: 500 }); // Stripe tries again later
  const sub = await r.json(), user = sub.metadata?.user_id;
  if (!user) return new Response('no user on this subscription');
  const end = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  const row = {
    user_id: user, pro: ['active', 'trialing', 'past_due'].includes(sub.status), plan: sub.metadata.plan || null, status: sub.status,
    cancels: !!(sub.cancel_at_period_end || sub.cancel_at), renews_at: end ? new Date(end * 1000).toISOString() : null, stripe_customer: sub.customer,
  };
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const w = await fetch(`${env('SUPABASE_URL')}/rest/v1/entitlements`, { method: 'POST', headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(row) });
  if (w.status === 409) return new Response('account was deleted'); // nothing left to update
  return w.ok ? new Response('ok') : new Response('not saved', { status: 500 });
});
