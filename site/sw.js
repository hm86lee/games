'use strict';

const scope = self.registration.scope;
const cachePrefix = `tiny-playground:${scope}:`;
const cacheName = `${cachePrefix}__RELEASE_DIGEST__`;
const paths = /* __PRECACHE_FILES__ */ [];
const schoolPaths = /* __SCHOOL_FILES__ */ [];
const schoolFiles = schoolPaths.map((path) => new URL(path, scope).href);
const appFiles = new Set([...paths.map((path) => new URL(path, scope).href), ...schoolFiles]);
const completeKey = new URL('./.school-offline-ready', scope).href;
const previousKey = new URL('./.previous-releases', scope).href;
let download;

async function completedCount(cache) {
  const urls = new Set((await cache.keys()).map(({ url }) => url));
  return schoolFiles.filter((url) => urls.has(url)).length;
}

async function cacheSchool(cache, signal, onProgress = () => {}) {
  let count = await completedCount(cache);
  onProgress(count);
  for (const url of schoolFiles) {
    if (signal?.aborted) throw signal.reason;
    if (await cache.match(url)) continue;
    const response = await fetch(url, { cache: 'reload', signal });
    if (!response.ok) throw new Error('Could not download ' + url);
    await cache.put(url, response);
    count += 1;
    onProgress(count);
  }
  if (signal?.aborted) throw signal.reason;
  await cache.put(completeKey, new Response('ready'));
  return count;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(paths.map((path) => new Request(new URL(path, scope), { cache: 'reload' })));
    const previous = (await caches.keys()).filter((name) => name.startsWith(cachePrefix) && name !== cacheName);
    for (const name of previous) {
      const oldCache = await caches.open(name);
      if (await oldCache.match(completeKey)) {
        await cacheSchool(cache);
        break;
      }
    }
    await cache.put(previousKey, new Response(JSON.stringify(previous)));
  })());
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  if (event.request.mode === 'navigate' && url.pathname.endsWith('/')) url.pathname += 'index.html';
  if (!appFiles.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(async (cache) => (await cache.match(url.href)) ?? fetch(event.request)));
});

function report(type, count) {
  const message = { type, count, total: schoolFiles.length };
  for (const port of download.ports) port.postMessage(message);
}

self.addEventListener('message', (event) => {
  const port = event.ports[0];
  if (event.data === 'SCHOOL_STATUS' && port) {
    event.waitUntil((async () => {
      const cache = await caches.open(cacheName);
      const count = await completedCount(cache);
      const ready = count === schoolFiles.length && count > 0 && Boolean(await cache.match(completeKey));
      port.postMessage({ type: ready ? 'ready' : 'idle', count, total: schoolFiles.length });
    })());
  } else if (event.data === 'SCHOOL_DOWNLOAD' && port) {
    if (download) {
      download.ports.add(port);
      event.waitUntil(download.task);
      return;
    }
    const abort = new AbortController();
    download = { abort, ports: new Set([port]), task: (async () => {
      const cache = await caches.open(cacheName);
      try {
        const count = await cacheSchool(cache, abort.signal, (n) => report('progress', n));
        report('ready', count);
      } catch {
        report(abort.signal.aborted ? 'canceled' : 'failed', await completedCount(cache));
      } finally {
        download = undefined;
      }
    })() };
    event.waitUntil(download.task);
  } else if (event.data === 'SCHOOL_CANCEL') {
    download?.abort.abort();
  } else if (event.data === 'SCHOOL_ACTIVATE') {
    event.waitUntil(self.skipWaiting());
  } else if (event.data === 'SCHOOL_BOOT') {
    event.waitUntil((async () => {
      const cache = await caches.open(cacheName);
      const record = await cache.match(previousKey);
      if (!record) return;
      const names = await record.json();
      await Promise.all(names.map((name) => caches.delete(name)));
      await cache.delete(previousKey);
    })());
  }
});
