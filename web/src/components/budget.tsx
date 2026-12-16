import Decimal from 'decimal.js';
import clsx from 'clsx';
import type { Budget, Product } from '../lib/types';
import { format, isActive, sum, convert, type Totals } from '../lib/money';
import type { ExchangeRateTable, Currency } from '../lib/types';

export interface BudgetState { amount: Decimal | null; used: Totals; pct: number | null; level: 'ok' | 'near' | 'at' | 'over' | 'none'; remaining: Decimal | null }

export function budgetState(b: Budget | undefined, products: Product[], cur: Currency, table: ExchangeRateTable | null): BudgetState {
  const used = sum(products.filter(isActive), cur, table);
  if (!b) return { amount: null, used, pct: null, level: 'none', remaining: null };
  const amount = convert(b.amount, b.currency, cur, table);
  if (!amount || amount.isZero()) return { amount, used, pct: null, level: 'none', remaining: null };
  const pct = used.confirmed.div(amount).mul(100).toNumber();
  const level = pct > 100 ? 'over' : pct >= 99.5 ? 'at' : pct >= 80 ? 'near' : 'ok';
  return { amount, used, pct, level, remaining: amount.sub(used.confirmed) };
}

export function BudgetBar({ s, cur, compact }: { s: BudgetState; cur: Currency; compact?: boolean }) {
  if (!s.amount || s.pct === null) return null;
  const msg = { over: 'Over budget', at: 'Budget reached', near: 'Approaching budget', ok: '', none: '' }[s.level];
  return (
    <div>
      <div className="flex justify-between items-baseline text-[13px] num">
        <span className="text-sub">{format(s.used.confirmed, cur, { compact: true })} of {format(s.amount, cur, { compact: true })}</span>
        <span className={clsx('font-semibold', s.level === 'over' && 'text-red-600 dark:text-red-400')}>{Math.round(s.pct)}%</span>
      </div>
      <div className="h-2 rounded-full bg-muted mt-2 overflow-hidden">
        <div className={clsx('h-full rounded-full transition-all duration-700', s.level === 'over' ? 'bg-red-500' : s.level === 'ok' ? 'bg-ink' : 'bg-lime')} style={{ width: `${Math.min(100, s.pct)}%` }} />
      </div>
      {!compact && (
        <div className="flex justify-between text-[12px] mt-2 text-sub num">
          <span>{msg && <b className={clsx(s.level === 'over' ? 'text-red-600 dark:text-red-400' : 'text-ink')}>{msg} · </b>}{s.remaining && (s.remaining.isNeg() ? `${format(s.remaining.abs(), cur, { compact: true })} over` : `${format(s.remaining, cur, { compact: true })} left`)}</span>
          {s.used.unconverted.length > 0 && <span>Some items not converted</span>}
        </div>
      )}
    </div>
  );
}
