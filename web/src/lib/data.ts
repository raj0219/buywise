import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { api } from './api';
import type { Currency, NewProduct, Product, Profile } from './types';
import { convert, isActive, sum } from './money';
import { useAuth } from './auth';

export function useProfile() {
  const { user } = useAuth();
  return useQuery({ queryKey: ['profile', user?.id], queryFn: api.getProfile, enabled: !!user });
}
export function useCollections() {
  const { user } = useAuth();
  return useQuery({ queryKey: ['collections', user?.id], queryFn: api.listCollections, enabled: !!user });
}
export function useProducts() {
  const { user } = useAuth();
  return useQuery({ queryKey: ['products', user?.id], queryFn: api.listProducts, enabled: !!user });
}
export function useBudgets() {
  const { user } = useAuth();
  return useQuery({ queryKey: ['budgets', user?.id], queryFn: api.listBudgets, enabled: !!user });
}
export function useRates(base: Currency | undefined) {
  return useQuery({ queryKey: ['rates', base], queryFn: () => api.rates(base!), enabled: !!base, staleTime: 3 * 3600e3, retry: 1 });
}
export function usePrefCurrency(): Currency { return useProfile().data?.preferred_currency || 'INR'; }

export function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: string[]) => keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
}

export function useSaveProduct() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (p: NewProduct) => api.createProduct(p), onSuccess: () => inv('products', 'collections') });
}
export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Product> }) => api.updateProduct(id, patch),
    onMutate: async ({ id, patch }) => {
      // optimistic for snappy favourite/status toggles
      const keys = qc.getQueriesData<Product[]>({ queryKey: ['products'] });
      keys.forEach(([k, v]) => v && qc.setQueryData(k, v.map((p) => (p.id === id ? { ...p, ...patch } : p))));
      return { keys };
    },
    onError: (_e, _v, ctx) => ctx?.keys.forEach(([k, v]) => qc.setQueryData(k, v)),
    onSettled: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}
export function useUpdateProfile() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (p: Partial<Profile>) => api.updateProfile(p), onSuccess: () => inv('profile') });
}

/** Everything the money UI needs, in the user's preferred currency. */
export function useMoney() {
  const cur = usePrefCurrency();
  const rates = useRates(cur);
  const table = rates.data ?? null;
  return useMemo(() => ({
    cur, table, ratesLoading: rates.isLoading, ratesFailed: !rates.isLoading && !table,
    totals: (ps: Product[]) => sum(ps.filter(isActive), cur, table),
    conv: (amt: string, from: Currency) => convert(amt, from, cur, table),
  }), [cur, table, rates.isLoading]);
}
