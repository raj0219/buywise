// Pure HTML → product extraction. No network, no Deno APIs (unit-tested in Node).
// Sources, in priority order: JSON-LD Product schema → retailer-specific markup →
// Open Graph / product meta tags → <title>. Nothing is ever guessed: a field is
// only filled when the page itself states it.
import { normalizeUrl, storeFromUrl } from './url.ts';

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'CAD', 'AUD', 'SGD', 'JPY', 'CHF'] as const;
export type Currency = (typeof CURRENCIES)[number];
const CATS = ['Fashion', 'Tech', 'Home', 'Lifestyle', 'Beauty', 'Travel', 'Other'] as const;
type Category = (typeof CATS)[number];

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

// ---------- small HTML helpers (regex-based, tolerant of messy markup) ----------
const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—', hellip: '…', reg: '®', trade: '™', copy: '©', rupee: '₹', euro: '€', pound: '£' };
export function decode(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeChar(parseInt(d, 10)))
    .replace(/&([a-z0-9#]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
}
const safeChar = (n: number) => (n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '');
const clean = (s: unknown, max = 300): string | null => {
  if (typeof s !== 'string') return null;
  const t = decode(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : null;
};

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tag))) out[m[1].toLowerCase()] = m[3] ?? m[4] ?? m[5] ?? '';
  return out;
}
function metaMap(html: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const key = (a.property || a.name || a.itemprop || '').toLowerCase();
    if (key && a.content != null && !map.has(key)) map.set(key, a.content);
  }
  return map;
}
function linkHref(html: string, rel: string): string | null {
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    if ((a.rel || '').toLowerCase().split(/\s+/).includes(rel) && a.href) return a.href;
  }
  return null;
}
function absolute(u: string | null | undefined, base: string): string | null {
  if (!u) return null;
  try {
    const abs = new URL(decode(u.trim()), base);
    return abs.protocol === 'https:' || abs.protocol === 'http:' ? abs.toString() : null;
  } catch { return null; }
}

// ---------- prices ----------
const SYM: [RegExp, Currency][] = [
  [/₹|rs\.?|inr/i, 'INR'], [/a\$|aud/i, 'AUD'], [/c\$|ca\$|cad/i, 'CAD'], [/s\$|sgd/i, 'SGD'], [/us\$|usd|\$/i, 'USD'],
  [/€|eur/i, 'EUR'], [/£|gbp/i, 'GBP'], [/aed|د\.إ/i, 'AED'], [/¥|jpy|円/i, 'JPY'], [/chf|fr\./i, 'CHF'],
];
export function toCurrency(c: unknown): Currency | null {
  if (typeof c !== 'string') return null;
  const u = c.trim().toUpperCase();
  return (CURRENCIES as readonly string[]).includes(u) ? (u as Currency) : null;
}
export function currencyFromText(s: string): Currency | null {
  for (const [re, c] of SYM) if (re.test(s)) return c;
  return null;
}
/** "₹1,29,900.00" → "129900.00"; "1.299,95 €" → "1299.95". Returns null if not a sane positive number. */
export function parsePrice(raw: unknown): string | null {
  if (typeof raw === 'number') return raw > 0 && isFinite(raw) ? String(raw) : null;
  if (typeof raw !== 'string') return null;
  const m = decode(raw).match(/\d[\d.,\s'’]*/);
  if (!m) return null;
  let s = m[0].replace(/[\s'’]/g, '').replace(/[.,]$/, '');
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc > -1 && ld > -1) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (lc > -1) s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
  // Only dots: "1.299.000" or "1.299" (3 trailing digits) are thousands separators; "12.99" is a decimal.
  else if (ld > -1 && ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s))) s = s.replace(/\./g, '');
  const n = Number(s);
  if (!isFinite(n) || n <= 0 || n > 1e9) return null;
  return s.replace(/^0+(?=\d)/, '');
}

// ---------- JSON-LD ----------
type Json = Record<string, unknown>;
function jsonLdBlocks(html: string): unknown[] {
  const out: unknown[] = [];
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    const body = m[1].trim().replace(/^<!--|-->$/g, '');
    try { out.push(JSON.parse(body)); } catch {
      try { out.push(JSON.parse(body.replace(/[\u0000-\u001f]+/g, ' '))); } catch { /* skip malformed */ }
    }
  }
  return out;
}
const isType = (o: Json, t: string) => { const ty = o['@type']; return Array.isArray(ty) ? ty.includes(t) : ty === t; };
function findProduct(node: unknown, depth = 0): Json | null {
  if (!node || typeof node !== 'object' || depth > 6) return null;
  if (Array.isArray(node)) { for (const n of node) { const r = findProduct(n, depth + 1); if (r) return r; } return null; }
  const o = node as Json;
  if (isType(o, 'Product') || isType(o, 'ProductGroup') || isType(o, 'IndividualProduct')) return o;
  for (const k of ['@graph', 'mainEntity', 'itemListElement', 'item']) { const r = findProduct(o[k], depth + 1); if (r) return r; }
  return null;
}
function firstImage(img: unknown): string | null {
  if (!img) return null;
  if (typeof img === 'string') return img;
  if (Array.isArray(img)) { for (const i of img) { const r = firstImage(i); if (r) return r; } return null; }
  const o = img as Json; return (typeof o.url === 'string' && o.url) || (typeof o.contentUrl === 'string' && o.contentUrl) || null;
}
function offerOf(p: Json): { price: string | null; currency: Currency | null; availability: string | null } {
  const raw = p.offers ?? (Array.isArray(p.hasVariant) ? (p.hasVariant[0] as Json)?.offers : undefined);
  const offers: Json[] = (Array.isArray(raw) ? raw : raw ? [raw] : []) as Json[];
  for (const o of offers) {
    if (!o || typeof o !== 'object') continue;
    const spec = (Array.isArray(o.priceSpecification) ? o.priceSpecification[0] : o.priceSpecification) as Json | undefined;
    const price = parsePrice(o.price ?? o.lowPrice ?? spec?.price);
    if (!price) continue;
    const currency = toCurrency(o.priceCurrency ?? spec?.priceCurrency);
    const av = typeof o.availability === 'string' ? o.availability.replace(/^https?:\/\/schema\.org\//i, '') : null;
    return { price, currency, availability: av };
  }
  return { price: null, currency: null, availability: null };
}

// ---------- retailer-specific (only where JSON-LD/OG is commonly missing) ----------
function amazon(html: string) {
  const title = clean(html.match(/id=["']productTitle["'][^>]*>([\s\S]*?)<\/span>/i)?.[1]);
  let image: string | null = null;
  const land = html.match(/<img\b[^>]*id=["']landingImage["'][^>]*>/i)?.[0];
  if (land) {
    const a = attrs(land);
    image = a['data-old-hires'] || null;
    if (!image && a['data-a-dynamic-image']) { try { image = Object.keys(JSON.parse(decode(a['data-a-dynamic-image'])))[0] || null; } catch { /* ignore */ } }
    image ||= a.src || null;
  }
  // Price: first .a-offscreen inside the core price block (displayed price, not list/MRP).
  const block = html.match(/id=["'](?:corePriceDisplay_desktop_feature_div|corePrice_feature_div|apex_desktop|corePrice_desktop)["'][\s\S]{0,4000}/i)?.[0] || '';
  const off = block.match(/class=["'][^"']*a-offscreen[^"']*["'][^>]*>([^<]+)</i)?.[1]
    || html.match(/class=["'][^"']*priceToPay[^"']*["'][\s\S]{0,400}?a-offscreen[^>]*>([^<]+)</i)?.[1];
  const price = off ? parsePrice(off) : null;
  const currency = off ? currencyFromText(off) : null;
  return { title, image, price, currency };
}
function myntra(html: string) {
  const m = html.match(/window\.__myx\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/i);
  if (!m) return null;
  try {
    const pdp = (JSON.parse(m[1]) as Json).pdpData as Json | undefined;
    if (!pdp) return null;
    const media = ((pdp.media as Json)?.albums as Json[] | undefined)?.[0]?.images as Json[] | undefined;
    const price = pdp.price as Json | undefined;
    return { title: clean(pdp.name), image: (media?.[0]?.imageURL as string) || (media?.[0]?.src as string) || null, price: parsePrice(price?.discounted ?? price?.mrp), currency: 'INR' as Currency };
  } catch { return null; }
}

// ---------- category (only from the page's own category/breadcrumb text) ----------
const CAT_WORDS: [Category, RegExp][] = [
  ['Tech', /electronic|computer|laptop|phone|mobile|tablet|camera|audio|headphone|gaming|tv|television|smartwatch|accessor(y|ies) .*tech/i],
  ['Beauty', /beauty|makeup|cosmetic|skin ?care|fragrance|perfume|hair ?care|grooming/i],
  ['Fashion', /cloth|apparel|fashion|shoe|footwear|sneaker|dress|shirt|jean|bag|handbag|jewel|watch|wear|men|women/i],
  ['Home', /home|furniture|kitchen|decor|bed|bath|lighting|garden|appliance/i],
  ['Travel', /travel|luggage|suitcase|backpack/i],
  ['Lifestyle', /sport|fitness|book|toy|outdoor|stationery|hobby|music/i],
];
function categoryFrom(text: string | null): Category | null {
  if (!text) return null;
  for (const [c, re] of CAT_WORDS) if (re.test(text)) return c;
  return null;
}
function breadcrumb(blocks: unknown[]): string | null {
  for (const b of blocks.flat()) {
    const list = (b as Json)?.['@type'] === 'BreadcrumbList' ? b as Json : ((b as Json)?.['@graph'] as Json[] | undefined)?.find((g) => g['@type'] === 'BreadcrumbList');
    const items = list?.itemListElement as Json[] | undefined;
    if (items?.length) return items.map((i) => (i.name as string) || ((i.item as Json)?.name as string) || '').join(' / ');
  }
  return null;
}

const BLOCKED_TITLE = /robot check|captcha|access denied|are you a human|attention required|just a moment|page not found|404|sign in|pardon our interruption/i;

export function extractFromHtml(html: string, pageUrl: string, requestedUrl = pageUrl): Extraction {
  const meta = metaMap(html);
  const blocks = jsonLdBlocks(html);
  const product = findProduct(blocks);
  const host = (() => { try { return new URL(pageUrl).hostname; } catch { return ''; } })();

  let title: string | null = null, image: string | null = null, price: string | null = null, currency: Currency | null = null;
  let description: string | null = null, availability: string | null = null, catText: string | null = null, brandStore: string | null = null;

  if (product) {
    title = clean(product.name);
    image = firstImage(product.image);
    ({ price, currency, availability } = offerOf(product));
    description = clean(product.description, 1000);
    catText = typeof product.category === 'string' ? product.category : null;
  }
  // Retailer specifics fill gaps
  if (/(^|\.)amazon\./.test(host)) {
    const a = amazon(html);
    title ||= a.title; image ||= a.image;
    if (!price && a.price) { price = a.price; currency = a.currency || currency; }
  } else if (/myntra\.com$/.test(host)) {
    const m = myntra(html);
    if (m) { title ||= m.title; image ||= m.image; if (!price && m.price) { price = m.price; currency = m.currency; } }
  }
  // Open Graph & product meta
  title ||= clean(meta.get('og:title') || meta.get('twitter:title'));
  image ||= meta.get('og:image:secure_url') || meta.get('og:image') || meta.get('twitter:image') || meta.get('image') || null;
  if (!price) {
    const p = parsePrice(meta.get('product:price:amount') || meta.get('og:price:amount') || meta.get('price'));
    if (p) { price = p; currency = toCurrency(meta.get('product:price:currency') || meta.get('og:price:currency') || meta.get('pricecurrency')) || currency; }
  }
  if (price && !currency) currency = toCurrency(meta.get('product:price:currency') || meta.get('og:price:currency'));
  description ||= clean(meta.get('og:description') || meta.get('description'), 1000);
  availability ||= meta.get('product:availability') || meta.get('og:availability') || null;
  brandStore = clean(meta.get('og:site_name'), 60);
  if (!title) title = clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]);

  // Reject bot-wall / error pages rather than saving their text as a product.
  const blocked = !!title && BLOCKED_TITLE.test(title) && !product;
  if (blocked) { title = null; image = null; price = null; currency = null; description = null; }
  // A price without a stated currency is not usable — never assume one.
  if (price && !currency) price = null;

  const canonical = absolute(linkHref(html, 'canonical') || meta.get('og:url'), pageUrl);
  const finalUrl = canonical || pageUrl;
  const img = absolute(image, pageUrl);
  const missing = [!title && 'title', !img && 'image', !price && 'price'].filter(Boolean) as string[];
  return {
    url: requestedUrl,
    canonical_url: canonical,
    normalized_url: normalizeUrl(finalUrl),
    title: title ? title.replace(/\s*[|–-]\s*(Buy|Shop)\b.*$/i, '').trim() : null,
    image_url: img,
    price, currency,
    store_name: storeFromUrl(pageUrl) || brandStore,
    description,
    category: categoryFrom(catText) || categoryFrom(breadcrumb(blocks)),
    availability: availability ? clean(availability, 40) : null,
    complete: missing.length === 0,
    missing,
    message: blocked
      ? 'This store blocked automatic reading. The link is saved — add the details yourself.'
      : missing.length ? `We couldn’t find the ${missing.join(', ')} on this page. Add ${missing.length > 1 ? 'them' : 'it'} below.` : null,
  };
}

export function failedExtraction(url: string, message: string): Extraction {
  let normalized = url; try { normalized = normalizeUrl(url); } catch { /* keep raw */ }
  return { url, canonical_url: null, normalized_url: normalized, title: null, image_url: null, price: null, currency: null, store_name: storeFromUrl(url), description: null, category: null, availability: null, complete: false, missing: ['title', 'image', 'price'], message };
}
