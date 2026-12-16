import type { Currency, ExchangeRateTable } from '../types';
import { CURRENCIES } from '../types';

/**
 * Browser-side rate fetch used ONLY by preview mode. Production uses the
 * `exchange-rates` edge function (server-side, cached in Postgres).
 */
export async function fetchPublicRates(base: Currency): Promise<ExchangeRateTable | null> {
  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${base}`);
    if (!res.ok) return null;
    const j = await res.json();
    if (j.result !== 'success' || !j.rates) return null;
    const rates: Partial<Record<Currency, string>> = {};
    for (const c of CURRENCIES) if (j.rates[c] != null) rates[c] = String(j.rates[c]);
    return { base, rates, provider: 'ExchangeRate-API (open.er-api.com)', fetched_at: new Date((j.time_last_update_unix || Date.now() / 1000) * 1000).toISOString() };
  } catch { return null; }
}
