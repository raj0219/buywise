import { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowLeft, Heart, ExternalLink, Share2, Pencil, FolderInput, Trash2, CheckCircle2, Archive, MoreHorizontal, RotateCcw } from 'lucide-react';
import { useCollections, useMoney, useProducts, useUpdateProduct, useInvalidate } from '../lib/data';
import { api } from '../lib/api';
import type { Currency, Product as P, ProductStatus } from '../lib/types';
import { format, itemSubtotal, parseAmount, rateBetween } from '../lib/money';
import { Img, Sheet, Spinner, useToast } from '../components/ui';
import { NoImage } from '../components/product';
import { ProductForm, blank, toNewProduct, type FormValues } from '../components/ProductForm';
import { CurrencySelect } from '../components/CurrencySelect';

const STATUS: Record<ProductStatus, string> = { want_to_buy: 'Want to buy', planned: 'Planned', purchased: 'Purchased', removed: 'Removed' };

export default function Product() {
  const { id } = useParams(); const nav = useNavigate(); const toast = useToast();
  const { data: products, isLoading } = useProducts();
  const { data: collections } = useCollections();
  const money = useMoney(); const upd = useUpdateProduct(); const inv = useInvalidate();
  const [sheet, setSheet] = useState<null | 'edit' | 'move' | 'purchase' | 'price' | 'more' | 'delete'>(null);
  const p = products?.find((x) => x.id === id);
  const history = useQuery({ queryKey: ['history', id], queryFn: () => api.priceHistory(id!), enabled: !!p });

  if (isLoading) return <div className="p-6"><div className="skeleton h-[60vh] rounded-[28px]" /></div>;
  if (!p) return <div className="p-10 text-center"><p className="text-sub">This product isn’t in your wishlist.</p><Link to="/home" className="btn-ghost mt-4">Back home</Link></div>;

  const col = collections?.find((c) => c.id === p.collection_id);
  const sub = itemSubtotal(p);
  const converted = sub && p.original_currency ? money.conv(sub.toString(), p.original_currency) : null;
  const rate = p.original_currency ? rateBetween(p.original_currency, money.cur, money.table) : null;
  const patch = async (x: Partial<P>, msg?: string) => {
    try { await upd.mutateAsync({ id: p.id, patch: x }); if (msg) toast({ kind: 'ok', text: msg }); setSheet(null); } catch (e) { toast({ kind: 'err', text: (e as Error).message }); }
  };
  const share = async () => {
    const data = { title: p.title, text: `${p.title}${p.store_name ? ` · ${p.store_name}` : ''}`, url: p.product_url || undefined };
    try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(p.product_url || p.title); toast({ kind: 'ok', text: 'Link copied' }); } } catch { /* cancelled */ }
  };

  return (
    <div className="max-w-6xl mx-auto lg:px-10 lg:pt-8">
      <div className="lg:grid lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <div className="relative">
          <div className="absolute z-10 top-3 left-3 right-3 flex justify-between lg:hidden">
            <button onClick={() => nav(-1)} className="w-11 h-11 rounded-full bg-white/85 dark:bg-black/50 backdrop-blur grid place-items-center" aria-label="Back"><ArrowLeft size={20} /></button>
            <button onClick={share} className="w-11 h-11 rounded-full bg-white/85 dark:bg-black/50 backdrop-blur grid place-items-center" aria-label="Share"><Share2 size={19} /></button>
          </div>
          <div className="lg:rounded-[28px] overflow-hidden bg-muted lg:sticky lg:top-8">
            <Img eager src={p.image_url} alt={p.title} className="w-full max-h-[78vh] object-contain mx-auto" fallback={<NoImage p={p} className="w-full aspect-[4/5]" />} />
          </div>
        </div>

        <div className="px-5 lg:px-0 pt-6 animate-rise">
          <button onClick={() => nav(-1)} className="hidden lg:inline-flex btn-text px-0 mb-4"><ArrowLeft size={18} /> Back</button>
          <div className="flex items-center gap-2 text-[13px] text-sub">
            <span>{p.store_name || 'Unknown store'}</span>{p.category && <><span>·</span><span>{p.category}</span></>}
          </div>
          <h1 className="text-[28px] sm:text-[34px] font-bold leading-tight mt-1">{p.title}</h1>

          <div className="mt-5 flex items-end justify-between gap-4">
            <div>
              {sub && p.original_currency ? (
                <>
                  <div className="num font-display font-extrabold text-[32px] leading-none">{format(sub, p.original_currency)}</div>
                  {p.quantity > 1 && <div className="text-sub text-[13px] mt-1 num">{p.quantity} × {format(p.original_price, p.original_currency)}</div>}
                  {p.original_currency !== money.cur && (
                    <div className="text-sub text-[14px] mt-1.5 num">
                      {converted ? <>≈ {format(converted, money.cur)} <span className="text-[12px]">at {rate?.toSignificantDigits(6).toString()} · {money.table && new Date(money.table.fetched_at).toLocaleString()}</span></> : 'Conversion unavailable right now'}
                    </div>
                  )}
                </>
              ) : <button className="btn-ghost" onClick={() => setSheet('price')}>Add a price</button>}
            </div>
            <button onClick={() => patch({ is_favourite: !p.is_favourite })} aria-label="Favourite" className={clsx('w-12 h-12 rounded-full grid place-items-center border transition', p.is_favourite ? 'bg-ink text-lime border-ink' : 'border-line')}>
              <Heart size={20} className={clsx(p.is_favourite && 'fill-current')} />
            </button>
          </div>

          <div className="flex gap-2 mt-6">
            {p.product_url && <a href={p.product_url} target="_blank" rel="noopener noreferrer" className="btn-dark flex-1"><ExternalLink size={17} /> Visit store</a>}
            {p.status !== 'purchased'
              ? <button className="btn-primary flex-1" onClick={() => setSheet('purchase')}><CheckCircle2 size={17} /> Mark purchased</button>
              : <button className="btn-ghost flex-1" onClick={() => patch({ status: 'want_to_buy', purchased_at: null, purchase_price: null, purchase_currency: null }, 'Moved back to wishlist')}><RotateCcw size={17} /> Back to wishlist</button>}
            <button className="icon-btn border border-line shrink-0 w-12 h-12" onClick={() => setSheet('more')} aria-label="More actions"><MoreHorizontal size={20} /></button>
          </div>

          <div className="mt-6 flex gap-2 flex-wrap">
            {(['want_to_buy', 'planned'] as ProductStatus[]).map((s) => (
              <button key={s} onClick={() => patch({ status: s })} className={clsx('chip', p.status === s ? 'bg-ink text-bg border-ink' : 'border-line')}>{STATUS[s]}</button>
            ))}
            {(p.status === 'purchased' || p.status === 'removed') && <span className="chip bg-lime text-[#171914] border-lime">{STATUS[p.status]}</span>}
          </div>

          <dl className="mt-8 divide-y divide-line border-y border-line text-[15px]">
            <Row k="Collection"><button className="font-medium underline-offset-4 hover:underline" onClick={() => setSheet('move')}>{col?.title || 'Inbox'}</button></Row>
            <Row k="Quantity"><span className="inline-flex items-center gap-1"><button className="icon-btn w-9 h-9" aria-label="Decrease" onClick={() => p.quantity > 1 && patch({ quantity: p.quantity - 1 })}>−</button><span className="num w-6 text-center">{p.quantity}</span><button className="icon-btn w-9 h-9" aria-label="Increase" onClick={() => patch({ quantity: p.quantity + 1 })}>+</button></span></Row>
            {p.shipping_cost && <Row k="Est. shipping"><span className="num">{format(p.shipping_cost, (p.shipping_currency || p.original_currency)!)}</span></Row>}
            {p.estimated_tax && <Row k="Est. tax"><span className="num">{format(p.estimated_tax, (p.tax_currency || p.original_currency)!)}</span></Row>}
            {p.status === 'purchased' && <Row k="Paid"><span className="num">{p.purchase_price && p.purchase_currency ? format(p.purchase_price, p.purchase_currency) : '—'}{p.purchased_at && <span className="text-sub"> · {new Date(p.purchased_at).toLocaleDateString()}</span>}</span></Row>}
            <Row k="Added"><span>{new Date(p.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span></Row>
            {p.product_url && <Row k="Link"><a href={p.product_url} target="_blank" rel="noopener noreferrer" className="truncate max-w-[220px] text-sub hover:text-ink">{new URL(p.product_url).hostname}</a></Row>}
          </dl>
          {p.notes && <div className="mt-6"><h3 className="text-[13px] font-semibold text-sub mb-1">Notes</h3><p className="whitespace-pre-wrap">{p.notes}</p></div>}
          {p.description && <div className="mt-6"><h3 className="text-[13px] font-semibold text-sub mb-1">From the store</h3><p className="text-[14px] text-sub line-clamp-6">{p.description}</p></div>}

          {(history.data?.length || 0) > 1 && (
            <div className="mt-8">
              <h3 className="text-[13px] font-semibold text-sub mb-2">Recorded prices</h3>
              <ul className="text-[14px] space-y-1 num">
                {history.data!.slice().reverse().map((h) => <li key={h.id} className="flex justify-between"><span className="text-sub">{new Date(h.recorded_at).toLocaleDateString()}</span><span>{format(h.price, h.currency)}</span></li>)}
              </ul>
            </div>
          )}
          <div className="h-10" />
        </div>
      </div>

      <Sheet open={sheet === 'more'} onClose={() => setSheet(null)} title="Actions">
        <div className="flex flex-col">
          {[
            { i: Pencil, t: 'Edit details', f: () => setSheet('edit') },
            { i: FolderInput, t: 'Move to collection', f: () => setSheet('move') },
            { i: Pencil, t: 'Update price', f: () => setSheet('price') },
            { i: Share2, t: 'Share product', f: () => { setSheet(null); share(); } },
            p.status !== 'removed' ? { i: Archive, t: 'Remove from wishlist', f: () => patch({ status: 'removed' }, 'Removed from wishlist') } : { i: RotateCcw, t: 'Restore to wishlist', f: () => patch({ status: 'want_to_buy' }, 'Restored') },
            { i: Trash2, t: 'Delete permanently', f: () => setSheet('delete'), danger: true },
          ].map(({ i: I, t, f, danger }) => (
            <button key={t} onClick={f} className={clsx('flex items-center gap-3 min-h-[52px] px-2 rounded-xl hover:bg-muted text-left font-medium', danger && 'text-red-600 dark:text-red-400')}><I size={19} /> {t}</button>
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === 'edit'} onClose={() => setSheet(null)} title="Edit product" wide>
        <ProductForm hideCollection initial={toForm(p, money.cur)} submitLabel="Save changes" busy={upd.isPending} onSubmit={(v) => { const { collection_id: _c, ...rest } = toNewProduct(v); void _c; patch(rest, 'Saved'); }} />
      </Sheet>

      <Sheet open={sheet === 'move'} onClose={() => setSheet(null)} title="Move to collection">
        <div className="flex flex-col gap-1">
          {collections?.map((c) => (
            <button key={c.id} onClick={() => patch({ collection_id: c.id }, `Moved to ${c.title}`)} className={clsx('flex items-center justify-between min-h-[52px] px-3 rounded-xl text-left font-medium', c.id === p.collection_id ? 'bg-muted' : 'hover:bg-muted')}>
              {c.title}{c.id === p.collection_id && <CheckCircle2 size={18} />}
            </button>
          ))}
        </div>
      </Sheet>

      <PriceSheet open={sheet === 'price'} onClose={() => setSheet(null)} p={p} title="Update price" onSave={(price, cur) => patch({ original_price: price, original_currency: cur }, 'Price updated')} />
      <PriceSheet open={sheet === 'purchase'} onClose={() => setSheet(null)} p={p} title="What did you pay?" note="This is recorded as actual spending — it can differ from the wishlist price." cta="Mark purchased"
        onSave={(price, cur) => patch({ status: 'purchased', purchased_at: new Date().toISOString(), purchase_price: price, purchase_currency: cur }, 'Marked as purchased')} allowEmpty />

      <Sheet open={sheet === 'delete'} onClose={() => setSheet(null)} title="Delete permanently?">
        <p className="text-sub">“{p.title}” and its price records will be deleted. This can’t be undone.</p>
        <div className="flex gap-3 mt-6">
          <button className="btn-ghost flex-1" onClick={() => setSheet(null)}>Cancel</button>
          <button className="btn flex-1 bg-red-600 text-white" onClick={async () => { await api.deleteProduct(p.id); inv('products'); toast({ kind: 'ok', text: 'Deleted' }); nav('/home', { replace: true }); }}>Delete</button>
        </div>
      </Sheet>
    </div>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="flex items-center justify-between min-h-[52px] gap-4"><dt className="text-sub">{k}</dt><dd className="text-right min-w-0">{children}</dd></div>;
}

function toForm(p: P, cur: Currency): FormValues {
  return { ...blank(cur), title: p.title, product_url: p.product_url || '', image_url: p.image_url, store_name: p.store_name || '', category: p.category || '', price: p.original_price || '', currency: p.original_currency || cur, quantity: String(p.quantity), shipping: p.shipping_cost || '', shipping_currency: p.shipping_currency || '', tax: p.estimated_tax || '', tax_currency: p.tax_currency || '', notes: p.notes || '', description: p.description || '', collection_id: p.collection_id || '' };
}

function PriceSheet({ open, onClose, p, title, onSave, note, cta = 'Save', allowEmpty }: { open: boolean; onClose: () => void; p: P; title: string; onSave: (price: string | null, cur: Currency | null) => void; note?: string; cta?: string; allowEmpty?: boolean }) {
  const def = itemSubtotal(p);
  const [v, setV] = useState(def ? def.toString() : '');
  const [c, setC] = useState<Currency>(p.original_currency || 'INR');
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {note && <p className="text-sub text-[14px] mb-4">{note}</p>}
      <div className="grid grid-cols-[1fr_130px] gap-3">
        <input className="field num text-lg font-semibold" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} placeholder="0.00" autoFocus />
        <CurrencySelect value={c} onChange={setC} className="field px-3" />
      </div>
      <button className="btn-primary w-full mt-5" disabled={busy || (!allowEmpty && parseAmount(v) === null)} onClick={() => { setBusy(true); const amt = parseAmount(v); onSave(amt, amt ? c : null); setBusy(false); }}>{busy && <Spinner />} {cta}</button>
    </Sheet>
  );
}
