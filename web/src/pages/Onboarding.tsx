import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Currency, ThemePref } from '../lib/types';
import { parseAmount, SYMBOL } from '../lib/money';
import { applyTheme } from '../lib/theme';
import { CurrencyGrid } from '../components/CurrencySelect';
import { Segmented, Spinner, Wordmark } from '../components/ui';

export default function Onboarding() {
  const nav = useNavigate(); const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [cur, setCur] = useState<Currency>('INR');
  const [theme, setTheme] = useState<ThemePref>('system');
  const [budget, setBudget] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);

  const finish = async () => {
    setBusy(true); setErr(null);
    try {
      await api.completeOnboarding({ currency: cur, theme, budget: budget ? parseAmount(budget) : null });
      await qc.invalidateQueries();
      nav('/home', { replace: true });
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  };

  const steps = [
    { t: 'Pick your currency.', s: 'Totals and budgets show in this currency. Every product keeps its original price too.', body: <CurrencyGrid value={cur} onChange={setCur} /> },
    { t: 'Light, dark or auto?', s: 'You can change this anytime.', body: <Segmented value={theme} onChange={(v) => { setTheme(v); applyTheme(v); }} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]} /> },
    { t: 'Set a budget?', s: 'Optional. We’ll let you know when your wishlist gets close.', body: (
      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sub font-semibold">{SYMBOL[cur].trim()}</span>
        <input className="field pl-14 num text-xl font-semibold" inputMode="decimal" placeholder="0" value={budget} onChange={(e) => setBudget(e.target.value)} />
      </div>) },
    { t: 'Your Inbox is ready.', s: 'Everything you share or save lands in Inbox first. Sort it into collections whenever you like.', body: (
      <div className="card p-5 flex items-center gap-4"><div className="w-14 h-14 rounded-2xl bg-lime grid place-items-center font-display font-extrabold text-[#171914]">In</div><div><div className="font-display font-bold">Inbox</div><div className="text-sub text-sm">Default collection</div></div></div>) },
  ];
  const s = steps[step];
  return (
    <div className="min-h-[100dvh] flex flex-col px-6 pt-safe pb-safe max-w-md mx-auto">
      <div className="h-16 flex items-center justify-between"><Wordmark className="text-[26px]" /><span className="text-sub text-sm num">{step + 1} / {steps.length}</span></div>
      <div className="flex gap-1.5 mb-10">{steps.map((_, i) => <span key={i} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-ink' : 'bg-line'}`} />)}</div>
      <div key={step} className="flex-1 animate-rise">
        <h1 className="font-serif font-normal tracking-normal text-[40px] leading-[1.05]">{s.t}</h1>
        <p className="text-sub mt-2 mb-8">{s.s}</p>
        {s.body}
      </div>
      {err && <p className="text-red-600 text-sm mb-3">{err}</p>}
      <div className="flex gap-3 py-6">
        {step > 0 && <button className="btn-ghost" onClick={() => setStep(step - 1)}>Back</button>}
        {step < steps.length - 1
          ? <button className="btn-dark flex-1" onClick={() => setStep(step + 1)}>{step === 2 && !budget ? 'Skip' : 'Continue'}</button>
          : <button className="btn-primary flex-1" onClick={finish} disabled={busy}>{busy && <Spinner />} Start collecting</button>}
      </div>
    </div>
  );
}
