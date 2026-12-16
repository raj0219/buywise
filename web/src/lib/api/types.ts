import type { Budget, Collection, Currency, ExchangeRateTable, Extraction, NewProduct, Product, Profile, SaveResult, ThemePref } from '../types';

export interface SessionUser { id: string; email: string; email_verified: boolean; full_name: string | null }

export interface PriceHistoryRow { id: string; product_id: string; price: string; currency: Currency; recorded_at: string; source: string }

export interface Api {
  mode: 'supabase' | 'preview';
  // auth
  getUser(): Promise<SessionUser | null>;
  onAuthChange(cb: (u: SessionUser | null, event?: string) => void): () => void;
  signUp(email: string, password: string, fullName: string): Promise<{ needsVerification: boolean }>;
  signIn(email: string, password: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  resendVerification(email: string): Promise<void>;
  // profile
  getProfile(): Promise<Profile>;
  updateProfile(patch: Partial<Profile>): Promise<Profile>;
  completeOnboarding(o: { currency: Currency; theme: ThemePref; budget: string | null }): Promise<void>;
  // collections
  listCollections(): Promise<Collection[]>;
  createCollection(c: { title: string; description?: string | null; cover_image?: string | null }): Promise<Collection>;
  updateCollection(id: string, patch: Partial<Collection>): Promise<Collection>;
  deleteCollection(id: string): Promise<void>;
  // products
  listProducts(): Promise<Product[]>;
  createProduct(p: NewProduct): Promise<SaveResult>;
  updateProduct(id: string, patch: Partial<Product>): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  reorderProducts(ids: string[]): Promise<void>;
  priceHistory(productId: string): Promise<PriceHistoryRow[]>;
  // budgets
  listBudgets(): Promise<Budget[]>;
  setBudget(collectionId: string | null, amount: string | null, currency: Currency): Promise<void>;
  // services
  rates(base: Currency): Promise<ExchangeRateTable | null>;
  extract(url: string): Promise<Extraction>;
  uploadImage(file: Blob, kind: 'product' | 'cover' | 'avatar'): Promise<string>;
  deleteAccount(): Promise<void>;
  /** Creates a new personal save key for the iPhone Shortcut (old key stops working). Returned once. */
  rotateSaveKey(): Promise<string>;
  functionsUrl: string | null;
}
