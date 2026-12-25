// Runs public/sw.js in a stand-in service worker (caches, clients and the network are fakes), so
// its saving, opening and notification behaviour can be tested without a browser.
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

export const ORIGIN = 'https://crumbs.test'
const full = (key: any) => new URL(typeof key === 'string' ? key : key.url, ORIGIN).toString()

export function startWorker() {
  const stores = new Map<string, Map<string, Response>>()
  const cacheOf = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map())
    const store = stores.get(name)!
    return {
      match: async (key: any) => store.get(full(key))?.clone(),
      put: async (key: any, value: Response) => void store.set(full(key), value),
      delete: async (key: any) => store.delete(full(key)),
      keys: async () => [...store.keys()].map((url) => ({ url })),
      addAll: async () => {},
    }
  }
  const caches = {
    open: async (name: string) => cacheOf(name),
    match: async (key: any) => {
      for (const store of stores.values()) if (store.has(full(key))) return store.get(full(key))!.clone()
      return undefined
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  }
  const handlers: Record<string, (event: any) => void> = {}
  const messages: any[] = []
  const world = {
    /** what the network answers; throw for "no signal" */
    network: async (_path: string): Promise<Response> => new Response('', { status: 404 }),
    windows: [] as any[],
    opened: [] as string[],
  }
  const self: any = {
    location: { origin: ORIGIN },
    navigator: {},
    skipWaiting: () => {},
    addEventListener: (type: string, fn: (event: any) => void) => (handlers[type] = fn),
    clients: {
      claim: async () => {},
      matchAll: async () => world.windows,
      openWindow: async (url: string) => void world.opened.push(url),
    },
    registration: { showNotification: async () => {} },
  }
  const timers = { fast: 5 }
  vm.runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), {
    self,
    caches,
    fetch: async (request: any) => {
      const url = new URL(full(request))
      return world.network(url.pathname + url.search)
    },
    // the 3-second wait passes in a few milliseconds
    setTimeout: (fn: () => void) => setTimeout(fn, timers.fast),
    clearTimeout,
    Response,
    URL,
    Set,
    Promise,
    JSON,
    console,
  })
  /** Send an event; resolves with the response (if any) and a promise for all background work. */
  async function send(type: string, extra: any) {
    const work: Promise<any>[] = []
    let answer: Promise<Response> | undefined
    handlers[type]({
      ...extra,
      waitUntil: (p: Promise<any>) => work.push(p),
      respondWith: (p: Promise<Response>) => (answer = p),
    })
    const settle = async () => {
      for (let seen = 0; seen < work.length; ) {
        seen = work.length
        await Promise.all(work)
      }
    }
    return { response: await answer, kept: work.length, settle }
  }
  const open = (path = '/') => send('fetch', { request: { method: 'GET', mode: 'navigate', url: ORIGIN + path } })
  const file = (path: string) => send('fetch', { request: { method: 'GET', mode: 'no-cors', url: ORIGIN + path } })
  const client = (path = '/') => {
    const c = {
      url: ORIGIN + path,
      focused: 0,
      went: [] as string[],
      got: messages,
      focus: async () => void c.focused++,
      navigate: async (to: string) => (c.went.push(to), c),
      postMessage: (m: any) => messages.push({ ...m }),
    }
    world.windows.push(c)
    return c
  }
  const saved = async (path = '/') => (await caches.match(path))?.text()
  return { world, send, open, file, client, saved, messages, stores }
}
