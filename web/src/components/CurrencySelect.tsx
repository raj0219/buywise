import { CURRENCIES, type Currency } from '../lib/types';
const NAMES: Record<Currency, string> = { INR: 'Indian Rupee', USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound', AED: 'UAE Dirham', CAD: 'Canadian Dollar', AUD: 'Australian Dollar', SGD: 'Singapore Dollar', JPY: 'Japanese Yen', CHF: 'Swiss Franc' };
export function CurrencySelect({ value, onChange, className, id }: { value: Currency | null | ''; onChange: (c: Currency) => void; className?: string; id?: string }) {
  return (
    <select id={id} className={className ?? 'field'} value={value || ''} onChange={(e) => onChange(e.target.value as Currency)}>
      {!value && <option value="">Currency</option>}
      {CURRENCIES.map((c) => <option key={c} value={c}>{c} — {NAMES[c]}</option>)}
    </select>
  );
}
export function CurrencyGrid({ value, onChange }: { value: Currency; onChange: (c: Currency) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {CURRENCIES.map((c) => (
        <button key={c} onClick={() => onChange(c)} className={`text-left min-h-[56px] px-4 rounded-2xl border transition ${value === c ? 'border-ink bg-card shadow-soft' : 'border-line hover:bg-muted'}`}>
          <div className="font-display font-bold">{c}</div><div className="text-[12px] text-sub">{NAMES[c]}</div>
        </button>
      ))}
    </div>
  );
}
