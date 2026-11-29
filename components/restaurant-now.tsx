'use client'
// Round 155: one "what's going on right now" call per place, shared by its page: the live wait,
// "Patio open today", the owner's Order online / Join the waitlist buttons and their photos.
import { useEffect, useState } from 'react'
import { ExternalLink, ShoppingBag, Sun, Users } from 'lucide-react'
import { orderLabel, readNow, waitlistLabel, type RestaurantNow } from '@/lib/restaurant-now'
import { waitText } from '@/lib/wait'

const cache = new Map<string, Promise<RestaurantNow>>()

// the sample: about a 15 minute wait, the patio is open, Uber Eats and the place's own ordering,
// and a Yelp waitlist
const demoNow = (): RestaurantNow => ({
  wait: { status: '15', until: new Date(Date.now() + 100 * 60e3).toISOString() },
  patio: true,
  links: {
    order: [
      { kind: 'ubereats', url: 'https://www.ubereats.com/' },
      { kind: 'own', url: 'https://example.com/order' },
    ],
    waitlist: { kind: 'yelp', url: 'https://www.yelp.ca/' },
  },
  gallery: [],
})

function load(supabase: any, id: string): Promise<RestaurantNow> {
  let hit = cache.get(id)
  if (!hit) {
    hit = Promise.resolve(supabase.rpc('restaurant_now', { target: id }))
      .then(async ({ data, error }: any) => {
        if (!error) return readNow(data)
        // before the Round 155 SQL runs: the live wait on its own, as before
        const old = await supabase.rpc('restaurant_wait', { target: id })
        return readNow({ wait: old.data ?? null })
      })
      .catch(() => readNow(null))
    cache.set(id, hit)
    // fresh again after a minute (the wait and the patio change during the day)
    setTimeout(() => cache.delete(id), 60e3)
  }
  return hit
}

export function useRestaurantNow(restaurantId: string | null | undefined, supabase: any, demo: boolean, claimed = true) {
  // the sample's wait, patio and links only on places with an owner
  const [now, setNow] = useState<RestaurantNow | null>(() => (demo && claimed ? demoNow() : null))
  useEffect(() => {
    if (demo || !restaurantId) return
    let live = true
    load(supabase, restaurantId).then((got) => live && setNow(got))
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId])
  return now
}

/** #398: one line under the wait */
export function PatioLine({ now }: { now: RestaurantNow | null }) {
  if (!now?.patio) return null
  return (
    <p className="wait-line">
      <Sun size={15} aria-hidden="true" /> Patio open today
    </p>
  )
}

/** #401 / #396 / #411: buttons to the restaurant's own ordering and waitlist */
export function PlaceLinksRow({ now }: { now: RestaurantNow | null }) {
  const links = now?.links
  if (!links) return null
  const order = links.order ?? []
  const wait = links.waitlist
  return (
    <div className="place-links" role="group" aria-label="Order or join the waitlist">
      {wait && (
        <a className="place-link" href={wait.url} target="_blank" rel="noopener noreferrer">
          <Users size={16} aria-hidden="true" />
          <span>
            Join the waitlist
            {waitlistLabel(wait.kind) && <small>{waitlistLabel(wait.kind)}</small>}
          </span>
          <ExternalLink size={14} aria-hidden="true" className="ml-auto opacity-60" />
        </a>
      )}
      {order.map((o) => (
        <a key={o.url} className="place-link" href={o.url} target="_blank" rel="noopener noreferrer">
          <ShoppingBag size={16} aria-hidden="true" />
          <span>
            {o.kind === 'own' || o.kind === 'other' ? 'Order online' : 'Order on'}
            {o.kind !== 'own' && o.kind !== 'other' && <small>{orderLabel(o.kind)}</small>}
          </span>
          <ExternalLink size={14} aria-hidden="true" className="ml-auto opacity-60" />
        </a>
      ))}
    </div>
  )
}

/** The live wait, the patio and the links, in the page's "right now" spot (replaces WaitLine there). */
export function PlaceNow({ restaurantId, supabase, demo, claimed = true }: { restaurantId: string; supabase: any; demo: boolean; claimed?: boolean }) {
  const now = useRestaurantNow(restaurantId, supabase, demo, claimed)
  const [clock, setClock] = useState(0)
  useEffect(() => {
    const tick = () => setClock(Date.now())
    const first = setTimeout(tick, 0)
    const every = setInterval(tick, 60e3)
    return () => {
      clearTimeout(first)
      clearInterval(every)
    }
  }, [])
  const text = clock ? waitText(now?.wait ?? null, clock) : null
  return (
    <>
      {text && (
        <p className={`wait-line ${now?.wait?.status === 'full' ? 'wait-full' : ''}`}>
          <span aria-hidden="true">{now?.wait?.status === 'full' ? '🚫' : '🕒'}</span> {text}
        </p>
      )}
      <PatioLine now={now} />
      <PlaceLinksRow now={now} />
    </>
  )
}
