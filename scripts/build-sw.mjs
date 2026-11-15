import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const assets = (await readdir('dist/assets')).map(name => '/assets/' + name);
const version = createHash('sha256').update('native-cache-v3').update((await readFile('dist/index.html')).toString()).digest('hex').slice(0, 12);
const precache = ['/', '/index.html', '/manifest.webmanifest', '/brand-mark.svg', '/apple-touch-icon.png', '/icon-192.png', '/icon-512.png', '/PretendardVariable.woff2', '/coffee.jpg', '/together.jpg', '/books.jpg', '/forest.jpg', '/generated/cute-dinner.png', '/generated/cute-games.png', '/generated/cute-walk.png', '/generated/cute-mascot.png', '/characters/eoulleong.png', '/characters/apricot.png', '/characters/sage.png', ...assets];
await writeFile('dist/sw.js', `
const CACHE = 'eoulleong-${version}';
const PRECACHE = ${JSON.stringify(precache)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('eoulleong-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (new URL(request.url).pathname.startsWith('/api/')) return;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.open(CACHE).then(cache => cache.match('/index.html', { ignoreVary: true }))));
    return;
  }
  event.respondWith(caches.open(CACHE).then(cache => cache.match(request, { ignoreVary: true })).then(cached => cached || fetch(request)));
});
`);
console.log('App shell and ' + precache.length + ' resources prepared for offline use.');
