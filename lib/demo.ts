// #310 (Round 122): the demo runs two ways. A demo build (NEXT_PUBLIC_DEMO_MODE=true, used for
// screenshots and tests) is demo everywhere. On the live site, /try opens the same sample group
// for anyone, with no account: nothing reaches the database or the API there, and nothing is kept.

export const TRY_PATH = '/try'

export function inTry(): boolean {
  return typeof window !== 'undefined' && window.location.pathname === TRY_PATH
}

export function isDemo(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'true' || inTry()
}

/** The address the sample group uses for the database: it never resolves, so no request leaves the phone. */
export const TRY_SUPABASE_URL = 'https://crumbs-try.invalid'

/** True for a request /try must not send: Crumbs' own API (it would run as whoever is signed in). */
export function blockedInTry(input: unknown, origin: string): boolean {
  let href: string
  if (typeof input === 'string') href = input
  else if (input instanceof URL) href = input.href
  else if (input && typeof input === 'object' && 'url' in input) href = String((input as { url: string }).url)
  else return false
  try {
    const url = new URL(href, origin)
    return url.origin === origin && url.pathname.startsWith('/api/')
  } catch {
    return false
  }
}

/** A Storage that keeps values only until the page closes, seeded from the real one so the theme and text size match. */
export function memoryStorage(seed?: Storage | null): Storage {
  const map = new Map<string, string>()
  try {
    if (seed) for (let i = 0; i < seed.length; i++) {
      const key = seed.key(i)
      if (key !== null) map.set(key, seed.getItem(key) ?? '')
    }
  } catch {}
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => void map.delete(key),
    setItem: (key: string, value: string) => void map.set(key, String(value)),
  }
}

let started = false
/** Runs once on /try before the app loads: no API calls, nothing saved on the phone. */
export function startTry() {
  if (started || typeof window === 'undefined') return
  started = true
  const realFetch = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) =>
    blockedInTry(input, window.location.origin)
      ? Promise.resolve(new Response(JSON.stringify({ error: 'Not in the sample group' }), { status: 503 }))
      : realFetch(input, init)
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    try {
      const store = memoryStorage(window[name])
      Object.defineProperty(window, name, { configurable: true, get: () => store })
    } catch {}
  }
}
