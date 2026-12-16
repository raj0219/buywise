// Direct-save endpoint used by the iPhone Shortcut (save key) and any signed-in client (JWT).
// POST { url?: string, text?: string, source?: string }  Authorization: Bearer <jwt | bw_save_key>
// → { status: 'saved' | 'duplicate' | 'error', message, product_id?, collection? }
import { admin, allow, cors, fail, json, sha256, userFromJwt } from '../_shared/http.ts';
import { extractUrl } from '../_shared/extract-url.ts';
import { FetchBlocked } from '../_shared/safe-fetch.ts';
import { extractUrls, isHttpUrl, normalizeUrl } from '../_shared/url.ts';

async function resolveUser(req: Request): Promise<string | null> {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (token.startsWith('bw_')) {
    const { data } = await admin().from('save_keys').select('user_id').eq('key_hash', await sha256(token)).maybeSingle();
    if (data) await admin().from('save_keys').update({ last_used_at: new Date().toISOString() }).eq('key_hash', await sha256(token));
    return data?.user_id ?? null;
  }
  return userFromJwt(req);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
  if (req.method !== 'POST') return fail(req, 405, 'Method not allowed');
  const userId = await resolveUser(req);
  if (!userId) return json(req, { status: 'error', message: 'Sign in to BUYWISE (or create a new save key in Settings) and try again.' }, 401);
  if (!(await allow(userId, 'share', 20, 60))) return json(req, { status: 'error', message: 'Too many saves at once — try again in a minute.' }, 429);

  let body: { url?: unknown; text?: unknown; source?: unknown } = {};
  try { body = await req.json(); } catch { /* fallthrough */ }
  const raw = [body.url, body.text].filter((x) => typeof x === 'string').join(' ').slice(0, 4096);
  const url = typeof body.url === 'string' && isHttpUrl(body.url.trim()) ? body.url.trim() : extractUrls(raw)[0];
  const source = typeof body.source === 'string' ? body.source.slice(0, 32) : 'api';
  if (!url) return json(req, { status: 'error', message: 'No web link found in what you shared.' }, 400);

  const db = admin();
  let normalized: string;
  try { normalized = normalizeUrl(url); } catch { return json(req, { status: 'error', message: 'That link is not valid.' }, 400); }

  const log = (status: string, product_id: string | null, error: string | null = null) =>
    db.from('share_events').insert({ user_id: userId, normalized_url: normalized, product_id, source_platform: source, processing_status: status, error_message: error });

  // Duplicate check before any network work.
  const existing = await db.from('products').select('id').eq('user_id', userId).eq('normalized_url', normalized).maybeSingle();
  if (existing.data) { await log('duplicate', existing.data.id); return json(req, { status: 'duplicate', message: 'Already in your wishlist', product_id: existing.data.id }); }

  let ex;
  try { ex = await extractUrl(url); }
  catch (e) { const m = e instanceof FetchBlocked ? e.message : 'Could not read that link.'; await log('rejected', null, m); return json(req, { status: 'error', message: m }, 400); }

  // A redirect/canonical may map to a product already saved.
  if (ex.normalized_url !== normalized) {
    const dup = await db.from('products').select('id').eq('user_id', userId).eq('normalized_url', ex.normalized_url).maybeSingle();
    if (dup.data) { await log('duplicate', dup.data.id); return json(req, { status: 'duplicate', message: 'Already in your wishlist', product_id: dup.data.id }); }
  }

  const { data: profile } = await db.from('profiles').select('default_collection_id').eq('id', userId).single();
  let collectionId = profile?.default_collection_id as string | null;
  if (!collectionId) { const { data } = await db.rpc('ensure_inbox', { p_user: userId }); collectionId = data as string; }

  const ins = await db.from('products').insert({
    user_id: userId, collection_id: collectionId, title: ex.title || ex.store_name || new URL(url).hostname,
    product_url: ex.canonical_url || url, normalized_url: ex.normalized_url, image_url: ex.image_url, store_name: ex.store_name,
    category: ex.category, description: ex.description, original_price: ex.price, original_currency: ex.price ? ex.currency : null,
  }).select('id').single();

  if (ins.error) {
    if (ins.error.code === '23505') { // raced with a parallel share
      const d = await db.from('products').select('id').eq('user_id', userId).eq('normalized_url', ex.normalized_url).single();
      await log('duplicate', d.data?.id ?? null); return json(req, { status: 'duplicate', message: 'Already in your wishlist', product_id: d.data?.id });
    }
    await log('failed', null, ins.error.message); return json(req, { status: 'error', message: 'Couldn’t save right now. Try again.' }, 500);
  }
  const { data: col } = await db.from('collections').select('title').eq('id', collectionId).single();
  await log('saved', ins.data.id);
  return json(req, {
    status: 'saved', product_id: ins.data.id, collection: col?.title || 'Inbox', complete: ex.complete,
    message: `Saved to BUYWISE ✓ — Added to: ${col?.title || 'Inbox'}${ex.complete ? '' : ' (some details need adding)'}`,
  });
});
