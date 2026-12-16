import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { X, Check, AlertCircle } from 'lucide-react';
import { api } from '../lib/api';
import { resolveStorageUrl } from '../lib/api/supabase';

export function Wordmark({ className }: { className?: string }) {
  return <span className={clsx('font-display font-extrabold tracking-[-0.04em] select-none', className)}>buywise<span className="text-[#9BC21A] dark:text-lime">.</span></span>;
}

export function Spinner({ className }: { className?: string }) {
  return <span className={clsx('inline-block w-4 h-4 rounded-full border-2 border-current border-r-transparent animate-spin', className)} aria-hidden />;
}

/** Image that resolves private storage refs, lazy-loads and fades in. */
export function Img({ src, alt, className, fallback, eager }: { src: string | null | undefined; alt: string; className?: string; fallback?: ReactNode; eager?: boolean }) {
  const [url, setUrl] = useState<string | null>(src && !src.startsWith('storage://') ? src : null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false); setLoaded(false);
    if (!src) { setUrl(null); return; }
    if (src.startsWith('storage://') && api.mode === 'supabase') resolveStorageUrl(src).then(setUrl).catch(() => setFailed(true));
    else setUrl(src);
  }, [src]);
  if (!url || failed) return <>{fallback ?? <div className={clsx('bg-muted', className)} />}</>;
  return (
    <img ref={(el) => { if (el?.complete && el.naturalWidth > 0 && !loaded) setLoaded(true); }} src={url} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)} onError={() => setFailed(true)}
      className={clsx(className, 'transition-opacity duration-500', loaded ? 'opacity-100' : 'opacity-0')} />
  );
}

export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className={clsx('relative w-full bg-bg rounded-t-[28px] sm:rounded-[28px] max-h-[92dvh] overflow-y-auto animate-sheet pb-safe', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="sticky top-0 z-10 bg-bg/90 backdrop-blur flex items-center justify-between px-5 pt-3 pb-2">
          <div className="absolute left-1/2 -translate-x-1/2 top-2 w-10 h-1 rounded-full bg-line sm:hidden" />
          <h2 className="text-lg font-bold mt-2">{title}</h2>
          <button className="icon-btn -mr-2 mt-1" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="px-5 pb-6">{children}</div>
      </div>
    </div>, document.body);
}

type Toast = { id: number; text: string; kind: 'ok' | 'err' | 'info'; action?: { label: string; onClick: () => void } };
const ToastCtx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const n = useRef(0);
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = ++n.current;
    setItems((s) => [...s, { ...t, id }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed z-[60] left-0 right-0 bottom-[calc(96px+var(--sab))] lg:bottom-6 flex flex-col items-center gap-2 pointer-events-none px-4" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto animate-rise flex items-center gap-3 bg-[#171914] text-[#F6F5EF] dark:ring-1 dark:ring-white/10 rounded-full pl-4 pr-2 py-2 shadow-lift max-w-md">
            {t.kind === 'ok' ? <span className="w-6 h-6 rounded-full bg-lime text-[#171914] grid place-items-center"><Check size={14} strokeWidth={3} /></span> : t.kind === 'err' ? <AlertCircle size={18} /> : null}
            <span className="text-sm font-medium py-1">{t.text}</span>
            {t.action && <button onClick={t.action.onClick} className="text-sm font-semibold text-lime px-3 min-h-[36px]">{t.action.label}</button>}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export function EmptyState({ title, body, children, serif = true }: { title: string; body?: string; children?: ReactNode; serif?: boolean }) {
  return (
    <div className="text-center py-16 px-6 animate-rise">
      <div className="mx-auto mb-6 w-24 h-24 relative">
        <div className="absolute inset-0 rounded-[28px] bg-muted rotate-[-8deg]" />
        <div className="absolute inset-0 rounded-[28px] bg-card shadow-soft rotate-[6deg] grid place-items-center"><span className="w-3 h-3 rounded-full bg-lime" /></div>
      </div>
      <h2 className={clsx(serif ? 'font-serif text-[34px] leading-tight tracking-normal font-normal' : 'text-xl font-bold')}>{title}</h2>
      {body && <p className="text-sub mt-2 max-w-sm mx-auto">{body}</p>}
      {children && <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">{children}</div>}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="flex p-1 bg-muted rounded-full" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={clsx('flex-1 min-h-[40px] rounded-full text-sm font-semibold transition', value === o.value ? 'bg-card shadow-soft text-ink' : 'text-sub')}>{o.label}</button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={clsx('relative w-[52px] h-[32px] rounded-full transition shrink-0', checked ? 'bg-ink' : 'bg-line')}>
      <span className={clsx('absolute top-1 w-6 h-6 rounded-full transition-all shadow', checked ? 'left-[24px] bg-lime' : 'left-1 bg-card')} />
    </button>
  );
}
