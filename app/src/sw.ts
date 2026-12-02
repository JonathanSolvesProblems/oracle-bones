/// <reference lib="webworker" />
// Quickened's service worker (quickened-app design: Offline; criteria 1.3, 1.12, 1.13). It
// precaches every file of the build on install, serves cache first, and on activate deletes the
// caches of other versions. There is no runtime caching: the site makes no request to another origin.
// build/serviceWorker.ts writes this file into the build as sw.js, with PRECACHE and VERSION
// set above it.

declare const PRECACHE: string[];
declare const VERSION: string;

const worker = self as unknown as ServiceWorkerGlobalScope;
/**
 * "quickened-3-" and the build's hash. The prefix dates from the build of 2026-11-27 that first
 * filled its cache from the server; the builds before it named the cache "quickened-" or
 * "quickened-2-" and the hash. Every cache but this one is deleted on activate.
 */
const CACHE = `quickened-3-${VERSION}`;

worker.addEventListener('install', (event) => {
  // From the server, past the browser's own cache: GitHub Pages lets a browser keep a file for ten
  // minutes, and a page kept from the previous build would point at scripts this build removed.
  const fresh = PRECACHE.map((url) => new Request(url, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(fresh)).then(() => worker.skipWaiting()));
});

// The worker takes over the open pages and never reloads one (criterion 1.13, amended 2026-12-02).
// Only a page knows whether anything was typed on it. The pages of builds from 2026-11-27 13:20 on
// reload themselves when nothing was; the pages of the builds deployed before that cannot tell, and
// show one line with a Reload control instead (every deployed build has it: the first deploy, on
// 2026-11-26 at 17:28, came after the line was added). A page of such a build left open with typed
// values, which a reload by the worker would have emptied, keeps them.
worker.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('quickened-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => worker.clients.claim()));
});

worker.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== worker.location.origin) return;
  event.respondWith(caches.open(CACHE).then(async (c) => {
    // ignoreVary: a module script's request carries an Origin header the precache request did
    // not, and a server's `Vary: Origin` would otherwise make the cached copy miss offline.
    const hit = await c.match(request, { ignoreSearch: request.mode === 'navigate', ignoreVary: true });
    if (hit) return hit;
    // A page load of the site's folder is the one page, index.html.
    if (request.mode === 'navigate') {
      const page = await c.match('index.html');
      if (page) return page;
    }
    return fetch(request);
  }));
});
