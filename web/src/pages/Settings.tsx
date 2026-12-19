import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Copy, Download, Smartphone, Apple, Monitor, KeyRound, Plus } from 'lucide-react';
import { useBudgets, useCollections, useProducts, useProfile, useUpdateProfile, useInvalidate } from '../lib/data';
import { api } from '../lib/api';
import type { Currency, ThemePref } from '../lib/types';
import { format } from '../lib/money';
import { applyTheme } from '../lib/theme';
import { CurrencySelect } from '../components/CurrencySelect';
import { Segmented, Sheet, Spinner, Toggle, useToast } from '../components/ui';
import { BudgetSheet } from './Collections';
import { download, toCsv, toPdf } from '../lib/export';

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return <section id={id} className="mt-8 scroll-mt-24"><h2 className="text-[13px] font-semibold uppercase tracking-[0.1em] text-sub mb-2 px-1">{title}</h2><div className="card divide-y divide-line overflow-hidden">{children}</div></section>;
}
function Row({ label, sub, children }: { label: string; sub?: string; children?: React.ReactNode }) {
  return <div className="flex items-center gap-4 min-h-[60px] px-4 py-3"><div className="flex-1 min-w-0"><div className="font-medium">{label}</div>{sub && <div className="text-[13px] text-sub">{sub}</div>}</div>{children}</div>;
}

export default function Settings() {
  const { data: p } = useProfile(); const { data: cols = [] } = useCollections(); const { data: products = [] } = useProducts(); const { data: budgets = [] } = useBudgets();
  const upd = useUpdateProfile(); const toast = useToast(); const nav = useNavigate(); const loc = useLocation(); const inv = useInvalidate();
  const [name, setName] = useState(''); const [budgetOpen, setBudgetOpen] = useState(false);
  const [del, setDel] = useState(false); const [confirm, setConfirm] = useState(''); const [busy, setBusy] = useState(false);
  const [key, setKey] = useState<string | null>(null); const [keyBusy, setKeyBusy] = useState(false);
  useEffect(() => { if (p) setName(p.full_name || ''); }, [p]);
  useEffect(() => { if (loc.hash) setTimeout(() => document.getElementById(loc.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 100); }, [loc.hash]);
  if (!p) return <div className="p-6"><div className="skeleton h-80 rounded-3xl" /></div>;
  const overall = budgets.find((b) => !b.collection_id);
  const set = (patch: Parameters<typeof upd.mutate>[0], msg = 'Saved') => upd.mutate(patch, { onSuccess: () => toast({ kind: 'ok', text: msg }), onError: (e) => toast({ kind: 'err', text: e.message }) });
  const shortcutUrl = (import.meta.env.VITE_SHORTCUT_URL || '').trim();
  const saveUrl = api.functionsUrl ? `${api.functionsUrl}/share-save` : 'https://<your-project>.supabase.co/functions/v1/share-save';

  return (
    <div className="px-4 sm:px-6 max-w-2xl mx-auto pt-4 lg:pt-10">
      <button onClick={() => nav(-1)} className="btn-text px-0"><ArrowLeft size={18} /> Back</button>
      <h1 className="font-serif font-normal tracking-normal text-[44px] leading-none mt-2">Settings</h1>

      <Section title="Account">
        <div className="px-4 py-3"><label className="label" htmlFor="st-name">Name</label>
          <div className="flex gap-2"><input id="st-name" className="field" value={name} onChange={(e) => setName(e.target.value)} />{name !== (p.full_name || '') && <button className="btn-dark" onClick={() => set({ full_name: name })}>Save</button>}</div></div>
        <Row label="Email" sub={p.email} />
      </Section>

      <Section title="Preferences">
        <Row label="Preferred currency" sub="Totals, budgets and insights use this."><CurrencySelect value={p.preferred_currency} onChange={(c: Currency) => { set({ preferred_currency: c }, `Showing totals in ${c}`); inv('budgets'); }} className="field w-[150px] px-3 min-h-[44px]" /></Row>
        <div className="px-4 py-3"><div className="font-medium mb-2">Theme</div><Segmented value={p.theme_preference} onChange={(t: ThemePref) => { applyTheme(t); set({ theme_preference: t }); }} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]} /></div>
        <Row label="Default collection" sub="Where shared and quick-saved products go.">
          <select className="field w-[160px] px-3 min-h-[44px]" value={p.default_collection_id || ''} onChange={(e) => set({ default_collection_id: e.target.value })}>{cols.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
        </Row>
        <Row label="Shopping budget" sub={overall ? format(overall.amount, overall.currency) : 'Not set'}><button className="btn-ghost min-h-[40px]" onClick={() => setBudgetOpen(true)}>{overall ? 'Edit' : 'Set'}</button></Row>
      </Section>

      <Section id="share" title="Share to BUYWISE">
        <div className="px-4 py-4 flex gap-3"><Smartphone size={20} className="shrink-0 mt-0.5" /><div><div className="font-medium">Android</div><p className="text-[14px] text-sub mt-1">Install BUYWISE (browser menu → <i>Install app</i> or <i>Add to Home screen</i>). BUYWISE then appears in the Share menu of Chrome and shopping apps, and shared links save straight to your {cols.find((c) => c.id === p.default_collection_id)?.title || 'Inbox'}.</p></div></div>
        <div className="px-4 py-4 flex gap-3"><Apple size={20} className="shrink-0 mt-0.5" /><div className="min-w-0 flex-1"><div className="font-medium">iPhone & iPad — via Shortcuts</div>
          <p className="text-[14px] text-sub mt-1">iOS doesn’t let web apps join the Share Sheet, but a free Shortcut can. It then shows up in your Share list as <b>Save to BUYWISE</b>.</p>
          {shortcutUrl && (
            <ol className="text-[14px] mt-3 space-y-2 list-decimal pl-5">
              <li>Tap <b>Create save key</b> below, then the copy button.</li>
              <li>Tap <b>Add the Shortcut</b>, then <b>Add Shortcut</b> in the Shortcuts app. When it asks for your key, paste it.</li>
              <li>In Safari or any shopping app, tap Share → <b>Save to BUYWISE</b>.</li>
            </ol>
          )}
          {shortcutUrl && <a href={shortcutUrl} className="btn-dark mt-3 inline-flex" rel="noopener"><Plus size={17} /> Add the Shortcut</a>}
          <details className="mt-3" open={!shortcutUrl}>
            <summary className="text-[14px] font-medium cursor-pointer">{shortcutUrl ? 'Prefer to build it yourself?' : 'Set it up once:'}</summary>
          <ol className="text-[14px] mt-3 space-y-2 list-decimal pl-5">
            <li>Create your personal save key below and copy it.</li>
            <li>In the <b>Shortcuts</b> app, make a new shortcut named <b>Save to BUYWISE</b>. In its settings, turn on <b>Show in Share Sheet</b> and set it to receive <b>URLs</b> and <b>Text</b>.</li>
            <li>Add <b>Get Contents of URL</b>: URL <code className="text-[12px] bg-muted px-1 rounded break-all">{saveUrl}</code>, Method <b>POST</b>, Header <b>Authorization</b> = <code className="text-[12px] bg-muted px-1 rounded">Bearer &lt;your key&gt;</code>, Request Body <b>JSON</b> with <b>url</b> = <i>Shortcut Input</i> and <b>source</b> = <i>ios_shortcut</i>.</li>
            <li>Add <b>Get Dictionary Value</b> for key <b>message</b>, then <b>Show Notification</b> with that value.</li>
          </ol>
          <p className="text-[13px] text-sub mt-3">Then in Safari or any shopping app, tap Share → <b>Save to BUYWISE</b>. You’ll see “Saved to BUYWISE ✓” or “Already in your wishlist” and stay where you are.</p>
          </details>
          <div className="mt-4">
            {key ? (
              <div className="bg-muted rounded-2xl p-3"><div className="text-[12px] text-sub mb-1">Your save key — shown once. Keep it private.</div>
                <div className="flex gap-2 items-center"><code className="flex-1 text-[13px] break-all">{key}</code><button className="icon-btn shrink-0" aria-label="Copy key" onClick={() => navigator.clipboard.writeText(key).then(() => toast({ kind: 'ok', text: 'Key copied' }))}><Copy size={17} /></button></div>
                {api.mode === 'preview' && <p className="text-[12px] text-amber-700 dark:text-amber-300 mt-2">Preview mode: this key won’t work until the Supabase backend is connected.</p>}
              </div>
            ) : <button className="btn-dark" disabled={keyBusy} onClick={async () => { setKeyBusy(true); try { setKey(await api.rotateSaveKey()); } catch (e) { toast({ kind: 'err', text: (e as Error).message }); } setKeyBusy(false); }}>{keyBusy ? <Spinner /> : <KeyRound size={17} />} Create save key</button>}
            <p className="text-[12px] text-sub mt-2">Creating a new key turns off the old one. The key can only save products — it can’t read or delete anything.</p>
          </div>
        </div></div>
        <div className="px-4 py-4 flex gap-3"><Monitor size={20} className="shrink-0 mt-0.5" /><div><div className="font-medium">Desktop</div><p className="text-[14px] text-sub mt-1">Copy a product link, then use <Link className="underline" to="/add">Add product → Paste</Link>. You can also install BUYWISE from Chrome or Edge's address bar.</p></div></div>
      </Section>

      <Section id="notifications" title="Notifications">
        <Row label="Price changes" sub="Only when a store's page confirms a new price."><Toggle label="Price changes" checked={p.notify_price_changes} onChange={(v) => set({ notify_price_changes: v })} /></Row>
        <Row label="Budget alerts" sub="When you approach, reach or pass a budget."><Toggle label="Budget alerts" checked={p.notify_budget} onChange={(v) => set({ notify_budget: v })} /></Row>
        <Row label="Wishlist reminders" sub="A gentle nudge about things you saved a while ago."><Toggle label="Wishlist reminders" checked={p.notify_reminders} onChange={(v) => set({ notify_reminders: v })} /></Row>
      </Section>

      <Section title="Your data">
        <Row label="Export as CSV" sub={`${products.length} products`}><button className="btn-ghost min-h-[40px]" onClick={() => download('buywise-wishlist.csv', new Blob([toCsv(products, cols)], { type: 'text/csv;charset=utf-8' }))}><Download size={16} /> CSV</button></Row>
        <Row label="Export as PDF"><button className="btn-ghost min-h-[40px]" onClick={async () => download('buywise-wishlist.pdf', await toPdf(products, cols, p.full_name || p.email))}><Download size={16} /> PDF</button></Row>
        <Link to="/legal/privacy" className="block"><Row label="Privacy policy" /></Link>
        <Link to="/legal/terms" className="block"><Row label="Terms of service" /></Link>
      </Section>

      <Section title="Danger zone">
        <button onClick={async () => { await api.signOut(); nav('/welcome', { replace: true }); }} className="w-full text-left"><Row label="Log out" /></button>
        <button onClick={() => setDel(true)} className="w-full text-left text-red-600 dark:text-red-400"><Row label="Delete account" sub="Removes your products, collections, budgets and uploaded images." /></button>
      </Section>
      <p className="text-center text-[12px] text-sub my-10">BUYWISE is free. No ads, no subscriptions, and your wishlist is never sold.</p>

      <BudgetSheet open={budgetOpen} onClose={() => setBudgetOpen(false)} collectionId={null} current={overall?.amount} />
      <Sheet open={del} onClose={() => setDel(false)} title="Delete your account?">
        <p className="text-sub">This permanently deletes your account, {products.length} products, {cols.length} collections, budgets and every image you uploaded. It can’t be undone. Export your data first if you want a copy.</p>
        <label className="label mt-5" htmlFor="del-confirm">Type DELETE to confirm</label>
        <input id="del-confirm" className="field" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
        <button className="btn w-full mt-4 bg-red-600 text-white" disabled={confirm !== 'DELETE' || busy} onClick={async () => { setBusy(true); try { await api.deleteAccount(); nav('/welcome', { replace: true }); } catch (e) { toast({ kind: 'err', text: (e as Error).message }); setBusy(false); } }}>{busy && <Spinner />} Delete everything</button>
      </Sheet>
    </div>
  );
}
