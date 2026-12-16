import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowLeft, ArrowRight, Check, Link2, ClipboardPaste, Plus } from 'lucide-react';
import { SAMPLES } from '../lib/api/samples';
import { format as fmt } from '../lib/money';
const format = (n: number, c: 'INR', o?: { compact?: boolean }) => fmt(String(n), c, o);
import { Spinner } from '../components/ui';

const LS = 'bw_guide_checks';
const readChecks = (): Record<string, boolean> => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } };
const IMG = Object.fromEntries(SAMPLES.map((s) => [s.product.title!, s.product.image_url!]));
const Tag = () => <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.08em] bg-muted text-sub rounded-full px-2.5 py-1">Practice · nothing is saved</span>;

/* 1 — save a link */
function StepSave() {
  const [phase, setPhase] = useState<'idle' | 'fetching' | 'done'>('idle');
  useEffect(() => { if (phase === 'fetching') { const t = setTimeout(() => setPhase('done'), 1100); return () => clearTimeout(t); } }, [phase]);
  return (
    <div>
      <div className="card p-2 flex items-center gap-2">
        <Link2 size={20} className="text-sub ml-3 shrink-0" />
        <span className={clsx('flex-1 min-w-0 truncate text-[15px]', phase === 'idle' ? 'text-sub/70' : '')}>{phase === 'idle' ? 'Paste a product link' : 'https://store.example/olive-lounge-chair'}</span>
        <button className="btn-ghost px-4" onClick={() => setPhase('fetching')} disabled={phase === 'fetching'}>{phase === 'fetching' ? <Spinner /> : <><ClipboardPaste size={17} /> {phase === 'done' ? 'Again' : 'Paste'}</>}</button>
      </div>
      {phase === 'idle' && <p className="text-sub text-[14px] mt-3 px-1">Tap <b className="text-ink">Paste</b> to see what happens.</p>}
      {phase === 'done' && (
        <div className="card p-4 mt-4 flex gap-4 animate-rise">
          <img src={IMG['Olive lounge chair']} alt="" className="w-24 h-32 rounded-2xl object-cover bg-muted" />
          <div className="min-w-0 flex-1">
            <div className="text-[12px] text-sub">Sample Home · found automatically</div>
            <div className="font-bold leading-snug mt-0.5">Olive lounge chair</div>
            <div className="num font-display font-bold text-[20px] mt-2">£349</div>
            <div className="flex gap-1.5 mt-3 flex-wrap"><span className="chip min-h-[28px] px-3 text-[12px] border-line">Photo ✓</span><span className="chip min-h-[28px] px-3 text-[12px] border-line">Name ✓</span><span className="chip min-h-[28px] px-3 text-[12px] border-line">Price ✓</span></div>
          </div>
        </div>
      )}
      {phase === 'done' && <p className="text-sub text-[14px] mt-3 px-1">You can edit anything, then save. If a store hides something, that field is highlighted for you to fill in. Nothing is guessed.</p>}
    </div>
  );
}

/* 2 — organise */
const COLS = ['Inbox', 'Home Upgrade', 'Wardrobe'];
function StepOrganise() {
  const [place, setPlace] = useState<Record<string, string>>({ 'Linen-shade floor lamp': 'Inbox', 'Leather crossbody bag': 'Inbox' });
  const items = Object.keys(place);
  const done = place['Linen-shade floor lamp'] === 'Home Upgrade' && place['Leather crossbody bag'] === 'Wardrobe';
  return (
    <div>
      <p className="text-sub text-[14px] mb-4 px-1">Everything you save lands in <b className="text-ink">Inbox</b>. Move the lamp to <b className="text-ink">Home Upgrade</b> and the bag to <b className="text-ink">Wardrobe</b>.</p>
      <div className="space-y-3">
        {items.map((t) => (
          <div key={t} className="card p-3 flex items-center gap-3">
            <img src={IMG[t]} alt="" className="w-16 h-16 rounded-2xl object-cover bg-muted shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="font-medium text-[14px] truncate">{t}</div>
              <div className="flex gap-1.5 mt-2 flex-wrap">
                {COLS.map((c) => <button key={c} onClick={() => setPlace({ ...place, [t]: c })} aria-pressed={place[t] === c} className={clsx('chip min-h-[34px] px-3 text-[13px]', place[t] === c ? 'bg-ink text-bg border-ink' : 'border-line hover:bg-muted')}>{c}</button>)}
              </div>
            </div>
          </div>
        ))}
      </div>
      {done && <p className="mt-4 px-1 font-semibold animate-rise flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-lime text-[#171914] grid place-items-center"><Check size={14} strokeWidth={3} /></span> Sorted. Collections work like boards.</p>}
    </div>
  );
}

/* 3 — cost & budget */
const ITEMS = [{ t: 'Wireless over-ear headphones', p: 24990 }, { t: 'Everyday white runners', p: 8995 }, { t: 'Stoneware mug, terracotta', p: 850 }];
const BUDGET = 30000;
function StepCost() {
  const [bought, setBought] = useState<Record<string, boolean>>({});
  const total = ITEMS.filter((i) => !bought[i.t]).reduce((s, i) => s + i.p, 0);
  const spent = ITEMS.filter((i) => bought[i.t]).reduce((s, i) => s + i.p, 0);
  const pct = Math.round((total / BUDGET) * 100);
  return (
    <div>
      <div className="card p-5">
        <div className="flex items-end justify-between">
          <div><div className="text-[11px] uppercase tracking-[0.1em] text-sub font-semibold">Wishlist value</div><div className="num font-display font-extrabold text-[32px] leading-none mt-1">{format(total, 'INR', { compact: true })}</div></div>
          <div className="text-right text-[13px] text-sub num">Spent<div className="font-semibold text-ink text-[16px]">{format(spent, 'INR', { compact: true })}</div></div>
        </div>
        <div className="h-2 rounded-full bg-muted mt-4 overflow-hidden"><div className={clsx('h-full rounded-full transition-all duration-500', pct > 100 ? 'bg-red-500' : pct >= 80 ? 'bg-lime' : 'bg-ink')} style={{ width: `${Math.min(100, pct)}%` }} /></div>
        <div className="text-[12px] text-sub mt-2 num">{pct}% of a {format(BUDGET, 'INR', { compact: true })} budget{pct >= 80 && pct <= 100 ? ' · approaching budget' : pct > 100 ? ' · over budget' : ''}</div>
      </div>
      <p className="text-sub text-[14px] my-4 px-1">Tap <b className="text-ink">Mark purchased</b> on an item. It leaves your wishlist total and moves into what you've spent.</p>
      <div className="space-y-2">
        {ITEMS.map((i) => (
          <div key={i.t} className={clsx('card p-3 flex items-center gap-3 transition', bought[i.t] && 'opacity-60')}>
            <img src={IMG[i.t]} alt="" className="w-14 h-14 rounded-xl object-cover bg-muted" />
            <div className="flex-1 min-w-0"><div className="text-[14px] font-medium truncate">{i.t}</div><div className="num text-[13px] text-sub">{format(i.p, 'INR')}</div></div>
            <button onClick={() => setBought({ ...bought, [i.t]: !bought[i.t] })} className={clsx('chip min-h-[38px]', bought[i.t] ? 'bg-ink text-bg border-ink' : 'border-line')}>{bought[i.t] ? 'Purchased ✓' : 'Mark purchased'}</button>
          </div>
        ))}
      </div>
      <p className="text-[13px] text-sub mt-4 px-1">Prices in other currencies are converted using live rates, and the app shows when they were last updated. If a rate isn't available, that item is left out and labelled. It is never guessed.</p>
    </div>
  );
}

/* 4 — share from phone */
const PLATFORMS: Record<string, { label: string; steps: string[] }> = {
  iphone: { label: 'iPhone', steps: ['Open Settings → Share to BUYWISE and tap Create save key.', 'In the Shortcuts app, make a shortcut named Save to BUYWISE and turn on Show in Share Sheet.', 'Add the four actions listed in Settings and paste your key.', 'In Safari or a shopping app, tap Share → Save to BUYWISE. You stay where you are.'] },
  android: { label: 'Android', steps: ['Open BUYWISE in Chrome.', 'Chrome menu → Install app (or Add to Home screen).', 'In any shopping app, tap Share → BUYWISE.', 'You will see Saved to BUYWISE ✓ and the product lands in Inbox.'] },
  desktop: { label: 'Desktop', steps: ['Copy the product link from your browser.', 'Open Add product and paste. Details fill in as soon as you paste.', 'Optional: install BUYWISE from the address bar in Chrome or Edge.'] },
};
function StepShare() {
  const [tab, setTab] = useState<keyof typeof PLATFORMS>(/android/i.test(navigator.userAgent) ? 'android' : /Mac|iPhone|iPad/i.test(navigator.userAgent) && 'ontouchend' in document ? 'iphone' : 'desktop');
  const [checks, setChecks] = useState(readChecks);
  const toggle = (k: string) => { const n = { ...checks, [k]: !checks[k] }; setChecks(n); try { localStorage.setItem(LS, JSON.stringify(n)); } catch { /* ignore */ } };
  const s = PLATFORMS[tab]; const n = s.steps.filter((_, i) => checks[`${tab}${i}`]).length;
  return (
    <div>
      <div className="flex p-1 bg-muted rounded-full mb-4" role="tablist">
        {Object.entries(PLATFORMS).map(([k, v]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k as keyof typeof PLATFORMS)} className={clsx('flex-1 min-h-[40px] rounded-full text-sm font-semibold transition', tab === k ? 'bg-card shadow-soft' : 'text-sub')}>{v.label}</button>)}
      </div>
      <ul className="space-y-2">
        {s.steps.map((t, i) => { const on = !!checks[`${tab}${i}`]; return (
          <li key={t}><button onClick={() => toggle(`${tab}${i}`)} aria-pressed={on} className="card w-full text-left p-4 flex gap-3 items-start">
            <span className={clsx('w-7 h-7 rounded-full shrink-0 grid place-items-center text-[13px] font-bold border transition', on ? 'bg-lime border-lime text-[#171914]' : 'border-line text-sub')}>{on ? <Check size={15} strokeWidth={3} /> : i + 1}</span>
            <span className={clsx('text-[15px] leading-snug pt-0.5', on && 'text-sub line-through decoration-sub/40')}>{t}</span>
          </button></li>); })}
      </ul>
      <div className="flex items-center justify-between mt-4 px-1 text-[13px] text-sub"><span className="num">{n} of {s.steps.length} done</span>{tab === 'iphone' && <Link to="/settings#share" className="font-semibold text-ink underline underline-offset-4">Open the setup in Settings</Link>}</div>
    </div>
  );
}

function StepDone() {
  return (
    <div className="text-center py-6">
      <div className="mx-auto w-20 h-20 rounded-full bg-lime text-[#171914] grid place-items-center animate-pop"><Check size={38} strokeWidth={3} /></div>
      <h3 className="font-serif text-[34px] leading-tight mt-6">That is the whole app.</h3>
      <p className="text-sub mt-2 max-w-sm mx-auto">Save a link, sort it into a collection, and keep an eye on what it all costs.</p>
      <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center"><Link to="/add" className="btn-primary"><Plus size={18} /> Add your first product</Link><Link to="/collections?new=1" className="btn-ghost">Create a collection</Link></div>
    </div>
  );
}

const STEPS: { title: string; blurb: string; body: ReactNode; practice?: boolean }[] = [
  { title: 'Save anything', blurb: 'Paste a product link. BUYWISE reads the photo, name, price and store for you.', body: <StepSave />, practice: true },
  { title: 'Sort into collections', blurb: 'Group products like Pinterest boards: Dream Setup, Wardrobe, Gifts.', body: <StepOrganise />, practice: true },
  { title: 'Know what it costs', blurb: 'See your wishlist value, set a budget, and track what you actually bought.', body: <StepCost />, practice: true },
  { title: 'Save from other apps', blurb: 'Share from Safari, Chrome or any shopping app without opening BUYWISE.', body: <StepShare /> },
  { title: 'You are ready', blurb: '', body: <StepDone /> },
];

export default function Guide() {
  const nav = useNavigate(); const [i, setI] = useState(0); const s = STEPS[i];
  useEffect(() => { try { localStorage.setItem('bw_guide_seen', '1'); } catch { /* ignore */ } }, []);
  return (
    <div className="px-4 sm:px-6 max-w-xl mx-auto pt-4 lg:pt-10 pb-10">
      <button onClick={() => nav(-1)} className="btn-text px-0"><ArrowLeft size={18} /> Back</button>
      <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-sub mt-2">How to use BUYWISE</p>
      <div className="flex gap-1.5 mt-4" role="tablist" aria-label="Steps">
        {STEPS.map((x, k) => <button key={x.title} role="tab" aria-selected={k === i} aria-label={`Step ${k + 1}: ${x.title}`} onClick={() => setI(k)} className="flex-1 h-6 grid items-center group"><span className={clsx('h-1.5 rounded-full transition-colors', k <= i ? 'bg-ink' : 'bg-line group-hover:bg-sub/40')} /></button>)}
      </div>
      <div key={i} className="mt-6 animate-rise">
        <div className="flex items-center justify-between gap-3"><span className="text-sub text-[13px] num">Step {i + 1} of {STEPS.length}</span>{s.practice && <Tag />}</div>
        <h1 className="font-serif font-normal tracking-normal text-[40px] leading-[1.05] mt-2">{s.title}</h1>
        {s.blurb && <p className="text-sub mt-2 mb-6">{s.blurb}</p>}
        {!s.blurb && <div className="mb-2" />}
        {s.body}
      </div>
      <div className="flex gap-3 mt-8">
        {i > 0 && <button className="btn-ghost" onClick={() => setI(i - 1)}><ArrowLeft size={17} /> Back</button>}
        {i < STEPS.length - 1 ? <button className="btn-dark flex-1" onClick={() => setI(i + 1)}>{i === STEPS.length - 2 ? 'Finish' : 'Next'} <ArrowRight size={17} /></button> : <button className="btn-text flex-1" onClick={() => setI(0)}>Restart tour</button>}
      </div>
    </div>
  );
}
