import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type { SessionUser } from './api/types';

const Ctx = createContext<{ user: SessionUser | null; loading: boolean }>({ user: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();
  useEffect(() => {
    api.getUser().then((u) => { setUser(u); setLoading(false); });
    return api.onAuthChange((u, event) => {
      setUser((prev) => {
        // Never let one account's cached data leak into another session.
        if (event === 'SIGNED_OUT' || (prev && u && prev.id !== u.id)) {
          qc.clear();
          navigator.serviceWorker?.controller?.postMessage({ type: 'CLEAR_USER_CACHE' });
        }
        return u;
      });
    });
  }, [qc]);
  return <Ctx.Provider value={{ user, loading }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
