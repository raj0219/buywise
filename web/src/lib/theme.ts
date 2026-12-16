import type { ThemePref } from './types';
const K = 'bw_theme';
export function applyTheme(pref: ThemePref) {
  try { localStorage.setItem(K, pref); } catch { /* ignore */ }
  const host = document.documentElement.getAttribute('data-theme'); // set by an embedding viewer, if any
  const dark = pref === 'dark' || (pref === 'system' && (host ? host === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches));
  document.documentElement.classList.toggle('dark', dark);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#171916' : '#F6F5EF'));
}
export function initTheme() {
  let pref: ThemePref = 'system';
  try { pref = (localStorage.getItem(K) as ThemePref) || 'system'; } catch { /* ignore */ }
  applyTheme(pref);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { try { applyTheme((localStorage.getItem(K) as ThemePref) || 'system'); } catch { applyTheme('system'); } });
}
