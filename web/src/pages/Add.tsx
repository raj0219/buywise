import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Link2, ImagePlus, ClipboardPaste, AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';
import type { Extraction } from '../lib/types';
import { extractUrls, isHttpUrl } from '../lib/url';
import { useSaveProduct, usePrefCurrency } from '../lib/data';
import { ProductForm, blank, toNewProduct, type FormValues } from '../components/ProductForm';
import { Segmented, Spinner, useToast } from '../components/ui';

type Mode = 'link' | 'manual' | 'photo';

export default function Add() {
  const loc = useLocation(); const nav = useNavigate(); const toast = useToast();
  const params = new URLSearchParams(loc.search);
  const cur = usePrefCurrency();
  const [mode, setMode] = useState<Mode>((params.get('mode') as Mode) || 'link');
  const [url, setUrl] = useState(params.get('url') || '');
  const [fetching, setFetching] = useState(false);
  const [ex, setEx] = useState<Extraction | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const save = useSaveProduct();
  const collection = params.get('collection') || '';

  const fetchUrl = async (raw = url) => {
    const found = isHttpUrl(raw.trim()) ? raw.trim() : extractUrls(raw)[0];
    if (!found) return setErr('Paste a product link that starts with http:// or https://');
    setErr(null); setFetching(true); setEx(null);
    try { setEx(await api.extract(found)); } catch (e) { setErr((e as Error).message); } finally { setFetching(false); }
  };
  useEffect(() => { if (params.get('url')) fetchUrl(params.get('url')!); /* eslint-disable-next-line */ }, []);

  const paste = async () => {
    try { const t = await navigator.clipboard.readText(); setUrl(t); fetchUrl(t); } catch { setErr('Clipboard access was blocked — paste the link into the box instead.'); }
  };

  const submit = async (v: FormValues) => {
    try {
      const r = await save.mutateAsync(toNewProduct(v));
      if (r.status === 'duplicate') {
        toast({ kind: 'info', text: 'Already in your wishlist', action: { label: 'View', onClick: () => nav(`/product/${r.product.id}`) } });
        return;
      }
      toast({ kind: 'ok', text: `Saved to ${r.collection?.title || 'BUYWISE'}`, action: { label: 'View', onClick: () => nav(`/product/${r.product.id}`) } });
      nav(collection ? `/collections/${collection}` : '/home');
    } catch (e) { toast({ kind: 'err', text: (e as Error).message }); }
  };

  const fromEx = (e: Extraction): FormValues => ({
    ...blank(cur), title: e.title || '', product_url: e.canonical_url || e.url, image_url: e.image_url, store_name: e.store_name || '',
    category: e.category || '', price: e.price || '', currency: e.currency || (e.price ? '' : cur), description: e.description || '', collection_id: collection,
  });

  return (
    <div className="px-4 sm:px-6 max-w-xl mx-auto pt-4 lg:pt-10">
      <h1 className="font-serif font-normal tracking-normal text-[40px] leading-tight">Add something<br /><em>worth having.</em></h1>
      <div className="mt-6 mb-6">
        <Segmented value={mode} onChange={(m) => { setMode(m); setEx(null); setErr(null); }} options={[{ value: 'link', label: 'Paste link' }, { value: 'manual', label: 'Manual' }, { value: 'photo', label: 'Photo' }]} />
      </div>

      {mode === 'link' && (
        <div className="animate-rise">
          <form onSubmit={(e) => { e.preventDefault(); fetchUrl(); }} className="card p-2 flex items-center gap-2">
            <Link2 size={20} className="text-sub ml-3 shrink-0" />
            <input className="flex-1 min-w-0 bg-transparent outline-none min-h-[48px] text-ink placeholder:text-sub/70" type="text" inputMode="url" autoFocus placeholder="Paste a product link" value={url} onChange={(e) => setUrl(e.target.value)}
              onPaste={(e) => { const t = e.clipboardData.getData('text'); if (t && (isHttpUrl(t.trim()) || extractUrls(t).length)) { e.preventDefault(); setUrl(t.trim()); fetchUrl(t); } }} />
            {url ? <button className="btn-dark px-5" disabled={fetching}>{fetching ? <Spinner /> : 'Fetch'}</button>
              : <button type="button" className="btn-ghost px-4" onClick={paste}><ClipboardPaste size={17} /> Paste</button>}
          </form>
          {err && <p role="alert" className="text-red-600 dark:text-red-400 text-sm mt-3 px-2">{err}</p>}
          {fetching && <div className="mt-6 card p-5 flex gap-4"><div className="skeleton w-28 h-36 rounded-[18px]" /><div className="flex-1 space-y-3 pt-2"><div className="skeleton h-4 rounded w-3/4" /><div className="skeleton h-4 rounded w-1/2" /><div className="skeleton h-4 rounded w-1/3" /></div></div>}
          {ex && (
            <div className="mt-6 animate-rise">
              {!ex.complete && (
                <div className="flex gap-3 items-start bg-amber-50 dark:bg-amber-500/10 text-amber-900 dark:text-amber-200 rounded-2xl p-4 mb-5 text-[14px]">
                  <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                  <div>{ex.message || 'We couldn’t read everything from this page.'}{ex.missing.length > 0 && <> Missing: <b>{ex.missing.join(', ')}</b>.</>}</div>
                </div>
              )}
              <ProductForm key={ex.normalized_url} initial={fromEx(ex)} onSubmit={submit} busy={save.isPending} submitLabel="Save to wishlist" highlight={ex.missing} />
            </div>
          )}
          {!ex && !fetching && (
            <div className="mt-8 text-[14px] text-sub space-y-3 px-2">
              <p><b className="text-ink">Tip:</b> on your phone, share straight from any shopping app to BUYWISE. Set it up in <Link className="underline" to="/settings#share">Settings → Share to BUYWISE</Link>.</p>
              <p>We read the title, image and price that the store shows publicly. If a store blocks this, you'll get to fill in the gaps — we never guess.</p>
            </div>
          )}
        </div>
      )}
      {mode === 'manual' && <div className="animate-rise"><ProductForm initial={{ ...blank(cur), collection_id: collection }} onSubmit={submit} busy={save.isPending} submitLabel="Save to wishlist" /></div>}
      {mode === 'photo' && (
        <div className="animate-rise">
          <div className="flex items-center gap-3 text-sub text-[14px] mb-4"><ImagePlus size={18} /> Tap the photo box to upload, then add a few details.</div>
          <ProductForm initial={{ ...blank(cur), collection_id: collection }} onSubmit={submit} busy={save.isPending} submitLabel="Save to wishlist" />
        </div>
      )}
      <div className="h-6" />
    </div>
  );
}
