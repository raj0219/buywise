// Server-side page fetch with SSRF protection. Runs in Supabase Edge (Deno).
const MAX_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 9000;
const MAX_REDIRECTS = 5;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';

export class FetchBlocked extends Error {}

function ipv4Private(ip: string): boolean {
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some((n) => isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}
function ipv6Private(ip: string): boolean {
  const s = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (s === '::' || s === '::1') return true;
  const v4 = s.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/); if (v4) return ipv4Private(v4[1]);
  return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(s) || s.startsWith('64:ff9b') || s.startsWith('2001:db8');
}
const isIp = (h: string) => /^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(':');

async function assertPublic(u: URL) {
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new FetchBlocked('Only http(s) links are supported.');
  if (u.username || u.password) throw new FetchBlocked('Links with credentials are not allowed.');
  if (u.port && !['80', '443'].includes(u.port)) throw new FetchBlocked('That port is not allowed.');
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || /\.(localhost|local|internal|lan|home|corp|intranet)$/.test(host) || !host.includes('.') && !isIp(host)) throw new FetchBlocked('Internal addresses are not allowed.');
  if (isIp(host)) { if (host.includes(':') ? ipv6Private(host) : ipv4Private(host)) throw new FetchBlocked('Private network addresses are not allowed.'); return; }
  const addrs: string[] = [];
  for (const t of ['A', 'AAAA'] as const) { try { addrs.push(...(await Deno.resolveDns(host, t))); } catch { /* no record of this type */ } }
  if (!addrs.length) throw new Error('dns'); // unreachable: caller saves the link with a message
  if (addrs.some((a) => (a.includes(':') ? ipv6Private(a) : ipv4Private(a)))) throw new FetchBlocked('That link points to a private network.');
}

export async function safeFetchHtml(input: string): Promise<{ html: string; finalUrl: string; status: number }> {
  let url = new URL(input);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublic(url); // re-validated on every redirect hop
      const res = await fetch(url, {
        redirect: 'manual', signal: ctrl.signal,
        headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', 'accept-language': 'en-IN,en;q=0.9' },
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location'); await res.body?.cancel();
        if (!loc) throw new FetchBlocked('The store sent an empty redirect.');
        url = new URL(loc, url); continue;
      }
      const type = (res.headers.get('content-type') || '').toLowerCase();
      if (!/text\/html|application\/xhtml\+xml/.test(type)) { await res.body?.cancel(); throw new FetchBlocked('That link is not a web page.'); }
      const declared = Number(res.headers.get('content-length') || 0);
      if (declared > MAX_BYTES * 2) { await res.body?.cancel(); throw new FetchBlocked('That page is too large to read.'); }
      // Stream with a hard cap; product metadata lives near the top of the page.
      const reader = res.body!.getReader(); const chunks: Uint8Array[] = []; let n = 0;
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        chunks.push(value); n += value.byteLength;
        if (n >= MAX_BYTES) { await reader.cancel(); break; }
      }
      const buf = new Uint8Array(n); let o = 0; for (const c of chunks) { const take = Math.min(c.byteLength, n - o); buf.set(c.subarray(0, take), o); o += take; }
      const charset = type.match(/charset=([\w-]+)/)?.[1] || 'utf-8';
      let html: string; try { html = new TextDecoder(charset).decode(buf); } catch { html = new TextDecoder().decode(buf); }
      return { html, finalUrl: url.toString(), status: res.status };
    }
    throw new FetchBlocked('Too many redirects.');
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new FetchBlocked('The store took too long to respond.');
    throw e;
  } finally { clearTimeout(timer); }
}
