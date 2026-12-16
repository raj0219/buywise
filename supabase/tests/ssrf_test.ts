import { safeFetchHtml } from '../functions/_shared/safe-fetch.ts';
for (const u of ['http://localhost/', 'http://127.0.0.1/', 'http://169.254.169.254/latest/meta-data', 'http://[::1]/', 'http://10.0.0.5/', 'http://192.168.1.1/', 'ftp://example.com/', 'http://user:pw@example.com/', 'http://example.com:8080/', 'http://intranet/', 'http://0x7f000001/']) {
  try { await safeFetchHtml(u); console.log('ALLOWED  ', u); } catch (e) { console.log('blocked  ', u, '→', (e as Error).message); }
}
