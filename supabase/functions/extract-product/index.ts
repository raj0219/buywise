// POST { url } → Extraction. Requires a signed-in user. Rate limited.
import { cors, fail, json, userFromJwt, allow } from '../_shared/http.ts';
import { extractUrl } from '../_shared/extract-url.ts';
import { FetchBlocked } from '../_shared/safe-fetch.ts';
import { isHttpUrl } from '../_shared/url.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
  if (req.method !== 'POST') return fail(req, 405, 'Method not allowed');
  const userId = await userFromJwt(req);
  if (!userId) return fail(req, 401, 'Please sign in again.');
  if (!(await allow(userId, 'extract', 30, 60))) return fail(req, 429, 'Too many links at once. Try again in a minute.');
  let url = '';
  try { url = String((await req.json()).url || '').trim().slice(0, 2048); } catch { /* bad body */ }
  if (!isHttpUrl(url)) return fail(req, 400, 'That doesn’t look like a web link.');
  try { return json(req, await extractUrl(url)); }
  catch (e) { return fail(req, e instanceof FetchBlocked ? 400 : 500, e instanceof FetchBlocked ? e.message : 'Something went wrong reading that page.'); }
});
