import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Decimal from 'decimal.js';
import { useBudgets, useCollections, useMoney, useProducts } from '../lib/data';
import { format, isActive, itemSubtotal, sum } from '../lib/money';
import { CATEGORIES } from '../lib/types';
import { EmptyState } from '../components/ui';
import { BudgetBar, budgetState } from '../components/budget';
import { BudgetSheet } from './Collections';

export default function Insights() {
  const { data: products = [] } = useProducts(); const { data: cols = [] } = useCollections(); const { data: budgets = [] } = useBudgets();
  const money = useMoney(); const { cur, table, conv } = money;
  const [budgetOpen, setBudgetOpen] = useState(false);

  const d = useMemo(() => {
    const active = products.filter(isActive);
    const purchased = products.filter((p) => p.status === 'purchased');
    const value = (p: (typeof products)[number]) => { const s = itemSubtotal(p); return s && p.original_currency ? conv(s.toString(), p.original_currency) : null; };
    const total = sum(active, cur, table);
    const ship = sum(active, cur, table, 'shipping'); const tax = sum(active, cur, table, 'tax');
    const spent = sum(purchased, cur, table, 'purchase');
    let top: { p: (typeof products)[number]; v: Decimal } | null = null;
    for (const p of active) { const v = value(p); if (v && (!top || v.gt(top.v))) top = { p, v }; }
    const colVals = cols.map((c) => ({ c, t: sum(active.filter((p) => p.collection_id === c.id), cur, table) })).filter((x) => x.t.count > 0).sort((a, b) => b.t.confirmed.cmp(a.t.confirmed));
    const cats = CATEGORIES.map((k) => ({ k, n: active.filter((p) => (p.category || 'Other') === k).length, v: sum(active.filter((p) => (p.category || 'Other') === k), cur, table).confirmed })).filter((x) => x.n > 0).sort((a, b) => b.v.cmp(a.v) || b.n - a.n);
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, i) => { const dt = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return { key: `${dt.getFullYear()}-${dt.getMonth()}`, label: dt.toLocaleString(undefined, { month: 'short' }), n: 0, v: new Decimal(0) }; });
    for (const p of purchased) {
      if (!p.purchased_at) continue; const dt = new Date(p.purchased_at); const m = months.find((x) => x.key === `${dt.getFullYear()}-${dt.getMonth()}`);
      if (m) { m.n++; const pv = p.purchase_price && p.purchase_currency ? conv(p.purchase_price, p.purchase_currency) : null; if (pv) m.v = m.v.add(pv); }
    }
    const thisMonth = months[5].n;
    const planned = active.filter((p) => p.status === 'planned').length;
    return { active, purchased, total, ship, tax, spent, top, colVals, cats, months, thisMonth, planned };
  }, [products, cols, cur, table, conv]);

  const overall = budgetState(budgets.find((b) => !b.collection_id), products, cur, table);
  if (!products.length) return <div className="px-4"><EmptyState title="Insights grow with your list." body="Save a few products and we’ll show you where your wishlist is heading."><Link to="/add" className="btn-primary">Add a product</Link></EmptyState></div>;

  // Only statements backed by real data.
  const lines: string[] = [];
  if (d.cats[0] && d.cats.length > 1) lines.push(`Your biggest wishlist category is ${d.cats[0].k}.`);
  if (d.colVals[0] && d.colVals[0].t.confirmed.gt(0)) lines.push(`Your ${d.colVals[0].c.title} collection is worth ${format(d.colVals[0].t.confirmed, cur, { compact: true })}.`);
  if (d.thisMonth > 0) lines.push(`You’ve purchased ${d.thisMonth} item${d.thisMonth === 1 ? '' : 's'} this month.`);
  const maxCat = Math.max(...d.cats.map((c) => c.v.toNumber()), 1);
  const maxMonth = Math.max(...d.months.map((m) => m.n), 1);

  return (
    <div className="px-4 sm:px-6 lg:px-10 max-w-5xl mx-auto pt-4 lg:pt-10">
      <h1 className="font-serif font-normal tracking-normal text-[44px] leading-none">Insights</h1>
      <p className="text-sub mt-2">What your wishlist says, in {cur}.</p>

      <section className="mt-8 grid sm:grid-cols-[1.3fr_1fr] gap-4">
        <div className="card p-6">
          <div className="text-[12px] uppercase tracking-[0.1em] text-sub font-semibold">Active wishlist</div>
          <div className="num font-display font-extrabold text-[44px] leading-none mt-2">{format(d.total.confirmed, cur, { compact: true })}</div>
          {d.total.unconverted.length > 0 && <p className="text-[13px] text-sub mt-2">Not included (no exchange rate): {d.total.unconverted.map((u) => format(u.amount, u.currency)).join(', ')}</p>}
          <div className="flex gap-6 mt-5 text-[14px] num"><div><b>{d.active.length}</b> <span className="text-sub">products</span></div><div><b>{cols.length}</b> <span className="text-sub">collections</span></div></div>
          {table && <p className="text-[11px] text-sub mt-4">Rates: {table.provider} · updated {new Date(table.fetched_at).toLocaleString()}</p>}
          {money.ratesFailed && <p className="text-[12px] text-amber-700 dark:text-amber-300 mt-4">Exchange rates are unavailable right now. Only items already in {cur} are counted.</p>}
        </div>
        <div className="card p-6 flex flex-col">
          <div className="flex justify-between items-baseline"><div className="text-[12px] uppercase tracking-[0.1em] text-sub font-semibold">Overall budget</div><button className="text-[13px] font-semibold min-h-[36px]" onClick={() => setBudgetOpen(true)}>{overall.amount ? 'Edit' : 'Set'}</button></div>
          {overall.amount ? <div className="mt-4"><BudgetBar s={overall} cur={cur} /></div> : <p className="text-sub text-[14px] mt-3">Set a budget to see how your wishlist compares.</p>}
          <div className="mt-auto pt-5 grid grid-cols-2 gap-3 text-[13px]">
            <Mini label="Est. shipping" v={d.ship.count ? format(d.ship.confirmed, cur, { compact: true }) : '—'} />
            <Mini label="Est. taxes" v={d.tax.count ? format(d.tax.confirmed, cur, { compact: true }) : '—'} />
          </div>
          <p className="text-[11px] text-sub mt-3">Estimates — not what you’ve spent.</p>
        </div>
      </section>

      {lines.length > 0 && (
        <section className="mt-4 card p-6 bg-ink text-bg">
          {lines.map((l) => <p key={l} className="font-serif text-[24px] leading-snug tracking-normal">{l}</p>)}
        </section>
      )}

      <section className="mt-4 grid sm:grid-cols-2 gap-4">
        {d.top && (
          <Link to={`/product/${d.top.p.id}`} className="card p-6 hover:shadow-lift transition">
            <div className="text-[12px] uppercase tracking-[0.1em] text-sub font-semibold">Most expensive</div>
            <div className="font-bold text-[17px] mt-2 line-clamp-2">{d.top.p.title}</div>
            <div className="num text-[22px] font-display font-bold mt-1">{format(d.top.v, cur, { compact: true })}</div>
          </Link>
        )}
        {d.colVals[0] && (
          <Link to={`/collections/${d.colVals[0].c.id}`} className="card p-6 hover:shadow-lift transition">
            <div className="text-[12px] uppercase tracking-[0.1em] text-sub font-semibold">Most valuable collection</div>
            <div className="font-bold text-[17px] mt-2">{d.colVals[0].c.title}</div>
            <div className="num text-[22px] font-display font-bold mt-1">{format(d.colVals[0].t.confirmed, cur, { compact: true })}</div>
          </Link>
        )}
      </section>

      <section className="mt-4 grid lg:grid-cols-2 gap-4">
        <div className="card p-6">
          <h2 className="text-[16px] font-bold mb-5">By category</h2>
          <div className="space-y-4">
            {d.cats.map((c, i) => (
              <div key={c.k}>
                <div className="flex justify-between text-[14px] num"><span className="font-medium">{c.k} <span className="text-sub font-normal">· {c.n}</span></span><span>{format(c.v, cur, { compact: true })}</span></div>
                <div className="h-2.5 rounded-full bg-muted mt-1.5 overflow-hidden"><div className={`h-full rounded-full ${i === 0 ? 'bg-lime' : 'bg-ink/80'}`} style={{ width: `${Math.max(3, (c.v.toNumber() / maxCat) * 100)}%` }} /></div>
              </div>
            ))}
          </div>
        </div>
        <div className="card p-6">
          <div className="flex justify-between items-baseline mb-5"><h2 className="text-[16px] font-bold">Purchases, last 6 months</h2><span className="text-[13px] text-sub num">{d.spent.count ? `${format(d.spent.confirmed, cur, { compact: true })} spent` : ''}</span></div>
          <div className="flex items-end gap-3 h-36">
            {d.months.map((m, i) => (
              <div key={m.key} className="flex-1 flex flex-col items-center gap-2 h-full justify-end" title={`${m.n} purchased`}>
                <span className="text-[12px] num text-sub">{m.n || ''}</span>
                <div className={`w-full rounded-t-lg ${i === 5 ? 'bg-lime' : 'bg-ink/80'}`} style={{ height: `${m.n ? Math.max(6, (m.n / maxMonth) * 100) : 2}%`, opacity: m.n ? 1 : 0.15 }} />
                <span className="text-[12px] text-sub">{m.label}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-6 mt-6 text-[14px] num border-t border-line pt-4">
            <div><b>{d.active.length - d.planned}</b> <span className="text-sub">want</span></div>
            <div><b>{d.planned}</b> <span className="text-sub">planned</span></div>
            <div><b>{d.purchased.length}</b> <span className="text-sub">purchased</span></div>
          </div>
        </div>
      </section>
      <div className="h-8" />
      <BudgetSheet open={budgetOpen} onClose={() => setBudgetOpen(false)} collectionId={null} current={budgets.find((b) => !b.collection_id)?.amount} />
    </div>
  );
}
const Mini = ({ label, v }: { label: string; v: string }) => <div className="bg-muted rounded-2xl p-3"><div className="text-sub">{label}</div><div className="num font-semibold text-[15px] mt-0.5">{v}</div></div>;
