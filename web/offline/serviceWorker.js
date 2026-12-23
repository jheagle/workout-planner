/* global self, caches, fetch, URL, Request */
// Keeps the built app on the device, so it opens with no connection. writeServiceWorker.ts puts the real values in.
const VERSION = '__VERSION__'
const FILES = ['__FILES__']

// The site may hold other apps, so only caches with this name are ours to delete
const PREFIX = 'workoutPlanner-'
const CACHE = PREFIX + VERSION

// Every file, or none: a failed install leaves the version that was already there
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' })))))
})

// A new version waits until every open page of the old one is closed, so a half-filled form is never reloaded; or until
// the person asks for it (applyUpdate.ts)
self.addEventListener('message', event => {
  if (event.data === 'use this version') self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names =>
    Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE).map(name => caches.delete(name)))))
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  event.respondWith(caches.open(CACHE).then(async cache => {
    // ignoreVary: a server that answers 'Vary: Origin' (vite preview) would otherwise hide the saved script from the page
    const saved = await cache.match(request, { ignoreVary: true })
    // Any address that isn't a file of its own is the app
    const page = saved || request.mode !== 'navigate' ? saved : await cache.match('index.html', { ignoreVary: true })
    return page ?? fetch(request)
  }))
})
