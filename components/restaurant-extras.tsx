'use client'
// #383 / #282 (Round 146): a page's upcoming events ("Make it a plan" in the app) and the photos
// the restaurant asked for. Verified owners only.
import { useEffect, useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import { toast } from 'sonner'

type Extras = { events: { id: string; title: string; body: string | null; event_at: string }[]; photos: string[] }

const inThreeDays = () => {
  const d = new Date(Date.now() + 3 * 864e5)
  d.setHours(20, 0, 0, 0)
  return d.toISOString()
}

export function RestaurantExtras({
  restaurantId,
  supabase,
  demo,
  plan,
}: {
  restaurantId: string
  supabase: any
  demo: boolean
  /** in the app: the group's place, so an event can become a plan */
  plan?: { groupId: string; placeId: string; userId: string } | null
}) {
  const [x, setX] = useState<Extras | null>(null)
  useEffect(() => {
    if (demo) {
      Promise.resolve().then(() => setX({ events: [{ id: 'demo-e', title: 'Live jazz trio', body: 'From 8 pm, no cover', event_at: inThreeDays() }], photos: [] }))
      return
    }
    let live = true
    supabase.rpc('restaurant_extras', { target: restaurantId }).then(({ data }: any) => live && setX(data ?? null))
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId])
  const [made, setMade] = useState<string[]>([])
  if (!x || (!x.events.length && !x.photos.length)) return null
  async function makePlan(e: Extras['events'][number]) {
    if (!plan) return
    if (!demo) {
      const row = { group_id: plan.groupId, created_by: plan.userId, title: e.title.slice(0, 80), starts_at: e.event_at, place_id: plan.placeId }
      // #406 (Round 158): the plan remembers the event, so the restaurant can count groups going
      let { error } = await supabase.from('plans').insert({ ...row, from_post: e.id })
      if (error && /from_post|schema cache/i.test(error.message ?? '')) ({ error } = await supabase.from('plans').insert(row))
      if (error) return toast.error(error.message)
    }
    setMade((m) => [...m, e.id])
    toast.success('Added to your plans')
  }
  return (
    <div className="flex flex-col gap-2">
      {x.events.map((e) => (
        <div key={e.id} className="event-card">
          <span className="event-date" aria-hidden="true">
            <b>{new Date(e.event_at).toLocaleDateString(undefined, { day: 'numeric' })}</b>
            {new Date(e.event_at).toLocaleDateString(undefined, { month: 'short' })}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold uppercase tracking-wider text-primary">Coming up</span>
            <span className="block font-semibold">{e.title}</span>
            <span className="block text-xs text-muted-foreground">
              {new Date(e.event_at).toLocaleString(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' })}
              {e.body ? ` · ${e.body}` : ''}
            </span>
          </span>
          {plan && (
            <button className="secondary !min-h-9 shrink-0 text-sm" disabled={made.includes(e.id)} onClick={() => makePlan(e)}>
              <CalendarPlus size={14} aria-hidden="true" /> {made.includes(e.id) ? 'Planned' : 'Plan it'}
            </button>
          )}
        </div>
      ))}
      {x.photos.map((dish) => (
        <p key={dish} className="text-sm">
          📸 We&apos;d love a photo of <strong>{dish}</strong>. Add one when you rate it.
        </p>
      ))}
    </div>
  )
}
