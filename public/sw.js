// Crumbs service worker: fast static assets + graceful offline shell.
// Never caches API, auth, or cross-origin (Supabase / Google) requests.
const VERSION = 'crumbs-v11'
// U18 (Round 92): how many notifications came in since Crumbs was last open (the app icon's number)
const BADGE = 'crumbs-badge'
// Build files (/_next/static, names change every deploy) live in their own cache so the ones a new
// build no longer uses can be cleared out (Round 74: they used to pile up on the phone forever).
const STATIC = 'crumbs-static-v1'
const STATIC_MAX = 300
const SHELL = ['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png']
// Which build files the saved copy of the app needs (Round 164): never cleared out while it's saved.
const SHELL_FILES = '/__shell-files'
// Round 77 (E28): with a weak signal, a page waits this long for the network before the saved copy
// of the app opens instead (the app then loads its data as usual).
const SLOW_MS = 3000
/** Build files used since this worker started: in use right now, so never cleared out. */
const used = new Set()

self.addEventListener('install', (event) => {
  self.skipWaiting()
  // '/' is saved the first time the signed-in app is opened (not the landing page: E15).
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL.filter((path) => path !== '/'))))
})

/** The landing page for signed-out visitors is never kept as the app's offline copy. */
const isLanding = (response) => response.headers.get('x-crumbs-page') === 'landing'

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== VERSION && key !== STATIC && key !== BADGE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

const pathOf = (request) => new URL(typeof request === 'string' ? request : request.url, self.location.origin).pathname

/** Oldest first, drop what earlier builds left behind; never what the saved copy or this visit uses. */
async function trimStatic() {
  const cache = await caches.open(STATIC)
  const keys = await cache.keys()
  if (keys.length <= STATIC_MAX) return
  const list = await (await caches.open(VERSION)).match(SHELL_FILES)
  const needed = new Set(list ? await list.json() : [])
  const spare = keys.filter((key) => !needed.has(pathOf(key)) && !used.has(pathOf(key)))
  await Promise.all(spare.slice(0, keys.length - STATIC_MAX).map((key) => cache.delete(key)))
}

/** Every build file written in some text (the page's HTML names its scripts, styles and fonts). */
const buildFiles = (text) => [...new Set(text.match(/\/_next\/static\/[\w\-./~%\[\]()@+]+\.(?:js|css|woff2)/g) || [])]

/**
 * Round 164: save the app with everything it needs to open with no signal: the page, its build files
 * and its fonts. The page is only replaced once its files are here, so the copy always opens.
 */
async function saveApp(response) {
  const html = await response.clone().text()
  const cache = await caches.open(STATIC)
  const get = async (path) => {
    const hit = await cache.match(path)
    if (hit) return
    const fresh = await fetch(path)
    if (!fresh.ok) throw new Error(`${path} ${fresh.status}`)
    await cache.put(path, fresh)
  }
  const files = buildFiles(html)
  await Promise.all(files.map(get))
  const app = await caches.open(VERSION)
  await app.put('/', response)
  await app.put(SHELL_FILES, new Response(JSON.stringify(files)))
  await trimStatic()
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return

  // Hashed build assets never change: cache first.
  if (url.pathname.startsWith('/_next/static/')) {
    used.add(url.pathname)
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone()
              event.waitUntil(
                caches
                  .open(STATIC)
                  .then((cache) => cache.put(request, copy))
                  .then(trimStatic)
                  .catch(() => {}),
              )
            }
            return response
          }),
      ),
    )
    return
  }

  // Pages and everything else: network first, cached copy when offline.
  let slow = false
  const network = fetch(request)
  // Only the app itself is kept for offline. (Round 74: an invite or public restaurant page used
  // to be saved in its place, so Crumbs could open to that page with no signal.) Round 163: the
  // save is part of the event, so the phone can't stop it halfway and keep an old version.
  if (SHELL.includes(url.pathname))
    event.waitUntil(
      network
        .then(async (response) => {
          if (!response.ok || isLanding(response)) return
          const copy = response.clone()
          if (url.pathname === '/') await saveApp(copy)
          else await (await caches.open(VERSION)).put(request, copy)
          if (slow) await tell({ type: 'crumbs-fresh' })
        })
        .catch(() => {}),
    )
  const saved = () => caches.match(request).then((hit) => hit || caches.match('/'))
  // Round 91: "/?update=1" is a refresh for a newer version: wait for it, never the saved copy
  // (unless there's no signal at all).
  if (request.mode !== 'navigate' || url.pathname !== '/' || url.searchParams.has('update')) {
    event.respondWith(network.then((response) => (SHELL.includes(url.pathname) ? response.clone() : response)).catch(saved))
    return
  }
  // Opening the app: the network, unless it's slower than SLOW_MS and a saved copy exists.
  event.respondWith(
    new Promise((resolve) => {
      let done = false
      const finish = (response) => {
        if (!done && response) {
          done = true
          resolve(response)
        }
      }
      const timer = setTimeout(
        () =>
          caches.match('/').then((hit) => {
            if (hit && !done) slow = true
            finish(hit)
          }),
        SLOW_MS,
      )
      network.then(
        (response) => {
          clearTimeout(timer)
          finish(response.clone())
        },
        () => {
          clearTimeout(timer)
          saved().then((hit) => (hit ? finish(hit) : finish(Response.error())))
        },
      )
    }),
  )
})

/** A message to every open Crumbs window. */
async function tell(message) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  for (const client of windows) client.postMessage(message)
}

// Round 163: the app says it's running the newest version; keep the saved copy the same.
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'crumbs-save') return
  event.waitUntil(
    fetch('/', { credentials: 'same-origin', cache: 'no-store' })
      .then((response) => (response.ok && !isLanding(response) ? saveApp(response) : null))
      .catch(() => {}),
  )
})

// Push notifications ("Maya rated Naan Kabob 5★")
self.addEventListener('push', (event) => {
  let data = { title: 'Crumbs', body: 'Something new on your list' }
  try {
    data = { ...data, ...event.data.json() }
  } catch {}
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(data.title, {
        body: data.body,
        tag: data.tag,
        // #325/#346 (Round 127): buttons (Let in, I'm in…) where the phone shows them
        actions: Array.isArray(data.actions) ? data.actions.slice(0, 2) : undefined,
        data: { tag: data.tag, act: data.act || null },
        icon: '/icon-192.png',
        badge: '/icon.svg',
      }),
      bumpBadge(),
    ]),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  // #325/#346: a button was pressed. "Not now" just closes; the others are sent to Crumbs.
  const act = event.notification.data && event.notification.data.act
  if (event.action && act) {
    if (event.action === 'later') return
    event.waitUntil(
      fetch('/api/notification-action', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: act.kind, id: act.id, action: event.action }),
      })
        .then((response) => (response.ok ? response.json() : Promise.reject(response)))
        .then((answer) =>
          answer && answer.notify
            ? fetch('/api/notify', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(answer.notify),
              })
            : null,
        )
        .catch(() => self.clients.openWindow('/')), // not signed in here, or it failed: open Crumbs
    )
    return
  }
  // A notification about a place ("Maya rated Naan Kabob 5★", tag crumbs-<place id>) opens that place.
  const tag = (event.notification.data && event.notification.data.tag) || event.notification.tag || ''
  const place = /^crumbs-([0-9a-f]{8}-[0-9a-f-]{27})$/i.exec(tag)
  const target = place ? `/?place=${place[1]}` : '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      // Round 165: Crumbs is already open: bring it forward and let it show the place itself, instead
      // of reloading the whole app. (A restaurant's public page still has to go to the app.)
      const app = windows.find((client) => new URL(client.url).pathname === '/')
      if (app) {
        const show = () => (place ? app.postMessage({ type: 'crumbs-open', place: place[1] }) : undefined)
        return app.focus().then(show, show)
      }
      if (windows.length) {
        const open = windows[0]
        if (place && 'navigate' in open)
          return open.navigate(target).then((moved) => (moved || open).focus(), () => open.focus())
        return open.focus()
      }
      return self.clients.openWindow(target)
    }),
  )
})

// U18 (Round 92): the number on the app icon. Counts notifications since Crumbs was last opened;
// the app clears it when it comes on screen (components/sw-register.tsx).
async function bumpBadge() {
  try {
    if (!self.navigator || !('setAppBadge' in self.navigator)) return
    const cache = await caches.open(BADGE)
    const hit = await cache.match('/__badge')
    const count = (hit ? Number(await hit.text()) || 0 : 0) + 1
    await cache.put('/__badge', new Response(String(count)))
    await self.navigator.setAppBadge(count)
  } catch {}
}
