// Round 155: what's going on at a place right now, for its page: the live wait (#248), "Patio open
// today" (#398), the owner's ordering and waitlist links (#401 / #396 / #411) and the owner's own
// photos (#403, the first is the cover). One call per place, shared by everything on the page.
import type { Wait } from './wait.ts'

export type OrderKind = 'ubereats' | 'doordash' | 'skip' | 'own' | 'other'
export type WaitlistKind = 'yelp' | 'opentable' | 'resy' | 'waitwhile' | 'tock' | 'sevenrooms' | 'other'
export type PlaceLinks = {
  order?: { kind: OrderKind; url: string }[]
  waitlist?: { kind: WaitlistKind; url: string }
}
export type RestaurantNow = { wait: Wait | null; patio: boolean; links: PlaceLinks | null; gallery: string[] }

export const ORDER_KINDS: [OrderKind, string][] = [
  ['ubereats', 'Uber Eats'],
  ['doordash', 'DoorDash'],
  ['skip', 'SkipTheDishes'],
  ['own', 'Your own site'],
  ['other', 'Other'],
]
export const WAITLIST_KINDS: [WaitlistKind, string][] = [
  ['yelp', 'Yelp Guest Manager'],
  ['opentable', 'OpenTable'],
  ['resy', 'Resy'],
  ['waitwhile', 'Waitwhile'],
  ['tock', 'Tock'],
  ['sevenrooms', 'SevenRooms'],
  ['other', 'Other'],
]
const label = (list: [string, string][], kind: string) => list.find(([k]) => k === kind)?.[1] ?? 'Other'
/** what a diner sees on the button: "Uber Eats", or "Order online" for the restaurant's own site */
export const orderLabel = (kind: string) => (kind === 'own' || kind === 'other' ? 'Order online' : label(ORDER_KINDS, kind))
export const waitlistLabel = (kind: string) => (kind === 'other' ? '' : label(WAITLIST_KINDS, kind))

/** An https link, trimmed; null if it isn't one. */
export function cleanLink(text: string): string | null {
  const t = text.trim()
  if (!t) return null
  const withScheme = /^[a-z]+:\/\//i.test(t) ? t : `https://${t}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'https:' || !url.hostname.includes('.')) return null
    return url.toString().slice(0, 300)
  } catch {
    return null
  }
}

/** Reads what the database sends back, ignoring anything it doesn't recognise. */
export function readNow(raw: unknown): RestaurantNow {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>
  const links = r.links && typeof r.links === 'object' ? (r.links as PlaceLinks) : null
  const order = Array.isArray(links?.order)
    ? links!.order.filter((o) => o && typeof o.url === 'string' && o.url.startsWith('https://'))
    : []
  const waitlist =
    links?.waitlist && typeof links.waitlist.url === 'string' && links.waitlist.url.startsWith('https://') ? links.waitlist : undefined
  return {
    wait: r.wait && typeof r.wait === 'object' ? (r.wait as Wait) : null,
    patio: r.patio === true,
    links: order.length || waitlist ? { ...(order.length ? { order } : {}), ...(waitlist ? { waitlist } : {}) } : null,
    gallery: Array.isArray(r.gallery) ? r.gallery.filter((p: unknown): p is string => typeof p === 'string').slice(0, 8) : [],
  }
}
