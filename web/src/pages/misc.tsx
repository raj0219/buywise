import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Check, AlertCircle } from 'lucide-react';
import { api } from '../lib/api';
import { extractUrls, isHttpUrl } from '../lib/url';
import { useInvalidate } from '../lib/data';
import { Spinner, Wordmark } from '../components/ui';

/**
 * Android Web Share Target lands here. The service worker turns the POST into
 * GET /share-target?url=…&text=…  — then we save directly (no form), like the iOS flow.
 */
export function ShareTarget() {
  const [q] = useSearchParams(); const nav = useNavigate(); const inv = useInvalidate();
  const [state, setState] = useState<{ s: 'saving' | 'saved' | 'dup' | 'error' | 'nourl'; msg?: string; id?: string; col?: string }>({ s: 'saving' });
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return; ran.current = true;
    const raw = [q.get('url'), q.get('text'), q.get('title')].filter(Boolean).join(' ');
    const url = (q.get('url') && isHttpUrl(q.get('url')!)) ? q.get('url')! : extractUrls(raw)[0];
    if (!url) { setState({ s: 'nourl' }); return; }
    (async () => {
      try {
        const ex = await api.extract(url).catch(() => null);
        const r = await api.createProduct({
          title: ex?.title || ex?.store_name || new URL(url).hostname, product_url: ex?.canonical_url || url, image_url: ex?.image_url || null,
          store_name: ex?.store_name || null, original_price: ex?.price || null, original_currency: ex?.price ? ex?.currency || null : null,
          category: ex?.category || null, description: ex?.description || null,
        });
        inv('products', 'collections');
        if (r.status === 'duplicate') setState({ s: 'dup', id: r.product.id });
        else setState({ s: 'saved', id: r.product.id, col: r.collection?.title || 'Inbox', msg: ex && !ex.complete ? 'Some details couldn’t be read — you can add them later.' : undefined });
      } catch (e) {
        setState({ s: 'error', msg: navigator.onLine ? (e as Error).message : 'You’re offline. Nothing was saved — try sharing again once you’re connected.' });
      }
    })();
  }, [q, inv]);
  return (
    <div className="min-h-[100dvh] grid place-items-center px-6 pt-safe pb-safe">
      <div className="w-full max-w-xs text-center animate-rise">
        <Wordmark className="text-[24px]" />
        <div className="mt-10 mb-6 mx-auto w-20 h-20 rounded-full grid place-items-center bg-muted">
          {state.s === 'saving' ? <Spinner className="w-7 h-7" /> : state.s === 'saved' || state.s === 'dup' ? <span className="w-20 h-20 rounded-full bg-lime text-[#171914] grid place-items-center animate-pop"><Check size={36} strokeWidth={3} /></span> : <AlertCircle size={32} />}
        </div>
        <h1 className="text-[22px] font-bold">{{ saving: 'Saving to your wishlist…', saved: 'Saved to BUYWISE ✓', dup: 'Already in your wishlist', error: 'Couldn’t save', nourl: 'No link found' }[state.s]}</h1>
        {state.s === 'saved' && <p className="text-sub mt-1">Added to: {state.col}</p>}
        {state.msg && <p className="text-sub text-[14px] mt-2">{state.msg}</p>}
        {state.s === 'nourl' && <p className="text-sub text-[14px] mt-2">The shared content didn’t include a web link.</p>}
        {state.s !== 'saving' && (
          <div className="mt-8 flex flex-col gap-2">
            <button className="btn-dark" onClick={() => { if (history.length > 1) history.back(); else window.close(); setTimeout(() => nav('/home'), 300); }}>Done</button>
            {state.id && <Link to={`/product/${state.id}`} className="btn-text">Open product</Link>}
          </div>
        )}
      </div>
    </div>
  );
}

const LEGAL: Record<string, { t: string; body: string[] }> = {
  privacy: { t: 'Privacy policy', body: [
    'BUYWISE stores the products, collections, budgets and images you save so you can see them across your devices. That data belongs to you.',
    'We never sell your data, show ads, or share your wishlist with retailers or advertisers.',
    'When you save a link, our server fetches that public product page once to read its title, image and price. The store sees a request from BUYWISE, not from you.',
    'Exchange rates come from a third-party rate provider. No personal data is sent to it.',
    'You can export everything as CSV or PDF, and deleting your account permanently removes your data and uploaded files.',
  ] },
  terms: { t: 'Terms of service', body: [
    'BUYWISE is a free personal wishlist tool. There are no paid plans.',
    'Prices, availability and conversions are informational and may be out of date. Always check the retailer before buying.',
    'Only upload images you have the right to use. Don’t use BUYWISE to store unlawful content or to overload retailer websites.',
    'We may suspend accounts that abuse the service, for example by automating requests to the link extractor.',
  ] },
};
export function Legal() {
  const { doc = 'privacy' } = useParams(); const d = LEGAL[doc] || LEGAL.privacy; const nav = useNavigate();
  return (
    <div className="px-6 max-w-2xl mx-auto pt-safe py-10">
      <button onClick={() => nav(-1)} className="btn-text px-0">← Back</button>
      <h1 className="font-serif font-normal tracking-normal text-[44px] mt-4">{d.t}</h1>
      <div className="mt-6 space-y-4 text-[16px] leading-relaxed">{d.body.map((b) => <p key={b}>{b}</p>)}</div>
      <p className="text-sub text-[13px] mt-10">This is a starting template. Have it reviewed for your jurisdiction before launch.</p>
    </div>
  );
}
