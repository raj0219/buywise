import Decimal from 'decimal.js';
import type { Currency, ExchangeRateTable, Product } from './types';

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_EVEN });

export const MINOR_UNITS: Record<Currency, number> = {
  INR: 2, USD: 2, EUR: 2, GBP: 2, AED: 2, CAD: 2, AUD: 2, SGD: 2, JPY: 0, CHF: 2,
};

export const SYMBOL: Record<Currency, string> = {
  INR: '₹', USD: '$', EUR: '€', GBP: '£', AED: 'AED ', CAD: 'CA$', AUD: 'A$', SGD: 'S$', JPY: '¥', CHF: 'CHF ',
};

export function round(v: Decimal, c: Currency): Decimal {
  return v.toDecimalPlaces(MINOR_UNITS[c], Decimal.ROUND_HALF_UP);
}

export function format(v: Decimal | string | null | undefined, c: Currency, opts: { compact?: boolean } = {}): string {
  if (v === null || v === undefined || v === '') return '—';
  const d = round(new Decimal(v), c);
  const locale = c === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: c,
    maximumFractionDigits: opts.compact ? 0 : MINOR_UNITS[c],
    minimumFractionDigits: opts.compact ? 0 : d.isInteger() ? 0 : MINOR_UNITS[c],
  }).format(d.toNumber());
}

/** Convert amount from one currency to `to`. Returns null if the rate is unknown — never guesses. */
export function convert(amount: Decimal | string | number, from: Currency, to: Currency, table: ExchangeRateTable | null): Decimal | null {
  const a = new Decimal(amount);
  if (from === to) return a;
  if (!table) return null;
  const rate = (c: Currency): Decimal | null => {
    if (c === table.base) return new Decimal(1);
    const r = table.rates[c];
    return r ? new Decimal(r) : null;
  };
  const rf = rate(from), rt = rate(to);
  if (!rf || !rt || rf.isZero()) return null;
  // table: 1 base = r units of currency
  return a.div(rf).mul(rt);
}

export function rateBetween(from: Currency, to: Currency, table: ExchangeRateTable | null): Decimal | null {
  return convert(1, from, to, table);
}

export interface Totals {
  confirmed: Decimal;          // everything we could convert
  unconverted: { currency: Currency; amount: Decimal }[]; // excluded from confirmed total
  count: number;
}

/** Item subtotal = price × quantity (in product currency). */
export function itemSubtotal(p: Product): Decimal | null {
  if (!p.original_price || !p.original_currency) return null;
  return new Decimal(p.original_price).mul(p.quantity || 1);
}

export function isActive(p: Product) {
  return p.status === 'want_to_buy' || p.status === 'planned';
}

type Field = 'price' | 'shipping' | 'tax' | 'purchase';
function pick(p: Product, f: Field): { amt: Decimal; cur: Currency } | null {
  switch (f) {
    case 'price': { const s = itemSubtotal(p); return s && p.original_currency ? { amt: s, cur: p.original_currency } : null; }
    case 'shipping': return p.shipping_cost && (p.shipping_currency || p.original_currency) ? { amt: new Decimal(p.shipping_cost), cur: (p.shipping_currency || p.original_currency)! } : null;
    case 'tax': return p.estimated_tax && (p.tax_currency || p.original_currency) ? { amt: new Decimal(p.estimated_tax), cur: (p.tax_currency || p.original_currency)! } : null;
    case 'purchase': {
      if (p.purchase_price && p.purchase_currency) return { amt: new Decimal(p.purchase_price), cur: p.purchase_currency };
      return null;
    }
  }
}

export function sum(products: Product[], to: Currency, table: ExchangeRateTable | null, field: Field = 'price'): Totals {
  let confirmed = new Decimal(0);
  const un = new Map<Currency, Decimal>();
  let count = 0;
  for (const p of products) {
    const v = pick(p, field);
    if (!v) continue;
    count++;
    const c = convert(v.amt, v.cur, to, table);
    if (c) confirmed = confirmed.add(c);
    else un.set(v.cur, (un.get(v.cur) || new Decimal(0)).add(v.amt));
  }
  return { confirmed: round(confirmed, to), unconverted: [...un].map(([currency, amount]) => ({ currency, amount })), count };
}

/** Parse a user-entered price string into a canonical decimal string, or null. */
export function parseAmount(input: string): string | null {
  const cleaned = input.replace(/[^\d.,-]/g, '').trim();
  if (!cleaned) return null;
  let s = cleaned;
  // "1.234,56" → european; "1,234.56" → us; "12,99" → decimal comma
  const lastComma = s.lastIndexOf(','), lastDot = s.lastIndexOf('.');
  if (lastComma > lastDot) {
    const decimals = s.length - lastComma - 1;
    s = decimals === 3 && lastDot === -1 ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
  } else s = s.replace(/,/g, '');
  try {
    const d = new Decimal(s);
    if (d.isNeg() || !d.isFinite()) return null;
    return d.toString();
  } catch { return null; }
}
