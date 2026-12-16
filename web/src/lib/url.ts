// Shared URL logic. Mirrored in supabase/functions/_shared/url.ts — keep in sync.
const TRACKING = [
  /^utm_/i, /^fbclid$/i, /^gclid$/i, /^gbraid$/i, /^wbraid$/i, /^mc_[ce]id$/i, /^igshid$/i, /^ref$/i, /^ref_$/i,
  /^tag$/i, /^psc$/i, /^th$/i, /^smid$/i, /^spLa$/i, /^sp_csd$/i, /^pd_rd_.*/i, /^pf_rd_.*/i, /^qid$/i, /^sr$/i,
  /^keywords$/i, /^crid$/i, /^sprefix$/i, /^content-id$/i, /^dib.*/i, /^linkCode$/i, /^linkId$/i, /^_encoding$/i,
  /^affid$/i, /^affExtParam\d*$/i, /^cmpid$/i, /^cid$/i, /^srsltid$/i, /^si$/i, /^s$/i, /^share_id$/i, /^_branch.*/i,
];

export function extractUrls(text: string): string[] {
  const m = text.match(/https?:\/\/[^\s<>"'`]+/gi) || [];
  return [...new Set(m.map((u) => u.replace(/[),.;!?\]]+$/, '')))];
}

export function isHttpUrl(s: string): boolean {
  try { const u = new URL(s); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; }
}

/** Canonical form for duplicate detection. */
export function normalizeUrl(input: string): string {
  const u = new URL(input.trim());
  u.protocol = 'https:';
  u.hostname = u.hostname.toLowerCase().replace(/^(www\.|m\.|mobile\.)/, '');
  u.hash = '';
  u.port = '';
  const host = u.hostname;

  // Amazon: everything collapses to /dp/ASIN
  if (/(^|\.)amazon\.[a-z.]+$/.test(host) || host === 'amzn.in' || host === 'amzn.to') {
    const asin = u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/asin)\/([A-Z0-9]{10})/i);
    if (asin) return `https://${host}/dp/${asin[1].toUpperCase()}`;
  }
  // Flipkart: keep pid only
  if (host.endsWith('flipkart.com')) {
    const pid = u.searchParams.get('pid');
    const path = u.pathname.replace(/\/+$/, '');
    return pid ? `https://${host}${path}?pid=${pid}` : `https://${host}${path}`;
  }

  const keep = [...u.searchParams.entries()].filter(([k]) => !TRACKING.some((r) => r.test(k)));
  keep.sort(([a], [b]) => a.localeCompare(b));
  const qs = new URLSearchParams(keep).toString();
  const path = u.pathname.replace(/\/+$/, '') || '/';
  return `https://${host}${path === '/' ? '' : path}${qs ? `?${qs}` : ''}`;
}

export function storeFromUrl(input: string): string | null {
  try {
    const host = new URL(input).hostname.replace(/^(www\.|m\.|mobile\.|store\.|shop\.)/, '');
    const known: Record<string, string> = {
      'amazon.in': 'Amazon', 'amazon.com': 'Amazon', 'amazon.co.uk': 'Amazon', 'amazon.de': 'Amazon', 'amazon.ae': 'Amazon',
      'flipkart.com': 'Flipkart', 'myntra.com': 'Myntra', 'nike.com': 'Nike', 'zara.com': 'Zara', 'apple.com': 'Apple',
      'ajio.com': 'AJIO', 'nykaa.com': 'Nykaa', 'ikea.com': 'IKEA', 'hm.com': 'H&M', 'uniqlo.com': 'Uniqlo',
      'adidas.com': 'Adidas', 'adidas.co.in': 'Adidas', 'bestbuy.com': 'Best Buy', 'target.com': 'Target', 'etsy.com': 'Etsy',
    };
    if (known[host]) return known[host];
    const parts = host.split('.');
    const base = parts.length > 2 && parts[parts.length - 2].length <= 3 ? parts[parts.length - 3] : parts[parts.length - 2];
    return base ? base.charAt(0).toUpperCase() + base.slice(1) : null;
  } catch { return null; }
}
