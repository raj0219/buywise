// POST → { key }. Creates (or replaces) the caller's personal save key for the iPhone Shortcut.
// Only a SHA-256 hash is stored. The key can do one thing: save a product via share-save.
import { admin, cors, fail, json, sha256, userFromJwt } from '../_shared/http.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
  const userId = await userFromJwt(req);
  if (!userId) return fail(req, 401, 'Please sign in again.');
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const key = 'bw_' + btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' }[c]!));
  const { error } = await admin().from('save_keys').upsert({ user_id: userId, key_hash: await sha256(key), created_at: new Date().toISOString(), last_used_at: null }, { onConflict: 'user_id' });
  if (error) return fail(req, 500, 'Could not create a key.');
  return json(req, { key });
});
