export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'CAD', 'AUD', 'SGD', 'JPY', 'CHF'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const CATEGORIES = ['Fashion', 'Tech', 'Home', 'Lifestyle', 'Beauty', 'Travel', 'Other'] as const;
export type Category = (typeof CATEGORIES)[number];

export type ProductStatus = 'want_to_buy' | 'planned' | 'purchased' | 'removed';
export type ThemePref = 'light' | 'dark' | 'system';

export interface Profile {
  id: string;
  full_name: string | null;
  email: string;
  avatar_url: string | null;
  preferred_currency: Currency;
  theme_preference: ThemePref;
  default_collection_id: string | null;
  onboarding_completed: boolean;
  notify_price_changes: boolean;
  notify_reminders: boolean;
  notify_budget: boolean;
}

export interface Collection {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  cover_image: string | null;
  is_inbox: boolean;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  user_id: string;
  collection_id: string | null;
  title: string;
  product_url: string | null;
  normalized_url: string | null;
  image_url: string | null;
  store_name: string | null;
  category: Category | null;
  description: string | null;
  original_price: string | null; // decimal as string — never float
  original_currency: Currency | null;
  quantity: number;
  shipping_cost: string | null;
  shipping_currency: Currency | null;
  estimated_tax: string | null;
  tax_currency: Currency | null;
  status: ProductStatus;
  notes: string | null;
  is_favourite: boolean;
  sort_order: number;
  purchased_at: string | null;
  purchase_price: string | null;
  purchase_currency: Currency | null;
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  collection_id: string | null;
  amount: string;
  currency: Currency;
}

export interface ExchangeRateTable {
  base: Currency;
  rates: Partial<Record<Currency, string>>;
  provider: string;
  fetched_at: string; // ISO
}

export interface Extraction {
  url: string;
  canonical_url: string | null;
  normalized_url: string;
  title: string | null;
  image_url: string | null;
  price: string | null;
  currency: Currency | null;
  store_name: string | null;
  description: string | null;
  category: Category | null;
  availability: string | null;
  complete: boolean;
  missing: string[];
  message: string | null;
}

export type NewProduct = Partial<Omit<Product, 'id' | 'user_id' | 'created_at' | 'updated_at'>> & { title: string };

export type SaveResult =
  | { status: 'saved'; product: Product; collection: Collection | null }
  | { status: 'duplicate'; product: Product };
