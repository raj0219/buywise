import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { Home, LayoutGrid, Plus, PieChart, User, Search, Bell } from 'lucide-react';
import { Wordmark, Img } from './ui';
import { useProfile } from '../lib/data';
import { api } from '../lib/api';

const NAV = [
  { to: '/home', label: 'Home', icon: Home },
  { to: '/collections', label: 'Collections', icon: LayoutGrid },
  { to: '/add', label: 'Add', icon: Plus, primary: true },
  { to: '/insights', label: 'Insights', icon: PieChart },
  { to: '/profile', label: 'Profile', icon: User },
];

export function Avatar({ size = 36 }: { size?: number }) {
  const { data: p } = useProfile();
  const initial = (p?.full_name || p?.email || '?').charAt(0).toUpperCase();
  return (
    <span className="inline-grid place-items-center rounded-full overflow-hidden bg-ink text-bg font-display font-bold" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      <Img src={p?.avatar_url} alt="" className="w-full h-full object-cover" fallback={<span>{initial}</span>} />
    </span>
  );
}

export function TopBar() {
  const nav = useNavigate();
  return (
    <header className="sticky top-0 z-30 bg-bg/85 backdrop-blur-xl pt-safe lg:hidden">
      <div className="flex items-center justify-between h-14 px-4">
        <Link to="/home" aria-label="BUYWISE home"><Wordmark className="text-[26px]" /></Link>
        <div className="flex items-center">
          <button className="icon-btn" aria-label="Search" onClick={() => nav('/search')}><Search size={21} /></button>
          <button className="icon-btn" aria-label="Notifications" onClick={() => nav('/settings#notifications')}><Bell size={21} /></button>
          <Link to="/profile" className="ml-1" aria-label="Profile"><Avatar size={34} /></Link>
        </div>
      </div>
    </header>
  );
}

export default function Shell() {
  return (
    <div className="min-h-[100dvh] lg:flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-[248px] shrink-0 h-screen sticky top-0 px-5 py-7 border-r border-line">
        <Link to="/home" className="px-3"><Wordmark className="text-[30px]" /></Link>
        <Link to="/add" className="btn-primary mt-8 w-full"><Plus size={18} strokeWidth={2.5} /> Add product</Link>
        <nav className="mt-6 flex flex-col gap-1">
          {[NAV[0], NAV[1], { to: '/search', label: 'Search', icon: Search }, NAV[3], NAV[4]].map(({ to, label, icon: I }) => (
            <NavLink key={to} to={to} className={({ isActive }) => clsx('flex items-center gap-3 min-h-[44px] px-3 rounded-2xl text-[15px] font-medium transition', isActive ? 'bg-card shadow-soft text-ink' : 'text-sub hover:text-ink hover:bg-muted')}>
              <I size={19} /> {label}
            </NavLink>
          ))}
        </nav>
        <Link to="/guide" className="mt-3 flex items-center gap-3 min-h-[44px] px-3 rounded-2xl text-[15px] font-medium text-sub hover:text-ink hover:bg-muted">How it works</Link>
        <div className="mt-auto px-3 text-[12px] text-sub leading-relaxed">
          Collect what you love.<br />Know what it costs.
          {api.mode === 'preview' && <div className="mt-3 inline-block px-2 py-1 rounded-md bg-muted text-[11px]">Preview mode · data stays in this browser</div>}
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <TopBar />
        <main className="pb-[calc(104px+var(--sab))] lg:pb-12"><Outlet /></main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-bg/90 backdrop-blur-xl border-t border-line pb-safe" aria-label="Main">
        <div className="grid grid-cols-5 items-center h-[68px] max-w-lg mx-auto">
          {NAV.map(({ to, label, icon: I, primary }) => primary ? (
            <NavLink key={to} to={to} aria-label="Add product" className="justify-self-center -mt-6 w-[60px] h-[60px] rounded-full bg-lime text-[#171914] grid place-items-center shadow-lift ring-[6px] ring-bg active:scale-95 transition">
              <Plus size={28} strokeWidth={2.4} />
            </NavLink>
          ) : (
            <NavLink key={to} to={to} className={({ isActive }) => clsx('flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10.5px] font-semibold transition', isActive ? 'text-ink' : 'text-sub')}>
              {({ isActive }) => <><I size={22} strokeWidth={isActive ? 2.3 : 1.8} />{label}</>}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
