import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Plus, Sparkles } from 'lucide-react';
import { useCollections, useMoney, useProducts, useProfile, useInvalidate } from '../lib/data';
import { CATEGORIES } from '../lib/types';
import { format, isActive } from '../lib/money';
import { Masonry, MasonrySkeleton } from '../components/product';
import { EmptyState, Img, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { addPreviewSamples } from '../lib/api/local';
import { sortProducts, SortSelect, type SortKey } from '../components/sort';

const FILTERS = ['For you', ...CATEGORIES, 'Favourites'] as const;

export default function Home() {
  const { data: products, isLoading } = useProducts();
  const { data: collections } = useCollections();
  const { data: profile } = useProfile();
  const money = useMoney();
  const inv = useInvalidate();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('For you');
  const [sort, setSort] = useState<SortKey>('recent');
  const [seeding, setSeeding] = useState(false);
  const [tour, setTour] = useState(() => { try { return !localStorage.getItem('bw_guide_seen'); } catch { return false; } });

  const active = useMemo(() => (products || []).filter(isActive), [products]);
  const shown = useMemo(() => {
    let list = active;
    if (filter === 'Favourites') list = list.filter((p) => p.is_favourite);
    else if (filter !== 'For you') list = list.filter((p) => (p.category || 'Other') === filter);
    return sortProducts(list, sort, money.conv);
  }, [active, filter, sort, money.conv]);
  const totals = money.totals(active);
  const favs = active.filter((p) => p.is_favourite);
  const first = profile?.full_name?.split(' ')[0];

  return (
    <div className="px-4 sm:px-6 lg:px-10 max-w-[1600px] mx-auto">
      <section className="pt-4 lg:pt-10 pb-6 grid lg:grid-cols-[1fr_auto] gap-6 items-end">
        <div className="animate-rise">
          {first && <p className="text-sub text-[14px] mb-2">Hi {first},</p>}
          <h1 className="font-serif font-normal tracking-normal text-[44px] sm:text-[60px] leading-[0.98]">Find it. Save it.<br /><em>Love it later.</em></h1>
          <p className="text-sub mt-3">Your personal corner of things worth having.</p>
        </div>
        {active.length > 0 && (
          <Link to="/insights" className="grid grid-cols-[1.4fr_auto_1fr_auto_1fr] sm:flex items-stretch gap-4 sm:gap-8 bg-card rounded-[24px] px-5 py-4 shadow-soft lg:self-end animate-rise hover:shadow-lift transition">
            <Stat label="Value" value={money.ratesLoading && totals.unconverted.length ? '…' : format(totals.confirmed, money.cur, { compact: true })} hint={totals.unconverted.length ? `excl. ${totals.unconverted.length} other ${totals.unconverted.length === 1 ? 'currency' : 'currencies'}` : undefined} />
            <span className="w-px bg-line" />
            <Stat label="Products" value={String(active.length)} />
            <span className="w-px bg-line" />
            <Stat label="Collections" value={String(collections?.length || 0)} />
          </Link>
        )}
      </section>

      {tour && (
        <div className="card p-4 mb-6 flex items-center gap-4 animate-rise">
          <span className="w-11 h-11 rounded-full bg-lime text-[#171914] grid place-items-center font-display font-extrabold shrink-0">?</span>
          <div className="flex-1 min-w-0"><div className="font-bold">New here? Take the 1-minute tour</div><div className="text-[13px] text-sub">Tap through saving, sorting, budgets and sharing.</div></div>
          <Link to="/guide" className="btn-dark px-5">Start</Link>
          <button className="icon-btn -mr-2" aria-label="Dismiss tour" onClick={() => { setTour(false); try { localStorage.setItem('bw_guide_seen', '1'); } catch { /* ignore */ } }}>×</button>
        </div>
      )}
      {isLoading ? <MasonrySkeleton /> : !products?.length ? (
        <EmptyState title="Nothing on your list. Yet." body="Start collecting the things you love.">
          <Link to="/add" className="btn-primary"><Plus size={18} /> Add your first product</Link>
          <Link to="/collections?new=1" className="btn-ghost">Create your first collection</Link>
          {api.mode === 'preview' && (
            <button className="btn-text" disabled={seeding} onClick={async () => { setSeeding(true); await addPreviewSamples(); inv('products', 'collections'); setSeeding(false); }}>
              {seeding ? <Spinner /> : <Sparkles size={16} />} Explore with sample items
            </button>
          )}
        </EmptyState>
      ) : (
        <>
          {favs.length > 0 && filter === 'For you' && (
            <section className="mb-8">
              <h2 className="text-[17px] font-bold mb-3">Favourites</h2>
              <div className="flex gap-3 overflow-x-auto scrollbar-none -mx-4 px-4 sm:-mx-6 sm:px-6 snap-x">
                {favs.slice(0, 12).map((p) => (
                  <Link key={p.id} to={`/product/${p.id}`} className="snap-start shrink-0 w-[132px]">
                    <div className="w-[132px] h-[164px] rounded-[18px] overflow-hidden bg-muted">
                      <Img src={p.image_url} alt={p.title} className="w-full h-full object-cover" fallback={<div className="w-full h-full grid place-items-center font-serif text-xl p-3 text-center">{p.store_name}</div>} />
                    </div>
                    <p className="text-[13px] font-medium mt-2 line-clamp-1">{p.title}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
          <div className="sticky top-[calc(56px+var(--sat))] lg:top-0 z-20 bg-bg/90 backdrop-blur-xl -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10 py-3 mb-3 flex items-center gap-3">
            <div className="flex gap-2 overflow-x-auto scrollbar-none flex-1">
              {FILTERS.map((f) => (
                <button key={f} onClick={() => setFilter(f)} className={clsx('chip', filter === f ? 'bg-ink text-bg border-ink' : 'bg-transparent border-line text-ink hover:bg-muted')}>{f}</button>
              ))}
            </div>
            <SortSelect value={sort} onChange={setSort} />
          </div>
          <h2 className="sr-only">Recently saved</h2>
          {shown.length ? <Masonry items={shown} /> : <EmptyState serif={false} title={`No ${filter.toLowerCase()} items`} body="Try another filter." />}
        </>
      )}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <div className="text-[10.5px] uppercase tracking-[0.08em] text-sub font-semibold whitespace-nowrap">{label}</div>
      <div className="num font-display font-bold text-[20px] sm:text-[22px] mt-0.5">{value}</div>
      {hint && <div className="text-[11px] text-sub">{hint}</div>}
    </div>
  );
}
