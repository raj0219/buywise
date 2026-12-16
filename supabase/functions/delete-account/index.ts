// POST { confirm: 'DELETE' } → deletes uploaded files, then the auth user (rows cascade).
import { admin, cors, fail, json, userFromJwt } from '../_shared/http.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
  const userId = await userFromJwt(req);
  if (!userId) return fail(req, 401, 'Please sign in again.');
  let confirm = ''; try { confirm = (await req.json()).confirm; } catch { /* */ }
  if (confirm !== 'DELETE') return fail(req, 400, 'Confirmation required.');
  const db = admin();
  // Storage cleanup: everything under user-images/<uid>/
  for (const folder of ['product', 'cover', 'avatar']) {
    for (;;) {
      const { data } = await db.storage.from('user-images').list(`${userId}/${folder}`, { limit: 1000 });
      if (!data?.length) break;
      await db.storage.from('user-images').remove(data.map((f) => `${userId}/${folder}/${f.name}`));
      if (data.length < 1000) break;
    }
  }
  const { error } = await db.auth.admin.deleteUser(userId); // FK cascades remove profile, collections, products, budgets…
  if (error) return fail(req, 500, 'Could not delete the account. Try again.');
  return json(req, { ok: true });
});
