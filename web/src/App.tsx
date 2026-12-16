import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { BrowserRouter, HashRouter, MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './lib/auth';
import { useProfile } from './lib/data';
import { applyTheme } from './lib/theme';
import { ToastProvider, Spinner } from './components/ui';
import Shell from './components/Shell';
import Home from './pages/Home';
import { Welcome, Login, Signup, ForgotPassword, ResetPassword, VerifyEmail } from './pages/auth';
import { api } from './lib/api';

const Add = lazy(() => import('./pages/Add'));
const Product = lazy(() => import('./pages/Product'));
const Insights = lazy(() => import('./pages/Insights'));
const Search = lazy(() => import('./pages/Search'));
const Profile = lazy(() => import('./pages/Profile'));
const Settings = lazy(() => import('./pages/Settings'));
const Guide = lazy(() => import('./pages/Guide'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const CollectionsPage = lazy(() => import('./pages/Collections').then((m) => ({ default: m.CollectionsPage })));
const CollectionDetail = lazy(() => import('./pages/Collections').then((m) => ({ default: m.CollectionDetail })));
const ShareTarget = lazy(() => import('./pages/misc').then((m) => ({ default: m.ShareTarget })));
const Legal = lazy(() => import('./pages/misc').then((m) => ({ default: m.Legal })));

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: true, retry: 1, networkMode: 'offlineFirst' } } });

const Loading = () => <div className="min-h-[60vh] grid place-items-center text-sub"><Spinner className="w-6 h-6" /></div>;

function RequireAuth({ children, allowOnboarding }: { children: ReactNode; allowOnboarding?: boolean }) {
  const { user, loading } = useAuth(); const loc = useLocation();
  const { data: profile, isLoading } = useProfile();
  useEffect(() => { if (profile) applyTheme(profile.theme_preference); }, [profile]);
  if (loading || (user && isLoading)) return <Loading />;
  if (!user) return <Navigate to={`/welcome${loc.pathname.startsWith('/share-target') ? `?next=${encodeURIComponent(loc.pathname + loc.search)}` : ''}`} replace state={{ from: loc }} />;
  if (profile && !profile.onboarding_completed && !allowOnboarding) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}
function PublicOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (user) { const next = new URLSearchParams(location.search).get('next'); return <Navigate to={next && next.startsWith('/') ? next : '/home'} replace />; }
  return <>{children}</>;
}

export default function App() {
  // Hosted single-file preview runs inside a sandboxed frame: keep routing in memory.
  const Router = import.meta.env.MODE === 'preview-single' ? MemoryRouter : import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;
  void api;
  return (
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <ToastProvider>
          <Router>
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route path="/welcome" element={<PublicOnly><Welcome /></PublicOnly>} />
                <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
                <Route path="/signup" element={<PublicOnly><Signup /></PublicOnly>} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/legal/:doc" element={<Legal />} />
                <Route path="/onboarding" element={<RequireAuth allowOnboarding><Onboarding /></RequireAuth>} />
                <Route path="/share-target" element={<RequireAuth><ShareTarget /></RequireAuth>} />
                <Route element={<RequireAuth><Shell /></RequireAuth>}>
                  <Route path="/home" element={<Home />} />
                  <Route path="/collections" element={<CollectionsPage />} />
                  <Route path="/collections/:id" element={<CollectionDetail />} />
                  <Route path="/product/:id" element={<Product />} />
                  <Route path="/add" element={<Add />} />
                  <Route path="/insights" element={<Insights />} />
                  <Route path="/search" element={<Search />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/guide" element={<Guide />} />
                </Route>
                <Route path="*" element={<Navigate to="/home" replace />} />
              </Routes>
            </Suspense>
          </Router>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
