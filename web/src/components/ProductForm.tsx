import { useRef, useState, type FormEvent } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { CATEGORIES, type Category, type Currency, type NewProduct } from '../lib/types';
import { parseAmount } from '../lib/money';
import { CurrencySelect } from './CurrencySelect';
import { Img, Spinner } from './ui';
import { useCollections, usePrefCurrency } from '../lib/data';
import { api } from '../lib/api';
import { downscale } from '../lib/image';
import { isHttpUrl, storeFromUrl } from '../lib/url';

export type FormValues = {
  title: string; product_url: string; image_url: string | null; store_name: string; category: Category | '';
  price: string; currency: Currency | ''; quantity: string; shipping: string; shipping_currency: Currency | '';
  tax: string; tax_currency: Currency | ''; notes: string; collection_id: string; description: string;
};

export const blank = (cur: Currency): FormValues => ({ title: '', product_url: '', image_url: null, store_name: '', category: '', price: '', currency: cur, quantity: '1', shipping: '', shipping_currency: '', tax: '', tax_currency: '', notes: '', collection_id: '', description: '' });

export function toNewProduct(v: FormValues): NewProduct {
  const price = v.price ? parseAmount(v.price) : null;
  return {
    title: v.title.trim(), product_url: v.product_url.trim() || null, image_url: v.image_url, store_name: v.store_name.trim() || null,
    category: (v.category || null) as Category | null, original_price: price, original_currency: price ? (v.currency || null) as Currency | null : null,
    quantity: Math.max(1, parseInt(v.quantity) || 1), shipping_cost: v.shipping ? parseAmount(v.shipping) : null,
    shipping_currency: v.shipping ? ((v.shipping_currency || v.currency) as Currency) : null,
    estimated_tax: v.tax ? parseAmount(v.tax) : null, tax_currency: v.tax ? ((v.tax_currency || v.currency) as Currency) : null,
    notes: v.notes.trim() || null, collection_id: v.collection_id || null, description: v.description.trim() || null,
  };
}

export function ProductForm({ initial, onSubmit, submitLabel, busy, hideCollection, highlight = [] }: {
  initial: FormValues; onSubmit: (v: FormValues) => void; submitLabel: string; busy?: boolean; hideCollection?: boolean; highlight?: string[];
}) {
  const [v, setV] = useState(initial);
  const [more, setMore] = useState(!!(initial.shipping || initial.tax || initial.notes));
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const { data: collections } = useCollections();
  const pref = usePrefCurrency();
  const set = <K extends keyof FormValues>(k: K, val: FormValues[K]) => setV((s) => ({ ...s, [k]: val }));
  const hl = (k: string) => (highlight.includes(k) ? 'ring-2 ring-amber-400/70 border-amber-400/70' : '');

  const upload = async (f: File) => {
    setUploading(true); setErr(null);
    try { set('image_url', await api.uploadImage(await downscale(f), 'product')); }
    catch (e) { setErr((e as Error).message); } finally { setUploading(false); }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr(null);
    if (!v.title.trim()) return setErr('Add a product name.');
    if (v.product_url && !isHttpUrl(v.product_url)) return setErr('That link doesn’t look valid.');
    if (v.price && parseAmount(v.price) === null) return setErr('Price must be a number.');
    if (v.price && !v.currency) return setErr('Choose a currency for the price.');
    onSubmit(v);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex gap-4">
        <button type="button" onClick={() => file.current?.click()} className={`relative w-28 h-36 shrink-0 rounded-[18px] overflow-hidden bg-muted border border-dashed border-line grid place-items-center text-sub ${hl('image')}`} aria-label="Product image">
          {uploading ? <Spinner /> : v.image_url ? <Img src={v.image_url} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <span className="flex flex-col items-center gap-1 text-[12px]"><ImagePlus size={22} />Add photo</span>}
          {v.image_url && !uploading && <span onClick={(e) => { e.stopPropagation(); set('image_url', null); }} className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/55 text-white grid place-items-center"><X size={14} /></span>}
        </button>
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        <div className="flex-1 space-y-3 min-w-0">
          <div><label className="label" htmlFor="pf-title">Product name</label><input id="pf-title" className={`field ${hl('title')}`} value={v.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Linen shirt" /></div>
          <div><label className="label" htmlFor="pf-store">Store</label><input id="pf-store" className="field" value={v.store_name} onChange={(e) => set('store_name', e.target.value)} placeholder="Store name" /></div>
        </div>
      </div>
      <div className="grid grid-cols-[1fr_120px] gap-3">
        <div><label className="label" htmlFor="pf-price">Price</label><input id="pf-price" className={`field num ${hl('price')}`} inputMode="decimal" value={v.price} onChange={(e) => set('price', e.target.value)} placeholder="0.00" /></div>
        <div><label className="label" htmlFor="pf-cur">Currency</label><CurrencySelect id="pf-cur" value={v.currency} onChange={(c) => set('currency', c)} className="field px-3" /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="pf-cat">Category</label>
          <select id="pf-cat" className="field" value={v.category} onChange={(e) => set('category', e.target.value as Category)}><option value="">Choose…</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label className="label" htmlFor="pf-qty">Quantity</label><input id="pf-qty" className="field num" type="number" min={1} value={v.quantity} onChange={(e) => set('quantity', e.target.value)} /></div>
      </div>
      {!hideCollection && (
        <div><label className="label" htmlFor="pf-col">Collection</label>
          <select id="pf-col" className="field" value={v.collection_id} onChange={(e) => set('collection_id', e.target.value)}>
            <option value="">Default (Inbox)</option>
            {collections?.filter((c) => !c.is_inbox).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select></div>
      )}
      <div><label className="label" htmlFor="pf-url">Product link</label><input id="pf-url" className="field" type="url" inputMode="url" value={v.product_url} onChange={(e) => { set('product_url', e.target.value); if (!v.store_name && isHttpUrl(e.target.value)) set('store_name', storeFromUrl(e.target.value) || ''); }} placeholder="https://" /></div>

      {!more ? <button type="button" className="btn-text px-0" onClick={() => setMore(true)}>+ Shipping, tax & notes</button> : (
        <div className="space-y-4 pt-1">
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <div><label className="label" htmlFor="pf-ship">Estimated shipping</label><input id="pf-ship" className="field num" inputMode="decimal" value={v.shipping} onChange={(e) => set('shipping', e.target.value)} placeholder="0.00" /></div>
            <div><label className="label">Currency</label><CurrencySelect value={v.shipping_currency || v.currency || pref} onChange={(c) => set('shipping_currency', c)} className="field px-3" /></div>
          </div>
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <div><label className="label" htmlFor="pf-tax">Estimated tax</label><input id="pf-tax" className="field num" inputMode="decimal" value={v.tax} onChange={(e) => set('tax', e.target.value)} placeholder="0.00" /></div>
            <div><label className="label">Currency</label><CurrencySelect value={v.tax_currency || v.currency || pref} onChange={(c) => set('tax_currency', c)} className="field px-3" /></div>
          </div>
          <div><label className="label" htmlFor="pf-notes">Notes</label><textarea id="pf-notes" rows={3} className="field" value={v.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Size, colour, why you want it…" /></div>
        </div>
      )}
      {err && <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{err}</p>}
      <button className="btn-primary w-full" disabled={busy || uploading}>{busy && <Spinner />} {submitLabel}</button>
    </form>
  );
}
