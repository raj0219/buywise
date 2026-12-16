/**
 * PREVIEW backend. Runs entirely in this browser (localStorage) so the app can be
 * tried without a Supabase project. Not used when VITE_SUPABASE_URL is set.
 * Product URL extraction is NOT simulated here — it needs the server.
 */
import type { Api, PriceHistoryRow, SessionUser } from './types';
import type { Budget, Collection, Extraction, Product, Profile } from '../types';
import { normalizeUrl, storeFromUrl } from '../url';
import { fetchPublicRates } from './rates';
import { blobToDataUrl } from '../image';

const K = 'bw_preview_v1';
interface DB {
  users: { id: string; email: string; pass: string; full_name: string }[];
  session: string | null;
  profiles: Profile[];
  collections: Collection[];
  products: Product[];
  budgets: Budget[];
  history: PriceHistoryRow[];
}
const empty = (): DB => ({ users: [], session: null, profiles: [], collections: [], products: [], budgets: [], history: [] });
let mem: DB | null = null;
function load(): DB {
  if (mem) return mem;
  try { const raw = localStorage.getItem(K); mem = raw ? { ...empty(), ...JSON.parse(raw) } : empty(); } catch { mem = empty(); }
  return mem!;
}
function save() {
  try { localStorage.setItem(K, JSON.stringify(mem)); } catch { /* quota or blocked storage: keep in memory */ }
}
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
async function hash(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bw:' + s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const listeners = new Set<(u: SessionUser | null, e?: string) => void>();
function me(): SessionUser | null {
  const db = load();
  const u = db.users.find((x) => x.id === db.session);
  return u ? { id: u.id, email: u.email, email_verified: true, full_name: u.full_name } : null;
}
function need(): string { const u = me(); if (!u) throw new Error('Not signed in'); return u.id; }
const emit = (e: string) => listeners.forEach((l) => l(me(), e));
const own = <T extends { user_id: string }>(rows: T[]) => { const id = need(); return rows.filter((r) => r.user_id === id); };

function ensureInbox(userId: string): Collection {
  const db = load();
  let inbox = db.collections.find((c) => c.user_id === userId && c.is_inbox);
  if (!inbox) {
    inbox = { id: uid(), user_id: userId, title: 'Inbox', description: 'Everything you share lands here first.', cover_image: null, is_inbox: true, created_at: now(), updated_at: now() };
    db.collections.push(inbox);
    const p = db.profiles.find((x) => x.id === userId);
    if (p && !p.default_collection_id) p.default_collection_id = inbox.id;
  }
  return inbox;
}

export const localApi: Api = {
  mode: 'preview',
  async getUser() { return me(); },
  onAuthChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
  async signUp(email, password, fullName) {
    const db = load();
    email = email.trim().toLowerCase();
    if (db.users.some((u) => u.email === email)) throw new Error('An account with this email already exists.');
    if (password.length < 8) throw new Error('Use at least 8 characters.');
    const id = uid();
    db.users.push({ id, email, pass: await hash(password), full_name: fullName });
    db.profiles.push({ id, email, full_name: fullName, avatar_url: null, preferred_currency: 'INR', theme_preference: 'system', default_collection_id: null, onboarding_completed: false, notify_price_changes: true, notify_reminders: false, notify_budget: true });
    db.session = id; save(); emit('SIGNED_IN');
    return { needsVerification: false };
  },
  async signIn(email, password) {
    const db = load();
    const u = db.users.find((x) => x.email === email.trim().toLowerCase());
    if (!u || u.pass !== (await hash(password))) throw new Error('Incorrect email or password.');
    db.session = u.id; save(); emit('SIGNED_IN');
  },
  async signInWithGoogle() { throw new Error('Google sign-in needs the Supabase backend. Use email in this preview.'); },
  async signOut() { const db = load(); db.session = null; save(); emit('SIGNED_OUT'); },
  async requestPasswordReset() { /* preview: no email service */ },
  async updatePassword(password) { const db = load(); const u = db.users.find((x) => x.id === need())!; u.pass = await hash(password); save(); },
  async resendVerification() {},

  async getProfile() { const id = need(); return load().profiles.find((p) => p.id === id)!; },
  async updateProfile(patch) {
    const id = need(); const p = load().profiles.find((x) => x.id === id)!;
    const { id: _i, email: _e, ...safe } = patch; void _i; void _e;
    Object.assign(p, safe); save(); return { ...p };
  },
  async completeOnboarding({ currency, theme, budget }) {
    const id = need(); const db = load();
    const p = db.profiles.find((x) => x.id === id)!;
    const inbox = ensureInbox(id);
    Object.assign(p, { preferred_currency: currency, theme_preference: theme, onboarding_completed: true, default_collection_id: p.default_collection_id || inbox.id });
    if (budget) await localApi.setBudget(null, budget, currency);
    save();
  },

  async listCollections() { return own(load().collections).map((c) => ({ ...c })); },
  async createCollection(c) {
    const row: Collection = { id: uid(), user_id: need(), title: c.title.trim(), description: c.description || null, cover_image: c.cover_image || null, is_inbox: false, created_at: now(), updated_at: now() };
    load().collections.push(row); save(); return row;
  },
  async updateCollection(id, patch) {
    const c = own(load().collections).find((x) => x.id === id); if (!c) throw new Error('Not found');
    Object.assign(c, { title: patch.title ?? c.title, description: patch.description ?? c.description, cover_image: patch.cover_image !== undefined ? patch.cover_image : c.cover_image, updated_at: now() });
    save(); return { ...c };
  },
  async deleteCollection(id) {
    const db = load(); const me_ = need();
    const c = db.collections.find((x) => x.id === id && x.user_id === me_); if (!c) return;
    if (c.is_inbox) throw new Error('Inbox can’t be deleted.');
    const inbox = ensureInbox(me_);
    db.products.forEach((p) => { if (p.collection_id === id) p.collection_id = inbox.id; });
    db.budgets = db.budgets.filter((b) => b.collection_id !== id);
    db.collections = db.collections.filter((x) => x !== c);
    const prof = db.profiles.find((x) => x.id === me_)!; if (prof.default_collection_id === id) prof.default_collection_id = inbox.id;
    save();
  },

  async listProducts() { return own(load().products).map((p) => ({ ...p })); },
  async createProduct(np) {
    const db = load(); const userId = need();
    const normalized = np.product_url ? normalizeUrl(np.product_url) : null;
    if (normalized) {
      const dup = db.products.find((p) => p.user_id === userId && p.normalized_url === normalized);
      if (dup) return { status: 'duplicate', product: { ...dup } };
    }
    const prof = db.profiles.find((x) => x.id === userId)!;
    const collection_id = np.collection_id || prof.default_collection_id || ensureInbox(userId).id;
    const maxOrder = Math.max(0, ...db.products.filter((p) => p.user_id === userId).map((p) => p.sort_order));
    const row: Product = {
      id: uid(), user_id: userId, collection_id, title: np.title.trim(), product_url: np.product_url || null, normalized_url: normalized,
      image_url: np.image_url || null, store_name: np.store_name || null, category: np.category || null, description: np.description || null,
      original_price: np.original_price || null, original_currency: np.original_currency || null, quantity: np.quantity || 1,
      shipping_cost: np.shipping_cost || null, shipping_currency: np.shipping_currency || null, estimated_tax: np.estimated_tax || null,
      tax_currency: np.tax_currency || null, status: np.status || 'want_to_buy', notes: np.notes || null, is_favourite: !!np.is_favourite,
      sort_order: maxOrder + 1, purchased_at: null, purchase_price: null, purchase_currency: null, created_at: now(), updated_at: now(),
    };
    db.products.push(row);
    if (row.original_price && row.original_currency) db.history.push({ id: uid(), product_id: row.id, price: row.original_price, currency: row.original_currency, recorded_at: now(), source: 'user' });
    save();
    return { status: 'saved', product: { ...row }, collection: db.collections.find((c) => c.id === collection_id) || null };
  },
  async updateProduct(id, patch) {
    const db = load(); const p = own(db.products).find((x) => x.id === id); if (!p) throw new Error('Not found');
    const { id: _a, user_id: _b, created_at: _c, ...safe } = patch; void _a; void _b; void _c;
    const priceChanged = (safe.original_price !== undefined && safe.original_price !== p.original_price) || (safe.original_currency !== undefined && safe.original_currency !== p.original_currency);
    if (safe.product_url !== undefined) safe.normalized_url = safe.product_url ? normalizeUrl(safe.product_url) : null;
    if (safe.normalized_url && db.products.some((x) => x.user_id === p.user_id && x.id !== id && x.normalized_url === safe.normalized_url)) throw new Error('Another saved product already uses this link.');
    Object.assign(p, safe, { updated_at: now() });
    if (priceChanged && p.original_price && p.original_currency) db.history.push({ id: uid(), product_id: id, price: p.original_price, currency: p.original_currency, recorded_at: now(), source: 'user' });
    save(); return { ...p };
  },
  async deleteProduct(id) { const db = load(); const u = need(); db.products = db.products.filter((p) => !(p.id === id && p.user_id === u)); db.history = db.history.filter((h) => h.product_id !== id); save(); },
  async reorderProducts(ids) { const db = load(); const u = need(); ids.forEach((id, i) => { const p = db.products.find((x) => x.id === id && x.user_id === u); if (p) p.sort_order = ids.length - i; }); save(); },
  async priceHistory(productId) { const p = own(load().products).find((x) => x.id === productId); if (!p) return []; return load().history.filter((h) => h.product_id === productId); },

  async listBudgets() { return own(load().budgets).map((b) => ({ ...b })); },
  async setBudget(collectionId, amount, currency) {
    const db = load(); const u = need();
    db.budgets = db.budgets.filter((b) => !(b.user_id === u && b.collection_id === collectionId));
    if (amount) db.budgets.push({ id: uid(), user_id: u, collection_id: collectionId, amount, currency });
    save();
  },

  async rates(base) {
    const ck = `bw_rates_${base}`;
    try { const c = JSON.parse(localStorage.getItem(ck) || 'null'); if (c && Date.now() - new Date(c.cached).getTime() < 6 * 3600e3) return c.table; } catch { /* ignore */ }
    const t = await fetchPublicRates(base);
    if (t) { try { localStorage.setItem(ck, JSON.stringify({ cached: now(), table: t })); } catch { /* ignore */ } }
    return t;
  },
  async extract(url): Promise<Extraction> {
    const normalized = normalizeUrl(url);
    return {
      url, canonical_url: null, normalized_url: normalized, title: null, image_url: null, price: null, currency: null,
      store_name: storeFromUrl(url), description: null, category: null, availability: null, complete: false,
      missing: ['title', 'image', 'price'],
      message: 'Automatic extraction runs on the BUYWISE server, which isn’t connected in this preview. The link is kept — add the details below.',
    };
  },
  async uploadImage(file) { return blobToDataUrl(file); },
  functionsUrl: null,
  async rotateSaveKey() { return 'bw_preview_' + crypto.randomUUID().replace(/-/g, ''); },
  async deleteAccount() {
    const db = load(); const u = need();
    db.products = db.products.filter((p) => p.user_id !== u);
    db.collections = db.collections.filter((p) => p.user_id !== u);
    db.budgets = db.budgets.filter((p) => p.user_id !== u);
    db.profiles = db.profiles.filter((p) => p.id !== u);
    db.users = db.users.filter((p) => p.id !== u);
    db.session = null; save(); emit('SIGNED_OUT');
  },
};

/** Preview-only helper: lets visitors explore with clearly-labelled sample items. */
export async function addPreviewSamples() {
  const { SAMPLES } = await import('./samples');
  const cols = await localApi.listCollections();
  const byName = new Map(cols.map((c) => [c.title, c.id]));
  for (const s of SAMPLES) {
    let cid = byName.get(s.collection);
    if (!cid) { const c = await localApi.createCollection({ title: s.collection, description: s.collectionDesc }); cid = c.id; byName.set(s.collection, cid); }
    await localApi.createProduct({ ...s.product, collection_id: cid, notes: 'Sample item (preview only)' });
  }
}
