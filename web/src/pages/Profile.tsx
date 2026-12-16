import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Settings as Cog, LogOut, Camera } from 'lucide-react';
import { useCollections, useMoney, useProducts, useProfile, useUpdateProfile } from '../lib/data';
import { api } from '../lib/api';
import { format, isActive } from '../lib/money';
import { Img, Spinner, useToast } from '../components/ui';
import { Avatar } from '../components/Shell';
import { downscale } from '../lib/image';

export default function Profile() {
  const { data: p } = useProfile(); const { data: products = [] } = useProducts(); const { data: cols = [] } = useCollections();
  const money = useMoney(); const upd = useUpdateProfile(); const toast = useToast(); const nav = useNavigate();
  const [up, setUp] = useState(false);
  const purchased = useMemo(() => products.filter((x) => x.status === 'purchased').sort((a, b) => (b.purchased_at || '').localeCompare(a.purchased_at || '')), [products]);
  const active = products.filter(isActive);
  const t = money.totals(active);
  return (
    <div className="px-4 sm:px-6 max-w-2xl mx-auto pt-6 lg:pt-12">
      <div className="flex items-center gap-5">
        <label className="relative cursor-pointer">
          <Avatar size={84} />
          <span className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-lime text-[#171914] grid place-items-center ring-4 ring-bg">{up ? <Spinner /> : <Camera size={16} />}</span>
          <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setUp(true); try { const url = await api.uploadImage(await downscale(f, 512), 'avatar'); await upd.mutateAsync({ avatar_url: url }); } catch (x) { toast({ kind: 'err', text: (x as Error).message }); } setUp(false); }} />
        </label>
        <div className="min-w-0">
          <h1 className="text-[26px] font-bold truncate">{p?.full_name || 'Your profile'}</h1>
          <p className="text-sub truncate">{p?.email}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3 mt-8">
        {[[String(active.length), 'Wishlist'], [String(cols.length), 'Collections'], [String(purchased.length), 'Purchased']].map(([n, l]) => (
          <div key={l} className="card p-4 text-center"><div className="num font-display font-extrabold text-[24px]">{n}</div><div className="text-[12px] text-sub">{l}</div></div>
        ))}
      </div>
      <p className="text-center text-sub text-[13px] mt-3 num">Active wishlist value · {format(t.confirmed, money.cur, { compact: true })}</p>

      <section className="mt-10">
        <h2 className="text-[17px] font-bold mb-3">Purchase history</h2>
        {purchased.length === 0 ? <p className="text-sub text-[14px]">Items you mark as purchased show up here.</p> : (
          <ul className="card divide-y divide-line overflow-hidden">
            {purchased.slice(0, 30).map((x) => (
              <li key={x.id}><Link to={`/product/${x.id}`} className="flex items-center gap-3 p-3 hover:bg-muted">
                <Img src={x.image_url} alt="" className="w-12 h-12 rounded-xl object-cover" fallback={<div className="w-12 h-12 rounded-xl bg-muted" />} />
                <div className="flex-1 min-w-0"><div className="text-[14px] font-medium truncate">{x.title}</div><div className="text-[12px] text-sub">{x.purchased_at ? new Date(x.purchased_at).toLocaleDateString() : ''}</div></div>
                <div className="num text-[14px] font-semibold">{x.purchase_price && x.purchase_currency ? format(x.purchase_price, x.purchase_currency) : '—'}</div>
              </Link></li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10 card divide-y divide-line overflow-hidden">
        <Link to="/settings" className="flex items-center gap-3 min-h-[56px] px-4 hover:bg-muted"><Cog size={19} /><span className="flex-1 font-medium">Settings</span><ChevronRight size={18} className="text-sub" /></Link>
        <Link to="/guide" className="flex items-center gap-3 min-h-[56px] px-4 hover:bg-muted"><span className="w-[19px] h-[19px] rounded-full border-2 border-ink grid place-items-center text-[11px] font-bold">?</span><span className="flex-1 font-medium">How to use BUYWISE</span><ChevronRight size={18} className="text-sub" /></Link>
        <Link to="/settings#share" className="flex items-center gap-3 min-h-[56px] px-4 hover:bg-muted"><span className="w-[19px] h-[19px] rounded-full bg-lime" /><span className="flex-1 font-medium">Share to BUYWISE from other apps</span><ChevronRight size={18} className="text-sub" /></Link>
        <button onClick={async () => { await api.signOut(); nav('/welcome', { replace: true }); }} className="flex w-full items-center gap-3 min-h-[56px] px-4 hover:bg-muted text-left"><LogOut size={19} /><span className="flex-1 font-medium">Log out</span></button>
      </section>
      <div className="h-10" />
    </div>
  );
}
