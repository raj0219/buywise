import type Decimal from 'decimal.js';
import type { Currency, Product } from '../lib/types';
import { itemSubtotal } from '../lib/money';

export type SortKey = 'recent' | 'price_desc' | 'price_asc' | 'alpha' | 'manual';
export function sortProducts(list: Product[], key: SortKey, conv: (a: string, c: Currency) => Decimal | null): Product[] {
  const val = (p: Product) => { const s = itemSubtotal(p); return s && p.original_currency ? conv(s.toString(), p.original_currency)?.toNumber() ?? null : null; };
  const arr = [...list];
  switch (key) {
    case 'recent': return arr.sort((a, b) => b.created_at.localeCompare(a.created_at));
    case 'alpha': return arr.sort((a, b) => a.title.localeCompare(b.title));
    case 'manual': return arr.sort((a, b) => b.sort_order - a.sort_order);
    default: {
      const dir = key === 'price_desc' ? -1 : 1;
      // unpriced / unconvertible items always go last
      return arr.sort((a, b) => { const x = val(a), y = val(b); if (x === null) return 1; if (y === null) return -1; return (x - y) * dir; });
    }
  }
}
export function SortSelect({ value, onChange, manual }: { value: SortKey; onChange: (k: SortKey) => void; manual?: boolean }) {
  return (
    <select aria-label="Sort" value={value} onChange={(e) => onChange(e.target.value as SortKey)} className="min-h-[40px] rounded-full bg-muted px-3 text-[14px] font-medium outline-none shrink-0">
      {manual && <option value="manual">Custom order</option>}
      <option value="recent">Recently added</option>
      <option value="price_desc">Price: high to low</option>
      <option value="price_asc">Price: low to high</option>
      <option value="alpha">A–Z</option>
    </select>
  );
}
