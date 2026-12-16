import { memo, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Heart } from 'lucide-react';
import type { Product } from '../lib/types';
import { format, itemSubtotal } from '../lib/money';
import { Img } from './ui';
import { useMoney, useUpdateProduct } from '../lib/data';

/** Placeholder art when a product has no image: tinted by store name, never a fake photo. */
export function NoImage({ p, className }: { p: Pick<Product, 'title' | 'store_name' | 'id'>; className?: string }) {
  const tints = ['#E6E1D3', '#DCE2DA', '#E9DED6', '#DDE1E6', '#E4E6D3'];
  const t = tints[(p.id.charCodeAt(0) + p.id.charCodeAt(1)) % tints.length];
  return (
    <div className={clsx('flex flex-col justify-end p-4 text-[#171914]', className)} style={{ background: t }}>
      <span className="font-serif text-[26px] leading-[1.05]">{p.store_name || 'Saved link'}</span>
      <span className="text-[12px] opacity-60 mt-1">No image found</span>
    </div>
  );
}

const RATIOS = ['aspect-[4/5]', 'aspect-[3/4]', 'aspect-[4/5]', 'aspect-square', 'aspect-[2/3]'];

export function PriceTag({ p, className }: { p: Product; className?: string }) {
  const { cur, conv } = useMoney();
  const sub = itemSubtotal(p);
  if (!sub || !p.original_currency) return <span className={clsx('text-sub', className)}>No price</span>;
  const converted = p.original_currency !== cur ? conv(sub.toString(), p.original_currency) : null;
  return (
    <span className={clsx('num', className)}>
      <span className="font-semibold">{format(sub, p.original_currency)}</span>
      {p.original_currency !== cur && (
        <span className="text-sub font-normal"> · {converted ? `≈ ${format(converted, cur, { compact: true })}` : 'conversion unavailable'}</span>
      )}
    </span>
  );
}

export const ProductCard = memo(function ProductCard({ p, index }: { p: Product; index: number }) {
  const upd = useUpdateProduct();
  const [pop, setPop] = useState(false);
  const ratio = p.image_url ? '' : RATIOS[index % RATIOS.length];
  return (
    <article className="break-inside-avoid mb-3 sm:mb-4 animate-rise" style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}>
      <Link to={`/product/${p.id}`} className="group block">
        <div className="relative overflow-hidden rounded-[20px] bg-muted">
          <Img src={p.image_url} alt={p.title} className="w-full h-auto block group-hover:scale-[1.03] transition-transform duration-700"
            fallback={<NoImage p={p} className={clsx('w-full', ratio || 'aspect-[4/5]')} />} />
          {p.status === 'purchased' && <span className="absolute left-3 top-3 text-[11px] font-semibold bg-ink text-bg px-2.5 py-1 rounded-full">Purchased</span>}
          {p.status === 'planned' && <span className="absolute left-3 top-3 text-[11px] font-semibold bg-lime text-[#171914] px-2.5 py-1 rounded-full">Planned</span>}
          <button
            onClick={(e) => { e.preventDefault(); setPop(true); upd.mutate({ id: p.id, patch: { is_favourite: !p.is_favourite } }); }}
            onAnimationEnd={() => setPop(false)}
            aria-label={p.is_favourite ? 'Remove from favourites' : 'Add to favourites'}
            className="absolute right-2 bottom-2 w-11 h-11 grid place-items-center rounded-full bg-white/85 dark:bg-black/50 backdrop-blur text-[#171914] dark:text-white opacity-90 hover:opacity-100">
            <Heart size={18} className={clsx(pop && 'animate-pop', p.is_favourite && 'fill-current text-[#171914] dark:text-lime')} />
          </button>
        </div>
        <div className="px-1 pt-2.5">
          <h3 className="font-sans font-medium text-[14px] leading-snug line-clamp-2 tracking-normal">{p.title}</h3>
          <div className="flex items-baseline justify-between gap-2 mt-1 text-[13px]">
            <span className="text-sub truncate">{p.store_name || '—'}</span>
          </div>
          <PriceTag p={p} className="block text-[13px] mt-0.5" />
        </div>
      </Link>
    </article>
  );
});

/** Masonry with incremental rendering (infinite scroll) for large wishlists. */
export function Masonry({ items, page = 24 }: { items: Product[]; page?: number }) {
  const [n, setN] = useState(page);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => setN(page), [items, page]);
  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setN((x) => x + page), { rootMargin: '800px' });
    io.observe(el); return () => io.disconnect();
  }, [page, items.length]);
  return (
    <>
      <div className="columns-2 md:columns-3 xl:columns-4 2xl:columns-5 gap-3 sm:gap-4">
        {items.slice(0, n).map((p, i) => <ProductCard key={p.id} p={p} index={i} />)}
      </div>
      {n < items.length && <div ref={sentinel} className="h-10" />}
    </>
  );
}

export function MasonrySkeleton() {
  const h = [220, 300, 260, 200, 320, 240];
  return (
    <div className="columns-2 md:columns-3 xl:columns-4 gap-3 sm:gap-4">
      {h.map((x, i) => (
        <div key={i} className="break-inside-avoid mb-4">
          <div className="skeleton rounded-[20px]" style={{ height: x }} />
          <div className="skeleton h-3 rounded mt-3 w-3/4" /><div className="skeleton h-3 rounded mt-2 w-1/2" />
        </div>
      ))}
    </div>
  );
}
