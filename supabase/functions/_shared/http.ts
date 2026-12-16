import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.45.4';

const ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') || '*').split(',').map((s) => s.trim());
export function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const allow = ORIGINS.includes('*') ? '*' : ORIGINS.includes(origin) ? origin : ORIGINS[0];
  return { 'access-control-allow-origin': allow, 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS', vary: 'origin' };
}
export const json = (req: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'content-type': 'application/json' } });
export const fail = (req: Request, status: number, error: string) => json(req, { error, message: error }, status);

/** Service-role client: server only. Never shipped to the browser. */
export const admin = (): SupabaseClient => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

/** Verify the caller's Supabase JWT. Identity always comes from the token, never from the request body. */
export async function userFromJwt(req: Request): Promise<string | null> {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token || token.startsWith('bw_')) return null;
  const { data, error } = await admin().auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

export async function sha256(s: string): Promise<string> {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Fixed-window rate limit backed by Postgres. Returns false when over the limit. */
export async function allow(userId: string, bucket: string, max: number, windowSec: number): Promise<boolean> {
  const { data, error } = await admin().rpc('hit_rate_limit', { p_user: userId, p_bucket: bucket, p_max: max, p_window_seconds: windowSec });
  return !error && data === true;
}
