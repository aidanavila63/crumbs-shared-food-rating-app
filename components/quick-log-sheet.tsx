'use client'
import { track } from '@/lib/analytics'
import { useMemo, useState } from 'react'
import { MapPin, Plus } from 'lucide-react'
import { toast } from 'sonner'
import type { Place, PlaceVisit, Profile, VisitKind } from '@/hooks/use-crumbs-data'
import { fromInput, inputValue, type Scale } from '@/lib/ratings'
import { ScoreInput } from './score-input'
import { KINDS, OCCASIONS } from './visits-panel'
import { distanceKm } from '@/lib/stats'
import { useUserLocation } from '@/lib/use-user-location'
import { haptic } from '@/lib/motion'
import { Sheet } from './sheet'
import { DnCard, DnRow } from './diner-ui'
import { Photo, placePhoto, placeEmoji } from './photo-first'
import { ReadPhotoButton } from './photo-reader'
import { receiptItems, receiptTotal, type MenuLine } from '@/lib/ocr-parse'
import { takeOrderForLog } from '@/lib/my-order'
import { linkRestaurant, shareDishes } from '@/lib/restaurants'
import { enqueue, isNetworkError, runQuickLog, type QuickLogJob } from '@/lib/offline-queue'
import { recall, remember } from '@/lib/remember'
import { usePrivateNote } from './private-note'
import { SplitBill } from './split-bill'
import {
  MEAL_TIMES,
  WAITS,
  mealTimeAt,
  ratingFromVisits,
  ratingRow,
  usualSpend,
  type MealTime,
} from '@/lib/visit-rating'

const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const away = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`)

/**
 * #72 Quick log: "we're eating here" in about 10 seconds.
 * Pick the place (closest first when location is allowed), tap stars, done.
 * Logs a visit for today, marks the place Been, and saves your rating.
 */
export function QuickLogSheet({
  places,
  userId,
  demo,
  supabase,
  onUpdate,
  onAddNew,
  onClose,
  v4 = false,
  scale = '5',
  members = [],
  turns = false,
  onCookedAtHome,
  startWith,
}: {
  /** #316 (Round 123): open with this place already picked ("You're at …" → Log) */
  startWith?: string
  v4?: boolean
  scale?: Scale
  members?: Profile[]
  turns?: boolean
  /** #77 jump to Home cooking instead */
  onCookedAtHome?: () => void
  places: Place[]
  userId: string
  demo: boolean
  supabase: any
  onUpdate: (place: Place) => void
  onAddNew: () => void
  onClose: () => void
}) {
  const here = useUserLocation(true)
  const [query, setQuery] = useState('')
  const [pickedId, setPickedId] = useState<string | null>(() =>
    startWith && places.some((place) => place.id === startWith) ? startWith : null,
  )
  const picked = places.find((place) => place.id === pickedId) ?? null
  const mine = picked?.place_ratings.find((rating) => rating.user_id === userId)
  // #179 your "next time" note for the place you picked
  const nextTime = usePrivateNote({ placeId: pickedId ?? '', userId, supabase, demo }).nextTime
  const [score, setScore] = useState(() => {
    const first = startWith ? places.find((place) => place.id === startWith) : undefined
    return first ? inputValue(first.place_ratings.find((rating) => rating.user_id === userId), scale) : 0
  })
  // #408 (Round 159): "Log visit with these dishes" from My order on a table menu
  const [fromOrder] = useState(() => (startWith ? takeOrderForLog() : null))
  const [spend, setSpend] = useState(() => {
    const total = (fromOrder ?? []).reduce((sum, l) => sum + (l.price ?? 0) * l.n, 0)
    return total > 0 ? total.toFixed(2) : ''
  })
  const [busy, setBusy] = useState(false)
  // #74 Items read off the receipt / order screenshot, offered after logging.
  const [items, setItems] = useState<(MenuLine & { on: boolean })[]>(() =>
    (fromOrder ?? []).map((l) => ({ name: l.name, price: l.price, description: null, on: true })),
  )
  const [ordered, setOrdered] = useState<Place | null>(null)
  const [splitting, setSplitting] = useState(false)
  const [kind, setKind] = useState<VisitKind>(() => recall('visit', 'kind', 'dine_in'))
  const [people, setPeople] = useState(() => recall('visit', 'people', ''))
  const [pickedBy, setPickedBy] = useState('')
  const [occasion, setOccasion] = useState<'date' | 'celebration' | null>(null)
  // #147 meal from the clock (tap to change), #145 the wait for a table
  const [mealTime, setMealTime] = useState<MealTime>(() => mealTimeAt())
  const [wait, setWait] = useState<number | null>(null)

  const usual = picked ? usualSpend(picked.place_visits, people ? Number(people) || null : null) : null

  const options = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return places
      .filter((place) =>
        `${place.name} ${place.cuisine ?? ''} ${place.formatted_address ?? ''}`
          .toLowerCase()
          .includes(needle),
      )
      .map((place) => ({
        place,
        km:
          here && place.latitude !== null && place.longitude !== null
            ? distanceKm(here, { lat: place.latitude, lng: place.longitude })
            : null,
      }))
      .sort((a, b) => {
        if (a.km !== null && b.km !== null) return a.km - b.km
        if (a.km !== null) return -1
        if (b.km !== null) return 1
        // No location: want-to-try first (you're probably crossing one off), then newest.
        if (a.place.status !== b.place.status) return a.place.status === 'Want to try' ? -1 : 1
        return b.place.created_at.localeCompare(a.place.created_at)
      })
      .slice(0, 8)
  }, [places, query, here])

  function pick(place: Place) {
    haptic('select')
    setPickedId(place.id)
    setScore(
      inputValue(
        place.place_ratings.find((rating) => rating.user_id === userId),
        scale,
      ),
    )
  }

  async function log() {
    if (!picked) return
    const amount = spend.trim() ? Number(spend.replace(/[^0-9.]/g, '')) : null
    if (amount !== null && (!Number.isFinite(amount) || amount < 0 || amount > 100000))
      return toast.error('That amount looks off')
    const heads = people ? Number(people) : null
    if (heads !== null && (heads < 1 || heads > 50)) return toast.error('How many people? (1-50)')
    remember('visit', { kind, people })
    setBusy(true)
    const date = todayIso()
    const given = score ? (scale === '5' ? { score, points: null } : fromInput(score, scale)) : null
    const extra = v4
      ? {
          kind,
          people: heads,
          picked_by: pickedBy || null,
          occasion,
          score: given ? (given.points ?? given.score * 20) / 20 : null,
          meal_time: mealTime,
          wait_minutes: kind === 'dine_in' ? wait : null,
        }
      : {}
    // #113b your rating = this visit plus your earlier ones, recent ones counting most
    const weighted =
      v4 && given
        ? ratingFromVisits(
            [
              ...(picked.place_visits ?? []),
              { visited_on: date, score: (extra as any).score, created_by: userId },
            ],
            userId,
          )
        : null
    const saved = weighted ? ratingRow(weighted.value) : given
    const job: QuickLogJob = {
      id: crypto.randomUUID(),
      userId,
      placeId: picked.id,
      placeName: picked.name,
      date,
      spend: amount,
      extra,
      rating: saved
        ? { score: saved.score, points: saved.points, notes: mine?.notes ?? null }
        : null,
      v4,
    }
    const visit: PlaceVisit = {
      id: job.id,
      place_id: picked.id,
      visited_on: date,
      spend: amount,
      created_by: userId,
      ...extra,
    }
    let offline = false
    try {
      if (!demo) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) offline = true
        else
          try {
            await runQuickLog(supabase, job)
          } catch (error) {
            if (!isNetworkError(error)) throw error
            offline = true
          }
        // #75 No signal: keep it on the phone and send it when you're back online.
        if (offline) enqueue(job)
      }
      onUpdate({
        ...picked,
        status: 'Been',
        visited_on: date,
        place_visits: [...(picked.place_visits ?? []), visit],
        place_ratings: saved
          ? [
              ...picked.place_ratings.filter((rating) => rating.user_id !== userId),
              {
                ...(mine ?? {}),
                user_id: userId,
                score: saved.score,
                points: saved.points,
                notes: mine?.notes ?? null,
              },
            ]
          : picked.place_ratings,
      })
      haptic('success')
      track('quick_log', { offline, rated: !!saved, kind: (extra as any).kind ?? null })
      if (offline) toast(`Saved on your phone. ${picked.name} will sync when you’re back online`)
      else toast.success(`Logged ${picked.name}`)
      // What you ordered (from the receipt) → your dishes + the restaurant's shared menu.
      if (items.length && !offline) setOrdered(picked)
      else onClose()
    } catch (error: any) {
      toast.error(error?.message || 'Could not log that visit')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet label="Quick log" onClose={onClose}>
      {/* Round 108: once a place is picked, its photo across the top */}
      {picked && (
        <Photo path={placePhoto(picked)} seed={picked.name} emoji={placeEmoji(picked)} alt="" className="log-hero" />
      )}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Log a visit</p>
          <h2 className="font-serif text-3xl font-bold">
            {picked ? picked.name : 'Where are you eating?'}
          </h2>
          {picked && nextTime && (
            <p className="next-time-note rise-panel mt-2 text-sm">
              📌 <strong>Next time:</strong> {nextTime}
            </p>
          )}
        </div>
        <button className="icon-btn" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>

      {ordered ? (
        <div className="stagger mt-4 flex flex-col gap-3">
          <p className="font-semibold">What you ordered</p>
          <p className="text-sm text-muted-foreground">
            {fromOrder ? 'From your order on the table menu.' : 'From your receipt.'} Tick the right ones. They’re added to your dishes so you can rate
            them.
          </p>
          {items.map((item, i) => (
            <label
              key={i}
              className={`surface-soft flex items-center gap-3 ${item.on ? '' : 'opacity-50'}`}
            >
              <input
                type="checkbox"
                className="size-5 accent-[var(--primary)]"
                checked={item.on}
                onChange={(event) =>
                  setItems(items.map((x, j) => (j === i ? { ...x, on: event.target.checked } : x)))
                }
              />
              <span className="min-w-0 flex-1 truncate font-semibold">{item.name}</span>
              {item.price !== null && (
                <span className="text-sm text-muted-foreground">${item.price.toFixed(2)}</span>
              )}
            </label>
          ))}
          <button
            className="self-start text-sm font-semibold text-primary underline"
            onClick={() => setSplitting(true)}
          >
            🧾 Split the bill
          </button>
          {splitting && (
            <SplitBill
              placeName={ordered.name}
              items={items.filter((x) => x.on)}
              members={members}
              userId={userId}
              onClose={() => setSplitting(false)}
            />
          )}
          <div className="flex gap-2">
            <button className="secondary" onClick={onClose}>
              Skip
            </button>
            <button
              className="primary flex-1"
              disabled={busy || !items.some((x) => x.on)}
              onClick={async () => {
                const chosen = items.filter((x) => x.on)
                setBusy(true)
                try {
                  if (!demo) {
                    const have = new Set(
                      (ordered.dishes ?? []).map((d) => d.name.trim().toLowerCase()),
                    )
                    const rows = chosen
                      .filter((x) => !have.has(x.name.trim().toLowerCase()))
                      .map((x) => ({
                        place_id: ordered.id,
                        name: x.name.slice(0, 120),
                        price: x.price,
                        is_ai_suggestion: false,
                        created_by: userId,
                      }))
                    const { data, error } = rows.length
                      ? await supabase
                          .from('dishes')
                          .insert(rows)
                          .select('*,dish_ratings(score,points,user_id,notes)')
                      : { data: [], error: null }
                    if (error) throw error
                    onUpdate({ ...ordered, dishes: [...(ordered.dishes ?? []), ...(data ?? [])] })
                    // Receipts are strong evidence: they also feed the restaurant's shared menu.
                    if (v4) {
                      const shared = ordered.restaurant_id
                        ? { id: ordered.restaurant_id }
                        : await linkRestaurant(supabase, ordered.id).catch(() => null)
                      if (shared)
                        await shareDishes(supabase, shared.id, chosen, 'receipt').catch(() => 0)
                    }
                  }
                  haptic('success')
                  toast.success(
                    `Added ${chosen.length} dish${chosen.length === 1 ? '' : 'es'} to rate`,
                  )
                  onClose()
                } catch (error: any) {
                  toast.error(error?.message || 'Could not add those')
                } finally {
                  setBusy(false)
                }
              }}
            >
              Add {items.filter((x) => x.on).length} to our dishes
            </button>
          </div>
        </div>
      ) : !picked ? (
        <div className="stagger mt-4 flex flex-col gap-2">
          <input
            className="field"
            aria-label="Find one of your places"
            placeholder="Find one of your places"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {/* Round 105: your places as rows in one card */}
          {options.length > 0 && (
            <DnCard>
              {options.map(({ place, km }) => (
                <DnRow
                  key={place.id}
                  icon={<Photo path={placePhoto(place)} seed={place.name} emoji={placeEmoji(place)} alt="" className="place-thumb" />}
                  title={<span className="font-serif text-[1.05rem] font-normal">{place.name}</span>}
                  sub={[place.status, place.cuisine].filter(Boolean).join(' · ') || undefined}
                  right={
                    km !== null ? (
                      <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        <MapPin size={12} /> {away(km)}
                      </span>
                    ) : undefined
                  }
                  onClick={() => pick(place)}
                />
              ))}
            </DnCard>
          )}
          {!options.length && (
            <p className="text-sm text-muted-foreground">No places match that.</p>
          )}
          <button className="secondary mt-1" onClick={onAddNew}>
            <Plus size={18} /> Somewhere new
          </button>
          {onCookedAtHome && (
            <button
              className="text-sm font-semibold text-primary underline"
              onClick={onCookedAtHome}
            >
              🏠 Cooked at home instead?
            </button>
          )}
        </div>
      ) : (
        <div className="stagger mt-4 flex flex-col gap-4">
          <div className="surface flex flex-col items-center gap-1">
            <p className="text-sm text-muted-foreground">How was it?</p>
            <div className="quick-stars">
              <ScoreInput value={score} scale={scale} onChange={setScore} />
            </div>
            <p className="text-xs text-muted-foreground">Optional. You can rate later.</p>
          </div>
          <DnCard title="Details">
          <div className="flex flex-col gap-4 pb-4">
          <div className="flex flex-col gap-1 text-sm font-semibold">
            <label htmlFor="quick-spend">Spent (optional)</label>
            <div className="flex gap-2">
              <input
                id="quick-spend"
                className="field"
                inputMode="decimal"
                placeholder="$"
                value={spend}
                onChange={(event) => setSpend(event.target.value)}
              />
              {/* #74 read the total off the receipt (on the phone, free) */}
              <ReadPhotoButton
                label="Receipt or order"
                className="secondary shrink-0 !min-h-12 !px-3 text-sm"
                onText={(text) => {
                  const total = receiptTotal(text)
                  setItems(receiptItems(text).map((item) => ({ ...item, on: true })))
                  if (total === null) return toast('Couldn’t find a total. Type it in')
                  setSpend(total.toFixed(2))
                  toast(`Read $${total.toFixed(2)} from the receipt. Check it’s right`)
                }}
              />
            </div>
            {!spend.trim() && usual !== null && (
              <button
                type="button"
                className="secondary self-start !min-h-9 !px-3 text-xs"
                onClick={() => setSpend(String(usual))}
              >
                Usually about ${usual} here. Tap to fill
              </button>
            )}
          </div>
          {v4 && (
            <div className="flex flex-col gap-3">
              <div className="chip-row" role="radiogroup" aria-label="How you ate">
                {KINDS.map((item) => (
                  <button
                    key={item.id}
                    role="radio"
                    aria-checked={kind === item.id}
                    className={`chip chip-sm ${kind === item.id ? 'chip-active' : ''}`}
                    onClick={() => setKind(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="chip-row" role="radiogroup" aria-label="Meal">
                {MEAL_TIMES.map((item) => (
                  <button
                    key={item.id}
                    role="radio"
                    aria-checked={mealTime === item.id}
                    className={`chip chip-sm ${mealTime === item.id ? 'chip-active' : ''}`}
                    onClick={() => setMealTime(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {kind === 'dine_in' && (
                <div className="chip-row" role="radiogroup" aria-label="Wait for a table">
                  <span className="text-xs text-muted-foreground">Wait</span>
                  {WAITS.map((item) => (
                    <button
                      key={item.minutes}
                      role="radio"
                      aria-checked={wait === item.minutes}
                      className={`chip chip-sm ${wait === item.minutes ? 'chip-active' : ''}`}
                      onClick={() => setWait(wait === item.minutes ? null : item.minutes)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  className="field !w-24"
                  aria-label="How many people"
                  inputMode="numeric"
                  placeholder="People"
                  value={people}
                  onChange={(event) => setPeople(event.target.value.replace(/\D/g, '').slice(0, 2))}
                />
                {turns && members.length > 1 && (
                  <select
                    className="field !w-auto min-w-0 flex-1"
                    aria-label="Who picked this place"
                    value={pickedBy}
                    onChange={(event) => setPickedBy(event.target.value)}
                  >
                    <option value="">Who picked?</option>
                    {members.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.id === userId ? 'Me' : member.display_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="chip-row" role="group" aria-label="Occasion">
                {OCCASIONS.map((item) => (
                  <button
                    key={item.id}
                    aria-pressed={occasion === item.id}
                    className={`chip chip-sm ${occasion === item.id ? 'chip-active' : ''}`}
                    onClick={() => setOccasion(occasion === item.id ? null : item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          </div>
          </DnCard>
          <button className="primary" disabled={busy} onClick={log}>
            {busy ? 'Logging…' : 'Log it for today'}
          </button>
          <button
            className="text-sm text-muted-foreground underline"
            onClick={() => setPickedId(null)}
          >
            Pick a different place
          </button>
        </div>
      )}
    </Sheet>
  )
}
