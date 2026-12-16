import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { Wordmark, Spinner } from '../components/ui';
import { SAMPLES } from '../lib/api/samples';

function AuthFrame({ children, title, sub }: { children: ReactNode; title: string; sub?: string }) {
  return (
    <div className="min-h-[100dvh] grid lg:grid-cols-2">
      <div className="hidden lg:block relative overflow-hidden bg-muted">
        <Collage />
      </div>
      <div className="flex flex-col px-6 pt-safe pb-safe">
        <div className="h-16 flex items-center"><Link to="/welcome"><Wordmark className="text-[28px]" /></Link></div>
        <div className="flex-1 flex flex-col justify-center w-full max-w-sm mx-auto py-10 animate-rise">
          <h1 className="font-serif font-normal tracking-normal text-[40px] leading-[1.05]">{title}</h1>
          {sub && <p className="text-sub mt-2">{sub}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

function Collage() {
  const imgs = SAMPLES.map((s) => s.product.image_url!);
  return (
    <div className="absolute inset-0 p-6 columns-3 gap-4 opacity-95">
      {[...imgs, ...imgs].map((src, i) => <img key={i} src={src} alt="" className="w-full rounded-[22px] mb-4 shadow-soft" />)}
    </div>
  );
}

function ErrorText({ e }: { e: string | null }) { return e ? <p role="alert" className="text-[14px] text-red-600 dark:text-red-400 mt-3">{e}</p> : null; }

function GoogleButton() {
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button type="button" className="btn-ghost w-full" onClick={() => api.signInWithGoogle().catch((e) => setErr(e.message))}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
        Continue with Google
      </button>
      <ErrorText e={err} />
    </>
  );
}

const Divider = () => <div className="flex items-center gap-3 my-5 text-[12px] text-sub"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>;

export function Welcome() {
  return (
    <div className="min-h-[100dvh] flex flex-col pt-safe pb-safe">
      <div className="h-16 px-6 flex items-center justify-between">
        <Wordmark className="text-[28px]" />
        <Link to="/login" className="btn-text">Log in</Link>
      </div>
      <div className="flex-1 grid lg:grid-cols-2 gap-10 items-center px-6 max-w-6xl mx-auto w-full">
        <div className="animate-rise py-6">
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-sub">Collect what you love. Know what it costs.</p>
          <h1 className="font-serif font-normal tracking-normal text-[56px] sm:text-[76px] leading-[0.95] mt-4">Find it.<br />Save it.<br /><em className="italic">Love it later.</em></h1>
          <p className="text-sub text-lg mt-5 max-w-md">Save products from any store into beautiful collections, see what your wishlist is worth, and plan what to buy next.</p>
          <div className="flex flex-col sm:flex-row gap-3 mt-8">
            <Link to="/signup" className="btn-primary px-8">Create free account</Link>
            <Link to="/login" className="btn-ghost px-8">I have an account</Link>
          </div>
          <p className="text-[12px] text-sub mt-4">Free forever. No ads, no paid tiers.</p>
        </div>
        <div className="relative h-[420px] sm:h-[560px] overflow-hidden rounded-[32px] bg-muted">
          <Collage />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-muted to-transparent" />
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const nav = useNavigate();
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { await api.signIn(email, pw); nav('/home', { replace: true }); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <AuthFrame title="Welcome back." sub="Your wishlist missed you.">
      {api.mode === 'supabase' && <><GoogleButton /><Divider /></>}
      <form onSubmit={submit} className="space-y-3">
        <input className="field" type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="field" type="password" autoComplete="current-password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} required />
        <ErrorText e={err} />
        <button className="btn-dark w-full mt-2" disabled={busy}>{busy && <Spinner />} Log in</button>
      </form>
      <div className="flex justify-between mt-5 text-[14px]">
        <Link to="/forgot-password" className="text-sub hover:text-ink py-2">Forgot password?</Link>
        <Link to="/signup" className="font-semibold py-2">Create account</Link>
      </div>
    </AuthFrame>
  );
}

export function Signup() {
  const nav = useNavigate();
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      const r = await api.signUp(email, pw, name);
      nav(r.needsVerification ? `/verify-email?email=${encodeURIComponent(email)}` : '/onboarding', { replace: true });
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <AuthFrame title="Start your list." sub="One account, every device.">
      {api.mode === 'supabase' && <><GoogleButton /><Divider /></>}
      <form onSubmit={submit} className="space-y-3">
        <input className="field" autoComplete="name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className="field" type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="field" type="password" autoComplete="new-password" placeholder="Password (8+ characters)" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} required />
        <ErrorText e={err} />
        <button className="btn-primary w-full mt-2" disabled={busy}>{busy && <Spinner />} Create account</button>
      </form>
      <p className="text-[12px] text-sub mt-4">By continuing you agree to the <Link className="underline" to="/legal/terms">Terms</Link> and <Link className="underline" to="/legal/privacy">Privacy Policy</Link>.</p>
      <p className="mt-5 text-[14px]">Already have an account? <Link to="/login" className="font-semibold">Log in</Link></p>
    </AuthFrame>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState(''); const [sent, setSent] = useState(false); const [err, setErr] = useState<string | null>(null);
  return (
    <AuthFrame title="Reset password." sub="We'll email you a secure link.">
      {sent ? <p className="card p-5">If an account exists for <b>{email}</b>, a reset link is on its way.{api.mode === 'preview' && ' (Preview mode doesn’t send emails.)'}</p> : (
        <form onSubmit={async (e) => { e.preventDefault(); try { await api.requestPasswordReset(email); setSent(true); } catch (x) { setErr((x as Error).message); } }} className="space-y-3">
          <input className="field" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <ErrorText e={err} />
          <button className="btn-dark w-full">Send reset link</button>
        </form>
      )}
      <Link to="/login" className="inline-block mt-5 text-[14px] text-sub py-2">← Back to log in</Link>
    </AuthFrame>
  );
}

export function ResetPassword() {
  const nav = useNavigate();
  const [pw, setPw] = useState(''); const [err, setErr] = useState<string | null>(null);
  return (
    <AuthFrame title="New password." sub="Choose something you'll remember.">
      <form onSubmit={async (e) => { e.preventDefault(); try { await api.updatePassword(pw); nav('/home'); } catch (x) { setErr((x as Error).message); } }} className="space-y-3">
        <input className="field" type="password" autoComplete="new-password" minLength={8} placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} required />
        <ErrorText e={err} />
        <button className="btn-dark w-full">Update password</button>
      </form>
    </AuthFrame>
  );
}

export function VerifyEmail() {
  const [q] = useSearchParams(); const email = q.get('email') || '';
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <AuthFrame title="Check your inbox." sub={email ? `We sent a verification link to ${email}.` : 'Your email is verified once you open the link we sent.'}>
      <div className="space-y-3">
        {email && <button className="btn-ghost w-full" onClick={() => api.resendVerification(email).then(() => setMsg('Sent again.')).catch((e) => setMsg(e.message))}>Resend email</button>}
        <Link to="/login" className="btn-dark w-full">Continue to log in</Link>
        {msg && <p className="text-sub text-sm">{msg}</p>}
      </div>
    </AuthFrame>
  );
}
