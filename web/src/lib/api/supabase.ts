import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { Api, SessionUser } from './types';
import type { Collection, Extraction, Product, SaveResult } from '../types';
import { normalizeUrl } from '../url';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string;
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

let sb: SupabaseClient;
const client = () => (sb ??= createClient(URL_, ANON, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }));

const toUser = (u: User | null | undefined): SessionUser | null =>
  u ? { id: u.id, email: u.email || '', email_verified: !!u.email_confirmed_at, full_name: (u.user_metadata?.full_name as string) || null } : null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ok(r: { data: any; error: { message: string; code?: string } | null }): any {
  if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code });
  return r.data;
}
async function uidOrThrow() {
  const { data } = await client().auth.getUser();
  if (!data.user) throw new Error('Not signed in');
  return data.user.id;
}
async function fn<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try { const j = await (error as { context?: Response }).context?.json(); if (j?.error) msg = j.error; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return data as T;
}

// Columns the client may write. user_id is set by DB default (auth.uid()) and enforced by RLS.
const PRODUCT_WRITABLE: (keyof Product)[] = ['collection_id', 'title', 'product_url', 'image_url', 'store_name', 'category', 'description', 'original_price', 'original_currency', 'quantity', 'shipping_cost', 'shipping_currency', 'estimated_tax', 'tax_currency', 'status', 'notes', 'is_favourite', 'sort_order', 'purchased_at', 'purchase_price', 'purchase_currency'];
const pickW = (o: Partial<Product>) => Object.fromEntries(Object.entries(o).filter(([k]) => PRODUCT_WRITABLE.includes(k as keyof Product)));

export const supabaseApi: Api = {
  mode: 'supabase',
  functionsUrl: `${URL_}/functions/v1`,
  async getUser() { const { data } = await client().auth.getSession(); return toUser(data.session?.user); },
  onAuthChange(cb) { const { data } = client().auth.onAuthStateChange((e, s) => cb(toUser(s?.user), e)); return () => data.subscription.unsubscribe(); },
  async signUp(email, password, fullName) {
    const r = ok(await client().auth.signUp({ email, password, options: { data: { full_name: fullName }, emailRedirectTo: `${location.origin}/verify-email` } }));
    return { needsVerification: !r.session };
  },
  async signIn(email, password) { ok(await client().auth.signInWithPassword({ email, password })); },
  async signInWithGoogle() { ok(await client().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/home` } })); },
  async signOut() { await client().auth.signOut(); },
  async requestPasswordReset(email) { ok(await client().auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset-password` })); },
  async updatePassword(password) { ok(await client().auth.updateUser({ password })); },
  async resendVerification(email) { ok(await client().auth.resend({ type: 'signup', email })); },

  async getProfile() { return ok(await client().from('profiles').select('*').single()); },
  async updateProfile(patch) {
    const { id: _i, email: _e, onboarding_completed: _o, ...safe } = patch; void _i; void _e; void _o;
    return ok(await client().from('profiles').update(safe).eq('id', await uidOrThrow()).select('*').single());
  },
  async completeOnboarding({ currency, theme, budget }) {
    ok(await client().rpc('complete_onboarding', { p_currency: currency, p_theme: theme, p_budget: budget }));
  },

  async listCollections() { return ok(await client().from('collections').select('*').order('created_at')); },
  async createCollection(c) { return ok(await client().from('collections').insert({ title: c.title.trim(), description: c.description ?? null, cover_image: c.cover_image ?? null }).select('*').single()); },
  async updateCollection(id, patch) {
    const { title, description, cover_image } = patch;
    return ok(await client().from('collections').update({ title, description, cover_image }).eq('id', id).select('*').single());
  },
  async deleteCollection(id) { ok(await client().rpc('delete_collection', { p_collection_id: id })); },

  async listProducts() {
    // Page through in chunks so very large wishlists don't hit row limits.
    const all: Product[] = [];
    for (let from = 0; ; from += 1000) {
      const rows = ok(await client().from('products').select('*').order('created_at', { ascending: false }).range(from, from + 999)) as Product[];
      all.push(...rows);
      if (rows.length < 1000) break;
    }
    return all;
  },
  async createProduct(np): Promise<SaveResult> {
    const normalized = np.product_url ? normalizeUrl(np.product_url) : null;
    const res = await client().from('products').insert({ ...pickW(np as Partial<Product>), normalized_url: normalized }).select('*').single();
    if (res.error?.code === '23505' && normalized) {
      const existing = ok(await client().from('products').select('*').eq('normalized_url', normalized).single());
      return { status: 'duplicate', product: existing };
    }
    const product = ok(res) as Product;
    const collection = product.collection_id ? (ok(await client().from('collections').select('*').eq('id', product.collection_id).single()) as Collection) : null;
    return { status: 'saved', product, collection };
  },
  async updateProduct(id, patch) {
    const body: Record<string, unknown> = pickW(patch);
    if (patch.product_url !== undefined) body.normalized_url = patch.product_url ? normalizeUrl(patch.product_url) : null;
    const r = await client().from('products').update(body).eq('id', id).select('*').single();
    if (r.error?.code === '23505') throw new Error('Another saved product already uses this link.');
    return ok(r);
  },
  async deleteProduct(id) { ok(await client().from('products').delete().eq('id', id)); },
  async reorderProducts(ids) { ok(await client().rpc('reorder_products', { p_ids: ids })); },
  async priceHistory(productId) { return ok(await client().from('price_history').select('*').eq('product_id', productId).order('recorded_at')); },

  async listBudgets() { return ok(await client().from('budgets').select('*')); },
  async setBudget(collectionId, amount, currency) { ok(await client().rpc('set_budget', { p_collection_id: collectionId, p_amount: amount, p_currency: currency })); },

  async rates(base) {
    try { return await fn('exchange-rates', { base }); } catch { return null; }
  },
  async extract(url) { return fn<Extraction>('extract-product', { url }); },
  async uploadImage(file, kind) {
    const uid = await uidOrThrow();
    const path = `${uid}/${kind}/${crypto.randomUUID()}.jpg`;
    ok(await client().storage.from('user-images').upload(path, file, { contentType: file.type || 'image/jpeg', upsert: false }));
    // Bucket is private: store a storage reference and sign on read.
    return `storage://user-images/${path}`;
  },
  async deleteAccount() { await fn('delete-account', { confirm: 'DELETE' }); await client().auth.signOut(); },
  async rotateSaveKey() { const r = await fn<{ key: string }>('save-key', {}); return r.key; },
};

/** Resolve `storage://bucket/path` references into short-lived signed URLs (cached). */
const signed = new Map<string, { url: string; exp: number }>();
export async function resolveStorageUrl(ref: string): Promise<string> {
  if (!ref.startsWith('storage://')) return ref;
  const hit = signed.get(ref);
  if (hit && hit.exp > Date.now()) return hit.url;
  const [, , bucket, ...rest] = ref.split('/');
  const { data } = await client().storage.from(bucket).createSignedUrl(rest.join('/'), 3600);
  const url = data?.signedUrl || '';
  signed.set(ref, { url, exp: Date.now() + 50 * 60e3 });
  return url;
}
