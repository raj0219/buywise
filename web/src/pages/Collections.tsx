import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, MoreHorizontal, ImagePlus, ArrowUp, ArrowDown, Share2, Trash2, Pencil, Wallet } from 'lucide-react';
import clsx from 'clsx';
import { useBudgets, useCollections, useInvalidate, useMoney, useProducts } from '../lib/data';
import { api } from '../lib/api';
import type { Collection, Product } from '../lib/types';
import { format, isActive, parseAmount, SYMBOL } from '../lib/money';
import { Img, Sheet, Spinner, EmptyState, useToast } from '../components/ui';
import { Masonry, MasonrySkeleton } from '../components/product';
import { downscale } from '../lib/image';
import { sortProducts, SortSelect, type SortKey } from '../components/sort';
import { BudgetBar, budgetState } from '../components/budget';

const SUGGESTED = ['Dream Setup', 'Wardrobe', 'Home Upgrade', 'Travel Wishlist', 'Electronics', 'Gifts', 'Everyday Essentials'];

function Cover({ c, items, className }: { c: Collection; items: Product[]; className?: string }) {
  const imgs = items.filter((p) => p.image_url).slice(0, 3);
  if (c.cover_image) return <Img src={c.cover_image} alt="" className={clsx('w-full h-full object-cover', className)} />;
  if (!imgs.length) return <div className={clsx('w-full h-full grid place-items-center bg-muted', className)}><span className="font-serif text-[28px] text-sub">{c.title.charAt(0)}</span></div>;
  return (
    <div className={clsx('w-full h-full grid gap-[3px] bg-bg', imgs.length > 1 ? 'grid-cols-[2fr_1fr] grid-rows-2' : '', className)}>
      {imgs.map((p, i) => <Img key={p.id} src={p.image_url} alt="" className={clsx('w-full h-full object-cover bg-muted', i === 0 && imgs.length > 1 && 'row-span-2')} />)}
    </div>
  );
}

export function CollectionEditor({ open, onClose, c }: { open: boolean; onClose: () => void; c?: Collection }) {
  const inv = useInvalidate(); const toast = useToast(); const nav = useNavigate();
  const [title, setTitle] = useState(c?.title || ''); const [desc, setDesc] = useState(c?.description || '');
  const [cover, setCover] = useState<string | null>(c?.cover_image || null); const [busy, setBusy] = useState(false); const [up, setUp] = useState(false);
  useEffect(() => { if (open) { setTitle(c?.title || ''); setDesc(c?.description || ''); setCover(c?.cover_image || null); } }, [open, c]);
  const save = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      if (c) await api.updateCollection(c.id, { title: c.is_inbox ? c.title : title, description: desc, cover_image: cover });
      else { const n = await api.createCollection({ title, description: desc, cover_image: cover }); nav(`/collections/${n.id}`); }
      inv('collections'); onClose(); toast({ kind: 'ok', text: c ? 'Collection updated' : 'Collection created' });
    } catch (e) { toast({ kind: 'err', text: (e as Error).message }); } finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onClose={onClose} title={c ? 'Edit collection' : 'New collection'}>
      <label className="relative block h-40 rounded-[22px] overflow-hidden bg-muted border border-dashed border-line cursor-pointer mb-4">
        {up ? <div className="absolute inset-0 grid place-items-center"><Spinner /></div> : cover ? <Img src={cover} alt="" className="w-full h-full object-cover" /> : <span className="absolute inset-0 grid place-items-center text-sub text-[14px]"><span className="flex items-center gap-2"><ImagePlus size={18} /> Cover image (optional)</span></span>}
        <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setUp(true); try { setCover(await api.uploadImage(await downscale(f, 1600), 'cover')); } catch (x) { toast({ kind: 'err', text: (x as Error).message }); } setUp(false); }} />
      </label>
      {cover && <button className="btn-text px-0 -mt-2 mb-2 text-[13px]" onClick={() => setCover(null)}>Remove cover</button>}
      <div className="space-y-3">
        <input className="field" placeholder="Collection name" value={title} disabled={c?.is_inbox} onChange={(e) => setTitle(e.target.value)} autoFocus={!c} />
        {!c && <div className="flex gap-2 flex-wrap">{SUGGESTED.map((s) => <button key={s} className="chip border-line text-[13px] min-h-[32px]" onClick={() => setTitle(s)}>{s}</button>)}</div>}
        <textarea className="field" rows={2} placeholder="Description (optional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
      </div>
      <button className="btn-primary w-full mt-5" disabled={busy || !title.trim()} onClick={save}>{busy && <Spinner />} {c ? 'Save' : 'Create collection'}</button>
    </Sheet>
  );
}

export function CollectionsPage() {
  const { data: cols, isLoading } = useCollections(); const { data: products } = useProducts(); const money = useMoney();
  const [q, setQ] = useSearchParams();
  const [open, setOpen] = useState(q.get('new') === '1');
  const byCol = useMemo(() => { const m = new Map<string, Product[]>(); (products || []).forEach((p) => { if (!p.collection_id) return; m.set(p.collection_id, [...(m.get(p.collection_id) || []), p]); }); return m; }, [products]);
  const sorted = useMemo(() => [...(cols || [])].sort((a, b) => Number(b.is_inbox) - Number(a.is_inbox) || b.updated_at.localeCompare(a.updated_at)), [cols]);
  return (
    <div className="px-4 sm:px-6 lg:px-10 max-w-[1600px] mx-auto pt-4 lg:pt-10">
      <div className="flex items-end justify-between mb-6">
        <div><h1 className="font-serif font-normal tracking-normal text-[44px] leading-none">Collections</h1><p className="text-sub mt-2">Boards for everything you’re planning.</p></div>
        <button className="btn-dark" onClick={() => setOpen(true)}><Plus size={18} /> <span className="hidden sm:inline">New</span></button>
      </div>
      {isLoading ? <MasonrySkeleton /> : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-7">
          {sorted.map((c, i) => {
            const items = (byCol.get(c.id) || []); const active = items.filter(isActive); const t = money.totals(active);
            return (
              <Link key={c.id} to={`/collections/${c.id}`} className="group animate-rise" style={{ animationDelay: `${i * 40}ms` }}>
                <div className={clsx('rounded-[24px] overflow-hidden bg-muted shadow-soft group-hover:shadow-lift transition', i % 3 === 1 ? 'aspect-[4/5]' : 'aspect-square')}>
                  <Cover c={c} items={items} className="group-hover:scale-[1.02] transition-transform duration-700" />
                </div>
                <h2 className="text-[16px] font-bold mt-3 flex items-center gap-2">{c.title}{c.is_inbox && <span className="w-2 h-2 rounded-full bg-lime" />}</h2>
                <p className="text-[13px] text-sub num">{active.length} item{active.length === 1 ? '' : 's'}{t.count > 0 && <> · {format(t.confirmed, money.cur, { compact: true })}</>}</p>
              </Link>
            );
          })}
          <button onClick={() => setOpen(true)} className="aspect-square rounded-[24px] border-2 border-dashed border-line grid place-items-center text-sub hover:bg-muted transition"><span className="flex flex-col items-center gap-2"><Plus size={24} />New collection</span></button>
        </div>
      )}
      <CollectionEditor open={open} onClose={() => { setOpen(false); if (q.get('new')) setQ({}); }} />
    </div>
  );
}

export function CollectionDetail() {
  const { id } = useParams(); const nav = useNavigate(); const toast = useToast(); const inv = useInvalidate();
  const { data: cols, isLoading } = useCollections(); const { data: products } = useProducts(); const { data: budgets } = useBudgets(); const money = useMoney();
  const [sheet, setSheet] = useState<null | 'edit' | 'more' | 'budget' | 'delete'>(null);
  const [sort, setSort] = useState<SortKey>('manual'); const [arranging, setArranging] = useState(false);
  const [showPurchased, setShowPurchased] = useState(false);
  const c = cols?.find((x) => x.id === id);
  const items = useMemo(() => (products || []).filter((p) => p.collection_id === id), [products, id]);
  const active = useMemo(() => sortProducts(items.filter(isActive), sort, money.conv), [items, sort, money.conv]);
  const purchased = items.filter((p) => p.status === 'purchased');
  const budget = budgets?.find((b) => b.collection_id === id);
  const bs = budgetState(budget, items, money.cur, money.table);
  const t = money.totals(items);

  if (isLoading) return <div className="p-6"><MasonrySkeleton /></div>;
  if (!c) return <div className="p-10 text-center text-sub">Collection not found. <Link to="/collections" className="underline">All collections</Link></div>;

  const move = async (i: number, dir: -1 | 1) => {
    const ids = active.map((p) => p.id); const j = i + dir; if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]]; await api.reorderProducts(ids); inv('products');
  };
  const share = async () => {
    const text = `${c.title} — my BUYWISE collection\n\n` + active.map((p) => `• ${p.title}${p.original_price && p.original_currency ? ` (${format(p.original_price, p.original_currency)})` : ''}${p.product_url ? `\n  ${p.product_url}` : ''}`).join('\n');
    try { if (navigator.share) await navigator.share({ title: c.title, text }); else { await navigator.clipboard.writeText(text); toast({ kind: 'ok', text: 'Collection copied as a list' }); } } catch { /* cancelled */ }
  };

  return (
    <div className="max-w-[1600px] mx-auto">
      <div className="relative h-[240px] sm:h-[320px] lg:mx-10 lg:mt-8 lg:rounded-[32px] overflow-hidden bg-muted">
        <Cover c={c} items={items} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
        <div className="absolute top-3 inset-x-3 flex justify-between">
          <button onClick={() => nav('/collections')} className="w-11 h-11 rounded-full bg-white/85 dark:bg-black/50 backdrop-blur grid place-items-center" aria-label="Back"><ArrowLeft size={20} /></button>
          <button onClick={() => setSheet('more')} className="w-11 h-11 rounded-full bg-white/85 dark:bg-black/50 backdrop-blur grid place-items-center" aria-label="Collection actions"><MoreHorizontal size={20} /></button>
        </div>
        <div className="absolute bottom-5 left-5 right-5 text-white">
          <h1 className="font-serif font-normal tracking-normal text-[44px] sm:text-[56px] leading-none">{c.title}</h1>
          {c.description && <p className="opacity-85 mt-2 max-w-lg">{c.description}</p>}
          <p className="mt-2 text-[14px] num opacity-90">{active.length} item{active.length === 1 ? '' : 's'}{t.count > 0 && <> · {format(t.confirmed, money.cur)}</>}{t.unconverted.length > 0 && ' + unconverted'}</p>
        </div>
      </div>

      <div className="px-4 sm:px-6 lg:px-10 mt-5">
        {bs.amount ? <button onClick={() => setSheet('budget')} className="card p-4 w-full text-left mb-5 block"><div className="text-[13px] font-semibold mb-2">Collection budget</div><BudgetBar s={bs} cur={money.cur} /></button> : null}
        <div className="flex items-center gap-2 mb-4">
          <Link to={`/add?collection=${c.id}`} className="btn-primary"><Plus size={18} /> Add</Link>
          {sort === 'manual' && active.length > 1 && <button className={clsx('btn-ghost', arranging && 'bg-ink text-bg')} onClick={() => setArranging(!arranging)}>{arranging ? 'Done' : 'Arrange'}</button>}
          <div className="ml-auto"><SortSelect value={sort} onChange={(k) => { setSort(k); setArranging(false); }} manual /></div>
        </div>
        {!items.length ? (
          <EmptyState title="An empty board." body="Add products here, or move them from Inbox.">
            <Link to={`/add?collection=${c.id}`} className="btn-primary"><Plus size={18} /> Add a product</Link>
          </EmptyState>
        ) : arranging ? (
          <ul className="space-y-2">
            {active.map((p, i) => (
              <li key={p.id} className="card flex items-center gap-3 p-2 pr-3">
                <Img src={p.image_url} alt="" className="w-14 h-14 rounded-xl object-cover" fallback={<div className="w-14 h-14 rounded-xl bg-muted" />} />
                <span className="flex-1 text-[14px] font-medium line-clamp-2">{p.title}</span>
                <button className="icon-btn" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={18} /></button>
                <button className="icon-btn" aria-label="Move down" disabled={i === active.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18} /></button>
              </li>
            ))}
          </ul>
        ) : <Masonry items={active} />}

        {purchased.length > 0 && (
          <div className="mt-10">
            <button className="btn-text px-0" onClick={() => setShowPurchased(!showPurchased)}>{showPurchased ? 'Hide' : 'Show'} purchased ({purchased.length})</button>
            {showPurchased && <div className="mt-3 opacity-80"><Masonry items={purchased} /></div>}
          </div>
        )}
      </div>

      <Sheet open={sheet === 'more'} onClose={() => setSheet(null)} title={c.title}>
        {[
          { i: Pencil, t: c.is_inbox ? 'Edit description & cover' : 'Rename, description & cover', f: () => setSheet('edit') },
          { i: Wallet, t: budget ? 'Edit budget' : 'Set a budget', f: () => setSheet('budget') },
          { i: Share2, t: 'Share collection', f: () => { setSheet(null); share(); } },
          ...(!c.is_inbox ? [{ i: Trash2, t: 'Delete collection', f: () => setSheet('delete'), danger: true }] : []),
        ].map(({ i: I, t, f, danger }) => <button key={t} onClick={f} className={clsx('flex w-full items-center gap-3 min-h-[52px] px-2 rounded-xl hover:bg-muted text-left font-medium', danger && 'text-red-600 dark:text-red-400')}><I size={19} /> {t}</button>)}
      </Sheet>
      <CollectionEditor open={sheet === 'edit'} onClose={() => setSheet(null)} c={c} />
      <BudgetSheet open={sheet === 'budget'} onClose={() => setSheet(null)} collectionId={c.id} current={budget?.amount} />
      <Sheet open={sheet === 'delete'} onClose={() => setSheet(null)} title="Delete collection?">
        <p className="text-sub">“{c.title}” will be deleted. Its {items.length} product{items.length === 1 ? '' : 's'} move to Inbox — nothing is lost.</p>
        <div className="flex gap-3 mt-6">
          <button className="btn-ghost flex-1" onClick={() => setSheet(null)}>Cancel</button>
          <button className="btn flex-1 bg-red-600 text-white" onClick={async () => { try { await api.deleteCollection(c.id); inv('collections', 'products', 'budgets', 'profile'); nav('/collections', { replace: true }); toast({ kind: 'ok', text: 'Collection deleted' }); } catch (e) { toast({ kind: 'err', text: (e as Error).message }); } }}>Delete</button>
        </div>
      </Sheet>
    </div>
  );
}

export function BudgetSheet({ open, onClose, collectionId, current }: { open: boolean; onClose: () => void; collectionId: string | null; current?: string }) {
  const money = useMoney(); const inv = useInvalidate(); const toast = useToast();
  const [v, setV] = useState(current || ''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setV(current || ''); }, [open, current]);
  const save = async (amt: string | null) => {
    setBusy(true);
    try { await api.setBudget(collectionId, amt, money.cur); inv('budgets'); onClose(); toast({ kind: 'ok', text: amt ? 'Budget saved' : 'Budget removed' }); }
    catch (e) { toast({ kind: 'err', text: (e as Error).message }); } finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onClose={onClose} title={collectionId ? 'Collection budget' : 'Overall budget'}>
      <p className="text-sub text-[14px] mb-4">Compared against active wishlist items (purchased items don’t count). Shown in {money.cur}.</p>
      <div className="relative"><span className="absolute left-4 top-1/2 -translate-y-1/2 text-sub font-semibold">{SYMBOL[money.cur].trim()}</span><input className="field pl-14 num text-xl font-semibold" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} placeholder="0" autoFocus /></div>
      <button className="btn-primary w-full mt-5" disabled={busy || parseAmount(v) === null} onClick={() => save(parseAmount(v))}>{busy && <Spinner />} Save budget</button>
      {current && <button className="btn-text w-full mt-2" onClick={() => save(null)}>Remove budget</button>}
    </Sheet>
  );
}
