'use client'
import { EmptyCard } from './empty-art'
import { FriendsArt } from './first-run-art'
import { useState } from 'react'
import { Bookmark, CalendarDays, CookingPot, House, Star, UserPlus, UtensilsCrossed } from 'lucide-react'
import { DnCard } from './diner-ui'
import { Photo, placePhoto, placeEmoji } from './photo-first'
import type { HomeMeal, Place, Profile } from '@/hooks/use-crumbs-data'
import { useSocial, type Activity } from '@/hooks/use-social'
import { milestones, onThisDay } from '@/lib/memories'
import { KINDS, OCCASIONS } from './visits-panel'
import { ReactionBar, timeAgo } from './social'
import { Overlay } from './overlay'

/** Who did it, on the photo's corner: their profile photo, or the first letter of their name
 * (yours too: "You" used to show a Y). */
function FeedWho({ member, name, me }: { member?: Profile; name: string; me: boolean }) {
  const label = (member?.display_name || name).trim()
  return (
    <span className={me ? 'feed-who feed-who-me' : 'feed-who'}>
      {member?.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={member.avatar_url} alt="" referrerPolicy="no-referrer" />
      ) : (
        (label[0] ?? '?').toUpperCase()
      )}
    </span>
  )
}

// Round 105: plain line icons, like the rest of the clean look
const ICON: Record<string, React.ReactNode> = {
  place_added: <Bookmark size={19} />,
  rated: <Star size={19} />,
  visited: <UtensilsCrossed size={19} />,
  meal_added: <House size={19} />,
  cooked: <CookingPot size={19} />,
  joined: <UserPlus size={19} />,
  planned: <CalendarDays size={19} />,
}
const WEEK = 7 * 24 * 60 * 60 * 1000

/**
 * #45 Group feed: what everyone's been up to, with reactions and comments (#11).
 * `places` is what you're allowed to see (blind ratings hide scores you haven't earned yet).
 */
export function ActivityFeed({
  places,
  meals,
  names,
  userId,
  members = [],
  onSelect,
}: {
  places: Place[]
  meals: HomeMeal[]
  names: Record<string, string>
  userId?: string
  /** for each person's photo (or their real initial) on the corner of a row */
  members?: Profile[]
  onSelect: (place: Place) => void
}) {
  const social = useSocial()
  // The card shows the latest 6; "See all" opens the 30 most recent on their own page.
  const [all, setAll] = useState(false)
  // when the feed was opened, for splitting this week from earlier
  const [now] = useState(() => Date.now())
  if (!social?.enabled) return null
  const items = social.activity.slice(0, 6)
  const recent = social.activity.slice(0, 30)

  function describe(item: Activity) {
    const who = item.actor === userId ? 'You' : (names[item.actor ?? ''] ?? 'Someone')
    const place = places.find((p) => p.id === item.place_id)
    const meal = meals.find((m) => m.id === item.meal_id)
    const placeName = place?.name ?? 'a place'
    switch (item.kind) {
      case 'place_added':
        return `${who} added ${placeName}${item.detail.status === 'Want to try' ? ' to try' : ''}`
      case 'rated': {
        // Blind ratings: only show the score if you can already see ratings for this place.
        const canSee =
          item.actor === userId || !!place?.place_ratings.some((r) => r.user_id === item.actor)
        return canSee && item.detail.score
          ? `${who} rated ${placeName} ${'★'.repeat(item.detail.score)}`
          : `${who} rated ${placeName}${place && item.actor !== userId ? ' (rate it to see)' : ''}`
      }
      case 'visited': {
        const kind = KINDS.find((k) => k.id === item.detail.kind && k.id !== 'dine_in')
        const occasion = OCCASIONS.find((o) => o.id === item.detail.occasion)
        return `${who} logged a visit to ${placeName}${kind ? ` (${kind.label.replace(/^\S+\s/, '')})` : ''}${occasion ? ` · ${occasion.label}` : ''}${item.detail.milestone ? ` · 🏆 ${item.detail.milestone}` : ''}`
      }
      case 'meal_added':
        return `${who} added ${meal?.name ?? 'a home meal'}${item.detail.status === 'Want to cook' ? ' to cook' : ''}`
      case 'cooked':
        return `${who} cooked ${meal?.name ?? 'something'} at home`
      case 'joined':
        return `${who} joined the group`
      case 'planned':
        return `${who} planned ${item.detail.title ?? 'a dinner'}`
      default:
        return `${who} did something`
    }
  }

  const row = (item: Activity) => {
    const place = places.find((p) => p.id === item.place_id)
    const meal = meals.find((m) => m.id === item.meal_id)
    const who = item.actor === userId ? 'You' : (names[item.actor ?? ''] ?? 'Someone')
    return (
      <div key={item.id} className="feed-item flex gap-3">
        {/* Round 108: the place's (or meal's) photo with who did it on the corner */}
        {place || meal ? (
          <span className="feed-photo" aria-hidden="true">
            <Photo
              path={place ? placePhoto(place) : meal?.photo_path}
              seed={place?.name ?? meal?.name ?? item.id}
              emoji={place ? placeEmoji(place) : undefined}
              alt=""
              className="feed-photo-img"
            />
            <FeedWho
              member={members.find((m) => m.id === item.actor)}
              name={names[item.actor ?? ''] ?? (item.actor === userId ? '' : who)}
              me={item.actor === userId}
            />
          </span>
        ) : (
          <span className="feed-icon" aria-hidden="true">
            {ICON[item.kind] ?? '•'}
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {place ? (
            <button
              className="text-left text-sm font-semibold"
              onClick={() => {
                setAll(false)
                onSelect(place)
              }}
            >
              {describe(item)}
            </button>
          ) : (
            <p className="text-sm font-semibold">{describe(item)}</p>
          )}
          <span className="text-xs text-muted-foreground">{timeAgo(item.created_at)}</span>
          <ReactionBar target={`activity:${item.id}`} names={names} />
        </div>
      </div>
    )
  }

  // Round 105: this week's things in one card, older ones in another
  const thisWeek = items.filter((item) => now - new Date(item.created_at).getTime() < WEEK)
  const earlier = items.filter((item) => now - new Date(item.created_at).getTime() >= WEEK)
  return (
    <>
      {items.length === 0 && (
        <EmptyCard art={<FriendsArt />} title="Nothing new yet">
          Adds, ratings, visits and home cooking from your group show up here.
        </EmptyCard>
      )}
      {thisWeek.length > 0 && (
        <DnCard title="This week" className="feed-card">
          {thisWeek.map(row)}
        </DnCard>
      )}
      {earlier.length > 0 && (
        <DnCard title={thisWeek.length ? 'Earlier' : 'What’s new'} className="feed-card">
          {earlier.map(row)}
        </DnCard>
      )}
      {social.activity.length > items.length && (
        <button className="secondary" onClick={() => setAll(true)}>
          See all activity
        </button>
      )}
      {all && (
        <Overlay label="Activity" title="Activity" onClose={() => setAll(false)}>
          <DnCard className="feed-card">
            {recent.map(row)}
            <p className="pb-4 text-xs text-muted-foreground">The 30 most recent things in the group.</p>
          </DnCard>
        </Overlay>
      )}
    </>
  )
}
/** #69 On this day + #70 milestones. Hidden when there's nothing to show. */
export function MemoriesCard({
  places,
  meals,
  onSelect,
}: {
  places: Place[]
  meals: HomeMeal[]
  onSelect: (place: Place) => void
}) {
  const today = onThisDay(places, meals)
  const marks = milestones(places).slice(0, 6)
  if (!today.length && !marks.length) return null
  return (
    <div className="surface memories-card flex flex-col gap-3">
      <h3 className="font-serif text-2xl font-bold">Memories</h3>
      {today.map((memory) => {
        const place = places.find((p) => p.id === memory.placeId)
        return (
          // Round 108: On this day as a photo card
          <button
            key={memory.key}
            className="memory-photo text-left"
            disabled={!place}
            onClick={() => place && onSelect(place)}
          >
            <Photo
              path={place ? placePhoto(place) : meals.find((m) => m.id === memory.mealId)?.photo_path}
              seed={place?.name ?? memory.key}
              alt=""
              className="memory-photo-img"
            />
            <span className="memory-photo-tag">
              {memory.yearsAgo === 1 ? 'A year ago' : `${memory.yearsAgo} years ago`}
              {memory.on.slice(5) !== new Date().toISOString().slice(5, 10)
                ? ' this week'
                : ' today'}
            </span>
            <span className="memory-photo-text">{memory.text}</span>
          </button>
        )
      })}
      {marks.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
            Milestones
          </p>
          {marks.map(({ place, visit }) => (
            <button
              key={visit.id}
              className="flex items-center gap-3 text-left"
              onClick={() => onSelect(place)}
            >
              <span className="feed-icon" aria-hidden="true">
                {visit.milestone ? '🏆' : visit.occasion === 'date' ? '💕' : '🎉'}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">
                  {visit.milestone ||
                    OCCASIONS.find((o) => o.id === visit.occasion)?.label.replace(/^\S+\s/, '')}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {place.name} ·{' '}
                  {new Date(`${visit.visited_on}T12:00:00`).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
