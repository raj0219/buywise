// POST { base } → { base, rates, provider, fetched_at }. Rates cached in Postgres for 6h.
// Never serves rates older than 24h: returns 503 instead so the app shows "conversion unavailable".
import { admin, cors, fail, json, userFromJwt } from '../_shared/http.ts';

const CUR = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'CAD', 'AUD', 'SGD', 'JPY', 'CHF'];
const PROVIDER = 'ExchangeRate-API (open.er-api.com)';
const FRESH = 6 * 3600e3, MAX_AGE = 24 * 3600e3;

async function refresh() {
  const res = await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('rate provider error');
  const j = await res.json();
  if (j.result !== 'success') throw new Error('rate provider error');
  const at = new Date((j.time_last_update_unix ?? Date.now() / 1000) * 1000).toISOString();
  const rows = CUR.filter((c) => j.rates[c]).map((c) => ({ base_currency: 'USD', target_currency: c, rate: String(j.rates[c]), provider: PROVIDER, updated_at: at }));
  await admin().from('exchange_rates').upsert(rows, { onConflict: 'base_currency,target_currency' });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
  if (!(await userFromJwt(req))) return fail(req, 401, 'Please sign in again.');
  let base = 'INR'; try { base = String((await req.json()).base || 'INR').toUpperCase(); } catch { /* default */ }
  if (!CUR.includes(base)) return fail(req, 400, 'Unsupported currency');
  const db = admin();
  let { data: rows } = await db.from('exchange_rates').select('*').eq('base_currency', 'USD');
  const oldest = rows?.length ? Math.min(...rows.map((r) => new Date(r.updated_at).getTime())) : 0;
  if (!rows?.length || rows.length < CUR.length || Date.now() - oldest > FRESH) {
    try { await refresh(); ({ data: rows } = await db.from('exchange_rates').select('*').eq('base_currency', 'USD')); } catch { /* fall back to cache if still within MAX_AGE */ }
  }
  if (!rows?.length) return fail(req, 503, 'Exchange rates unavailable');
  const at = Math.min(...rows.map((r) => new Date(r.updated_at).getTime()));
  if (Date.now() - at > MAX_AGE) return fail(req, 503, 'Exchange rates are out of date');
  const usd = new Map(rows.map((r) => [r.target_currency, Number(r.rate)]));
  const b = usd.get(base); if (!b) return fail(req, 503, 'Exchange rates unavailable');
  // Cross rates via USD. Client does decimal-safe math on these strings.
  const rates: Record<string, string> = {};
  for (const c of CUR) { const v = usd.get(c); if (v) rates[c] = (v / b).toPrecision(12); }
  return json(req, { base, rates, provider: PROVIDER, fetched_at: new Date(at).toISOString() });
});
