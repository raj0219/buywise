import type { Api } from './types';
import { localApi } from './local';
import { supabaseApi } from './supabase';

export const hasBackend = !!import.meta.env.VITE_SUPABASE_URL && !!import.meta.env.VITE_SUPABASE_ANON_KEY;
export const api: Api = hasBackend ? supabaseApi : localApi;
export type { Api };
