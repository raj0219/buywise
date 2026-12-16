import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search as SearchIcon, X, Clock } from 'lucide-react';
import clsx from 'clsx';
import { useCollections, useMoney, useProducts } from '../lib/data';
import { CATEGORIES } from '../lib/types';
import { itemSubtotal } from '../lib/money';
import { Masonry } from '../components/product';
import { EmptyState } from '../components/ui';

const RK = 'bw_recent_searches';
const readRecent = (): string[] => { try { return JSON.parse(localStorage.getItem(RK) || '[]'); } catch { return []; } };

export default function Search() {
  const nav = useNavigate();
  const { data: products = [] } = useProducts(); const { data: cols = [] } = useCollections(); const { conv, cur } = useMoney();
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [col, setCol] = useState(''); const [max, setMax] = useState('');
  const [status, setStatus] = useState<'active' | 'all' | 'purchased'>('active');
  const [recent, setRecent] = useState<string[]>(readRecent);
  const [dq, setDq] = useState('');
  useEffect(() => { const t = setTimeout(() => setDq(q.trim().toLowerCase()), 120); return () => clearTimeout(t); }, [q]);

  const colName = useMemo(() => new Map(cols.map((c) => [c.id, c.title.toLowerCase()])), [cols]);
  const results = useMemo(() => {
    if (!dq && !cat && !col && !max) return [];
    const maxN = max ? Number(max) : null;
    return products.filter((p) => {
      if (status === 'active' && !(p.status === 'want_to_buy' || p.status === 'planned')) return false;
      if (status === 'purchased' && p.status !== 'purchased') return false;
      if (cat && (p.category || 'Other') !== cat) return false;
      if (col && p.collection_id !== col) return false;
      if (maxN !== null) { const s = itemSubtotal(p); const v = s && p.original_currency ? conv(s.toString(), p.original_currency) : null; if (!v || v.toNumber() > maxN) return false; }
      if (!dq) return true;
      const hay = [p.title, p.store_name, p.category, p.notes, p.collection_id ? colName.get(p.collection_id) : ''].join(' ').toLowerCase();
      return dq.split(/\s+/).every((w) => hay.includes(w));
    });
  }, [products, dq, cat, col, max, status, conv, colName]);

  const suggestions = useMemo(() => {
    if (!dq) return [];
    const s = new Set<string>();
    products.forEach((p) => { [p.store_name, p.title].forEach((x) => { if (x && x.toLowerCase().includes(dq)) s.add(x); }); });
    cols.forEach((c) => c.title.toLowerCase().includes(dq) && s.add(c.title));
    return [...s].slice(0, 5);
  }, [dq, products, cols]);

  const commit = (term: string) => {
    if (!term.trim()) return;
    const next = [term.trim(), ...recent.filter((r) => r !== term.trim())].slice(0, 8);
    setRecent(next); try { localStorage.setItem(RK, JSON.stringify(next)); } catch { /* ignore */ }
  };
  const matchingCols = dq ? cols.filter((c) => c.title.toLowerCase().includes(dq)) : [];

  return (
    <div className="px-4 sm:px-6 lg:px-10 max-w-[1600px] mx-auto pt-4 lg:pt-10">
      <form onSubmit={(e) => { e.preventDefault(); commit(q); (document.activeElement as HTMLElement)?.blur(); }} className="card flex items-center gap-2 px-4">
        <SearchIcon size={20} className="text-sub" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products, stores, notes…" className="flex-1 bg-transparent outline-none min-h-[54px]" aria-label="Search" />
        {q && <button type="button" className="icon-btn" onClick={() => setQ('')} aria-label="Clear"><X size={18} /></button>}
      </form>
      {suggestions.length > 0 && q && (
        <div className="flex gap-2 mt-3 overflow-x-auto scrollbar-none">{suggestions.map((s) => <button key={s} onClick={() => { setQ(s); commit(s); }} className="chip border-line text-[13px]">{s}</button>)}</div>
      )}
      <div className="flex gap-2 mt-4 overflow-x-auto scrollbar-none pb-1">
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="min-h-[40px] rounded-full bg-muted px-3 text-[14px] font-medium outline-none"><option value="active">Wishlist</option><option value="purchased">Purchased</option><option value="all">All</option></select>
        <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)} className={clsx('min-h-[40px] rounded-full px-3 text-[14px] font-medium outline-none', cat ? 'bg-ink text-bg' : 'bg-muted')}><option value="">Any category</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <select aria-label="Collection" value={col} onChange={(e) => setCol(e.target.value)} className={clsx('min-h-[40px] rounded-full px-3 text-[14px] font-medium outline-none max-w-[180px]', col ? 'bg-ink text-bg' : 'bg-muted')}><option value="">Any collection</option>{cols.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
        <select aria-label="Max price" value={max} onChange={(e) => setMax(e.target.value)} className={clsx('min-h-[40px] rounded-full px-3 text-[14px] font-medium outline-none', max ? 'bg-ink text-bg' : 'bg-muted')}>
          <option value="">Any price</option>{(cur === 'JPY' ? [5000, 20000, 50000, 100000] : cur === 'INR' ? [1000, 5000, 10000, 50000] : [50, 200, 500, 1000]).map((m) => <option key={m} value={m}>Under {m.toLocaleString()} {cur}</option>)}
        </select>
      </div>

      {!q && !cat && !col && !max ? (
        recent.length > 0 && (
          <div className="mt-8">
            <div className="flex justify-between items-center mb-2"><h2 className="text-[15px] font-bold">Recent</h2><button className="btn-text text-[13px]" onClick={() => { setRecent([]); try { localStorage.removeItem(RK); } catch { /* ignore */ } }}>Clear</button></div>
            {recent.map((r) => <button key={r} onClick={() => setQ(r)} className="flex items-center gap-3 w-full min-h-[48px] text-left text-[15px]"><Clock size={16} className="text-sub" />{r}</button>)}
          </div>
        )
      ) : (
        <div className="mt-6">
          {matchingCols.length > 0 && <div className="flex gap-2 mb-5 flex-wrap">{matchingCols.map((c) => <button key={c.id} onClick={() => nav(`/collections/${c.id}`)} className="chip bg-lime text-[#171914] border-lime">Collection · {c.title}</button>)}</div>}
          <p className="text-sub text-[14px] mb-4 num">{results.length} result{results.length === 1 ? '' : 's'}</p>
          {results.length ? <Masonry items={results} /> : <EmptyState serif={false} title="No matches" body="Try a store name, a category or a word from your notes." />}
        </div>
      )}
    </div>
  );
}
