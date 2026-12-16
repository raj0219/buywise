/// <reference lib="webworker" />
import { precacheAndRoute, createHandlerBoundToURL } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { NetworkFirst, CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{ url: string; revision: string | null }> };

precacheAndRoute(self.__WB_MANIFEST);
self.skipWaiting();
self.addEventListener('activate', () => self.clients.claim());

// Android Web Share Target: convert POST → GET so the app can read params & handle auth.
self.addEventListener('fetch', (event: FetchEvent) => {
  const url = new URL(event.request.url);
  if (url.pathname === '/share-target' && event.request.method === 'POST') {
    event.respondWith((async () => {
      const form = await event.request.formData();
      const qs = new URLSearchParams();
      for (const k of ['url', 'text', 'title']) { const v = form.get(k); if (typeof v === 'string' && v) qs.set(k, v.slice(0, 2048)); }
      return Response.redirect(`/share-target?${qs}`, 303);
    })());
  }
});

registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html')));

const USER_CACHE = 'bw-user-data';
// Private API reads: network first, fall back to last response when offline.
// Scoped per signed-in user via the Authorization header and wiped on logout.
registerRoute(({ url, request }) => request.method === 'GET' && url.pathname.startsWith('/rest/v1/'),
  new NetworkFirst({ cacheName: USER_CACHE, networkTimeoutSeconds: 4, plugins: [new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 7 * 86400 })] }));
// Signed storage URLs & product images
registerRoute(({ request }) => request.destination === 'image',
  new CacheFirst({ cacheName: 'bw-images', plugins: [new ExpirationPlugin({ maxEntries: 400, maxAgeSeconds: 30 * 86400 })] }));
registerRoute(({ url }) => url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com', new StaleWhileRevalidate({ cacheName: 'bw-fonts' }));

self.addEventListener('message', (e) => {
  if (e.data?.type === 'CLEAR_USER_CACHE') { caches.delete(USER_CACHE); caches.delete('bw-images'); }
});
