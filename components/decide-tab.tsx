'use client'
import { EmptyCard } from './empty-art'
import { CriticArt } from './first-run-art'
import { useShowScore } from './score-input'
import { useEffect, useMemo, useState } from 'react'
import { CalendarSearch, ChevronRight, Dices, Footprints, Heart, Search, Telescope, Timer } from 'lucide-react'
import { toast } from 'sonner'
import type { Place, PlaceVisit, Profile } from '@/hooks/use-crumbs-data'
import { placeAverage } from './place-card'
import { DecideSpot } from './decide-spot'
import { NewNearby } from './new-nearby'
import { LastChance } from './last-chance'
import { TrendingNear } from './trending'
import { CravingButton } from './craving-button'
import { ChallengesCard, GroupGoalsCard } from './goals-cards'
import { WeatherNudge } from './weather-nudge'
import { TurnCard } from './turn-card'
import type { Group, HomeMeal, List } from '@/hooks/use-crumbs-data'
import type { DecideStore, Plan, SwipeSession } from '@/hooks/use-decide'
import { settingsOf } from '@/lib/ratings'
import { haptic } from '@/lib/motion'
import { Overlay } from './overlay'
import { NearbyOffList, centreOf } from './nearby-off-list'
import { DecideTogether } from './decide-together'
import { PlansCard, PlansPage, type PlanDraft } from './plans'
import { CrawlPlanner } from './crawl-planner'
import { FindDate } from './find-date'
import { NearbyRecs } from './nearby-recs'
import { LovedNearYou } from './loved-near-you'
import { beenAWhile, hiddenGems, sinceText } from '@/lib/smart-lists'
import { useGems } from '@/hooks/use-gems'
import { wrappedYears } from '@/lib/wrapped'
import { wrappedCard } from '@/lib/season'
import { mealTimeAt } from '@/lib/visit-rating'
import { pickLearning } from '@/lib/decide-more'
import { QuickDecide } from './quick-decide'
import { locate, openLocationSetup } from '@/lib/location'
import { DishFinder } from './dish-finder'
import { UnderlineTabs } from './underline-tabs'
import { DnBadge, DnCard, DnRow } from './diner-ui'
import { OutOf, PfHead, PfStrip, Photo, PhotoCard, placePhoto, placeEmoji } from './photo-first'

type Idea = { title: string; why: string }

/** Decide & Plan: what to eat next, challenges, and ideas. */
export function DecideTab({
  places,
  allPlaces,
  members = [],
  names = {},
  groupId,
  loading = false,
  onSelect,
  onSurprise,
  onWrapped,
  home = null,
  nearSlot,
  meals = [],
  userId,
  turns = false,
  weather = true,
  aiIdeas = true,
  decide,
  lists = [],
  onLists = () => {},
  group = null,
  supabase,
  demo = false,
  onShowOnMap = () => {},
  onPlaceAdded = () => {},
  onPlaceUpdated = () => {},
}: {
  onPlaceAdded?: (place: Place) => void
  /** #198 a visit logged from "Did you go?" */
  onPlaceUpdated?: (place: Place) => void
  /** #30/#40/#48 store (null until the v4 database update has run) */
  decide?: DecideStore | null
  lists?: List[]
  onLists?: (lists: List[]) => void
  group?: Group | null
  supabase?: any
  demo?: boolean
  onShowOnMap?: (listId: string) => void
  /** #109 admin switch */
  aiIdeas?: boolean
  meals?: HomeMeal[]
  userId?: string
  /** #37 group setting */
  turns?: boolean
  /** #35 group setting */
  weather?: boolean
  places: Place[]
  /** Unmasked places (blind ratings) for challenges, which only count visits. */
  allPlaces: Place[]
  members?: Profile[]
  names?: Record<string, string>
  groupId: string
  loading?: boolean
  onSelect: (place: Place) => void
  onSurprise: () => void
  /** #61 open Crumbs Wrapped (teaser card in Dec–Feb) */
  onWrapped?: () => void
  home?: { lat: number; lng: number } | null
  /** Round 77: "Near: Office ▾" (where Decide measures from) */
  nearSlot?: React.ReactNode
}) {
  const show = useShowScore()
  const [page, setPage] = useState<'together' | 'plans' | 'crawl' | 'discover' | null>(null)
  // Discover: places to eat near you that aren't on your list (your location, else home).
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  function openDiscover() {
    haptic('select')
    setPage('discover')
    setHere(null)
    setLocating(true)
    locate().then((fix) => {
      setHere(fix ?? home ?? centreOf(allPlaces))
      setLocating(false)
    })
  }
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [draft, setDraft] = useState<PlanDraft | null>(null)
  const openPlace = (place: Place) => {
    setPage(null)
    onSelect(place)
  }
  async function planFromVote(placeId: string, session: SwipeSession) {
    if (!decide) return
    const linked = decide.plans.find((p) => p.session_id === session.id)
    if (linked) {
      await decide.savePlan({ ...linked, place_id: placeId })
      decide.closeSession(session.id)
      toast.success('Place added to the plan')
    } else setDraft({ title: session.title ?? '', place_id: placeId, session_id: session.id })
    setPage('plans')
  }
  async function voteForPlan(plan: Plan) {
    if (!decide) return
    const existing = plan.session_id && decide.sessions.find((s) => s.id === plan.session_id)
    if (existing) {
      setSessionId(existing.id)
      return setPage('together')
    }
    const pool = places.filter(
      (p) => p.status === 'Want to try' && p.business_status !== 'CLOSED_PERMANENTLY',
    )
    const from = pool.length >= 2 ? pool : places
    if (from.length < 2) return toast('Add a few places first')
    const ids = [...from]
      .sort(() => Math.random() - 0.5)
      .slice(0, 15)
      .map((p) => p.id)
    const session = await decide.startSession(plan.title, ids)
    if (!session) return
    await decide.savePlan({ ...plan, session_id: session.id })
    setSessionId(session.id)
    setPage('together')
  }
  const openVotes = decide?.sessions.filter((s) => s.status === 'open').length ?? 0
  const [ideas, setIdeas] = useState<Idea[]>([])
  const [thinking, setThinking] = useState(false)
  const [quick, setQuick] = useState(false)

  // #61 Wrapped teaser while Wrapped is open (#333: it used to show in February too, when
  // Wrapped had already closed)
  const wrapYear = useMemo(() => wrappedCard(wrappedYears(places))?.year ?? null, [places])
  // #33 favourites you haven't been back to in 3+ months
  const whileAgo = useMemo(() => beenAWhile(places), [places])
  const gemCounts = useGems(places, supabase, demo)
  // The Decide & Plan card works from day one; the smart list waits for 5+ groups on Crumbs.
  const gems = useMemo(() => hiddenGems(places, gemCounts, 1), [places, gemCounts])
  const insights = useMemo(() => {
    const rated = places.filter((place) => place.place_ratings.length)
    const favourites = rated
      .filter((place) => placeAverage(place) >= 4)
      .sort((a, b) => placeAverage(b) - placeAverage(a))
      .slice(0, 3)
    const disagreements = rated.filter((place) => {
      const scores = place.place_ratings.map((rating) => rating.score)
      return scores.length > 1 && Math.max(...scores) - Math.min(...scores) >= 2
    })
    const cuisineScores = new Map<string, number[]>()
    rated.forEach((place) => {
      if (place.cuisine) {
        cuisineScores.set(place.cuisine, [
          ...(cuisineScores.get(place.cuisine) ?? []),
          placeAverage(place),
        ])
      }
    })
    const topCuisines = [...cuisineScores.entries()]
      .map(([cuisine, scores]) => ({
        cuisine,
        average: scores.reduce((a, b) => a + b, 0) / scores.length,
      }))
      .filter((item) => item.average >= 3.5)
      .sort((a, b) => b.average - a.average)
      .slice(0, 3)
    const liked = new Set(topCuisines.map((item) => item.cuisine))
    // #133 cuisines from plans you called good picks count as liked; bad picks don't
    const learned = pickLearning(decide?.plans ?? [], places)
    learned.good.forEach((c) => liked.add(c))
    learned.bad.forEach((c) => liked.delete(c))
    const wishlist = places.filter((place) => place.status === 'Want to try')
    const picks = [
      ...wishlist.filter((place) => place.cuisine && liked.has(place.cuisine)),
      ...wishlist.filter((place) => !(place.cuisine && liked.has(place.cuisine))),
    ].slice(0, 3)
    return { rated, favourites, disagreements, topCuisines, picks, liked }
  }, [places, decide?.plans])

  // E30 (Round 77): ideas are kept for the day (per group), so asking again doesn't spend AI
  // allowance on the same answer.
  const ideasKey = `crumbs-ideas-${groupId}-${new Date().toLocaleDateString('en-CA')}`
  useEffect(() => {
    try {
      const saved = localStorage.getItem(ideasKey)
      if (saved) setIdeas(JSON.parse(saved))
    } catch {}
  }, [ideasKey])
  async function getIdeas() {
    setThinking(true)
    try {
      const taste = insights.rated
        .map(
          (place) =>
            `${place.name} (${place.cuisine ?? 'cuisine unknown'}): ${place.place_ratings
              .map((rating) => `${names[rating.user_id] ?? 'Someone'} ${rating.score}/5`)
              .join(', ')}`,
        )
        .join('\n')
        .slice(0, 3900)
      const response = await fetch('/api/recommend', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ taste }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      setIdeas(result.ideas)
      try {
        localStorage.setItem(ideasKey, JSON.stringify(result.ideas))
      } catch {}
    } catch (error: any) {
      toast.error(error?.message || 'Could not get ideas')
    } finally {
      setThinking(false)
    }
  }

  const [allFavs, setAllFavs] = useState(false)
  const [section, setSection] = useState<'decide' | 'plan' | 'foryou'>('decide')
  const [finding, setFinding] = useState(false)
  // #412 (Round 159)
  const [dating, setDating] = useState(false)
  return (
    <section className="stagger flex flex-col gap-4">
      <div>
        {/* Round 108: the same big serif title as Places */}
        <h1 className="app-title">Decide</h1>
        {nearSlot && <div className="mt-2 empty:hidden">{nearSlot}</div>}
      </div>
      {/* D4 (Round 83): Decide · Plan · For you */}
      <UnderlineTabs
        seg
        label="Decide and plan"
        value={section}
        onChange={setSection}
        tabs={[
          { id: 'decide', label: 'Decide' },
          { id: 'plan', label: 'Plan' },
          { id: 'foryou', label: 'For you' },
        ]}
      />
      {section === 'decide' && (
      <>

      {!loading && weather && <WeatherNudge places={places} home={home} onSelect={onSelect} />}

      {/* #365 / #368 (Round 140): Tonight shares its spot with polls, patios and old favourites */}
      {!loading && (
        <DecideSpot
          places={places}
          members={members}
          groupId={groupId}
          userId={userId}
          names={names}
          supabase={supabase}
          demo={demo}
          weatherOn={weather}
          home={home}
          onOpen={onSelect}
        />
      )}
      <button className="primary" onClick={onSurprise}>
        <Dices size={20} /> Surprise us
      </button>
      {/* Round 105: rows in cards instead of a grid of boxed buttons */}
      <DnCard title="Pick together">
        {decide?.enabled && (
          <DnRow
            icon={<Heart size={20} />}
            title="Decide together"
            sub="Swipe to match, vote on a list, pick by occasion"
            right={
              <span className="flex items-center gap-2">
                {openVotes > 0 && <DnBadge n={openVotes} />}
                <ChevronRight size={18} className="dn-row-chev" aria-hidden="true" />
              </span>
            }
            onClick={() => {
              haptic('select')
              setSessionId(null)
              setPage('together')
            }}
          />
        )}
        <DnRow
          icon={<Timer size={20} />}
          title="Decide in 60 seconds"
          sub="Quick yes or no on a few places"
          onClick={() => {
            haptic('select')
            setQuick(true)
          }}
        />
        <CravingButton groupId={groupId} row />
      </DnCard>
      {quick && (
        <QuickDecide
          places={places}
          onClose={() => setQuick(false)}
          onPick={(place) => {
            setQuick(false)
            onSelect?.(place)
          }}
          onPlan={
            decide?.enabled
              ? async (place) => {
                  const at = new Date()
                  at.setHours(Math.max(at.getHours() + 1, 19), 0, 0, 0)
                  const id = await decide.savePlan({
                    title: `Tonight at ${place.name}`,
                    starts_at: at.toISOString(),
                    place_id: place.id,
                  })
                  if (id) toast.success('Plan made. Everyone can say if they’re in')
                  setQuick(false)
                }
              : undefined
          }
        />
      )}
      <DnCard title="Go out">
        {decide?.enabled && (
          <DnRow
            icon={<Footprints size={20} />}
            title="Food crawl"
            sub="A few stops in one outing"
            onClick={() => {
              haptic('select')
              setPage('crawl')
            }}
          />
        )}
        {decide?.enabled && (
          <DnRow
            icon={<Telescope size={20} />}
            title="Discover nearby"
            sub="Places your groups haven’t tried"
            onClick={openDiscover}
          />
        )}
        {/* U1 (Round 82): find a dish across Crumbs */}
        <DnRow
          icon={<Search size={20} />}
          title="Find a dish"
          sub="See which places on Crumbs have it"
          onClick={() => {
            haptic('select')
            setFinding(true)
          }}
        />
      </DnCard>
      {finding && (
        <Overlay back="Decide" label="Find a dish" title="Find a dish" onClose={() => setFinding(false)}>
          <DishFinder supabase={supabase} demo={demo} />
        </Overlay>
      )}
      </>
      )}
      {section === 'plan' && (
      <>
      {decide?.enabled && (
        <DnCard title="When?">
          <DnRow icon={<CalendarSearch size={20} />} title="Find a date" sub="Everyone ticks the nights they’re free"
            onClick={() => { haptic('select'); setDating(true) }} />
        </DnCard>
      )}
      {dating && decide && <FindDate store={decide} onClose={() => setDating(false)} onDone={() => { setDating(false); setPage('plans') }} />}
      {decide?.enabled && (
        <PlansCard
          store={decide}
          places={allPlaces}
          userId={userId}
          onOpen={() => setPage('plans')}
          onWent={async (plan, place) => {
            // #198 log the visit on the plan's day, then open the place to rate it
            const at = new Date(plan.starts_at!)
            const pad = (n: number) => String(n).padStart(2, '0')
            const day = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`
            let visit: PlaceVisit = {
              id: crypto.randomUUID(),
              place_id: place.id,
              visited_on: day,
              spend: null,
              created_by: userId,
              kind: 'dine_in',
              people: plan.party ?? null,
              meal_time: mealTimeAt(at),
            }
            if (!demo) {
              const { id, ...row } = visit
              void id
              const { data, error } = await supabase
                .from('place_visits')
                .insert(row)
                .select('*')
                .single()
              if (error) return toast.error(error.message)
              visit = data
              if (place.status !== 'Been')
                await supabase.from('places').update({ status: 'Been' }).eq('id', place.id)
            }
            const updated: Place = {
              ...place,
              status: 'Been',
              visited_on: day > (place.visited_on ?? '') ? day : place.visited_on,
              place_visits: [...(place.place_visits ?? []), visit],
            }
            onPlaceUpdated(updated)
            toast.success(`Logged ${place.name}. How was it?`)
            onSelect?.(updated)
          }}
        />
      )}
      {!loading && turns && (
        <TurnCard
          places={allPlaces}
          meals={meals}
          members={members}
          userId={userId}
          names={names}
        />
      )}
      <ChallengesCard places={allPlaces} />
      {(decide?.enabled || demo) && groupId && (
        <GroupGoalsCard
          groupId={groupId}
          places={allPlaces}
          meals={meals}
          supabase={supabase}
          demo={demo}
          year={new Date().getFullYear()}
        />
      )}
      </>
      )}
      {section === 'foryou' && (
      <>
      {!places.length && (
        <EmptyCard art={<CriticArt />} title="Your ideas are waiting">
          Add and rate a few places and Crumbs learns what you like.
        </EmptyCard>
      )}

      {wrapYear && onWrapped && (
        <button className="surface wrap-teaser text-left" onClick={onWrapped}>
          <span className="text-3xl" aria-hidden="true">
            🎁
          </span>
          <span>
            <span className="block font-serif text-2xl font-bold">Your {wrapYear} Wrapped</span>
            <span className="block text-sm opacity-90">Your year in food, ready to share</span>
          </span>
        </button>
      )}

      {/* #379 (Round 144) */}
      <LastChance groupId={groupId} places={allPlaces} supabase={supabase} demo={demo} onSelect={onSelect} />
      {/* #367 (Round 141) */}
      <NewNearby places={allPlaces} home={home} demo={demo} />
      {/* #378 (Round 145) */}
      <TrendingNear places={allPlaces} home={home} supabase={supabase} demo={demo} onSelect={onSelect} />

      {whileAgo.length > 0 && (
        <div className="surface flex flex-col gap-3">
          <h3 className="card-heading">Been a while</h3>
          {whileAgo.slice(0, 3).map(({ place, last }) => (
            <button
              key={place.id}
              className="surface-soft flex items-center justify-between gap-2 text-left"
              onClick={() => onSelect?.(place)}
            >
              <span className="min-w-0">
                <span className="block font-semibold">{place.name}</span>
                <span className="block text-sm text-muted-foreground">
                  Last time {sinceText(last!)}. You loved it
                </span>
              </span>
              <span className="font-serif text-xl text-primary">{show(placeAverage(place))}</span>
            </button>
          ))}
        </div>
      )}

      {gems.length > 0 && (
        // Round 109: rows with a round photo, like your places
        <section className="flex flex-col gap-2">
          <PfHead title={`Hidden gem${gems.length > 1 ? 's' : ''}`} />
          <div className="pf-group">
            {gems.slice(0, 2).map((place) => {
              const saved = gemCounts?.saved[place.restaurant_id!] ?? 1
              return (
                <button key={place.id} className="place-row text-left" onClick={() => onSelect?.(place)}>
                  <Photo path={placePhoto(place)} seed={place.name} emoji={placeEmoji(place)} alt="" className="place-thumb" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-serif text-lg leading-tight">{place.name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {saved <= 1
                        ? 'Only your group has found it on Crumbs'
                        : 'Only one other group has found it on Crumbs'}
                    </span>
                  </span>
                  {placeAverage(place) > 0 && <OutOf value={show(placeAverage(place))} />}
                </button>
              )
            })}
          </div>
        </section>
      )}

      {insights.picks.length > 0 && (
        // Round 109: photo cards you swipe sideways, like Want to try
        <section className="flex flex-col gap-3">
          <PfHead title="Next up from your list" />
          <PfStrip>
            {insights.picks.map((place) => (
              <PhotoCard
                key={place.id}
                title={place.name}
                sub={
                  place.cuisine && insights.liked.has(place.cuisine)
                    ? `You both rate ${place.cuisine} highly`
                    : place.cuisine || 'On your list'
                }
                path={placePhoto(place)}
                seed={place.name} emoji={placeEmoji(place)}
                onClick={() => onSelect?.(place)}
              />
            ))}
          </PfStrip>
        </section>
      )}

      {/* U22 (Round 96) */}
      {!loading && <LovedNearYou supabase={supabase} demo={demo} />}

      {!loading && (
        <NearbyRecs
          places={places}
          groupId={groupId}
          userId={userId}
          supabase={supabase}
          demo={demo}
          onSelect={onSelect}
          onAdded={onPlaceAdded}
        />
      )}

      {insights.favourites.length > 0 && (
        <section className="flex flex-col gap-2">
          <PfHead
            title="Group favourites"
            action={
              insights.favourites.length > 3
                ? allFavs
                  ? 'Show less'
                  : `See all ${insights.favourites.length}`
                : undefined
            }
            onAction={() => setAllFavs((v) => !v)}
          />
          <div className="pf-group">
            {(allFavs ? insights.favourites : insights.favourites.slice(0, 3)).map((place) => (
              <button key={place.id} className="place-row text-left" onClick={() => onSelect?.(place)}>
                <Photo path={placePhoto(place)} seed={place.name} emoji={placeEmoji(place)} alt="" className="place-thumb" />
                <span className="min-w-0 flex-1 truncate font-serif text-lg leading-tight">{place.name}</span>
                <OutOf value={show(placeAverage(place))} />
              </button>
            ))}
          </div>
        </section>
      )}

      {insights.topCuisines.length > 0 && (
        <div className="surface">
          <h3 className="card-heading">Your tastes</h3>
          <p className="mt-3 text-sm">
            You lean towards{' '}
            <strong>{insights.topCuisines.map((item) => item.cuisine).join(', ')}</strong>.
          </p>
        </div>
      )}

      {insights.disagreements.length > 0 && (
        <div className="surface">
          <h3 className="card-heading">Hot takes</h3>
          <p className="mt-3 text-sm">
            You disagree on{' '}
            <strong>{insights.disagreements.map((place) => place.name).join(', ')}</strong>.
          </p>
        </div>
      )}

      {aiIdeas && (
        <div className="surface flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="card-heading">AI ideas</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Cuisines and dishes to try next. These are ideas, not verified restaurants.
              </p>
            </div>
            <button
              className="primary shrink-0"
              disabled={thinking || !insights.rated.length}
              onClick={getIdeas}
            >
              {thinking ? 'Thinking…' : ideas.length ? 'Refresh' : 'Get ideas'}
            </button>
          </div>
          {!insights.rated.length && (
            <p className="text-sm text-muted-foreground">Rate a place first to unlock ideas.</p>
          )}
          {ideas.map((idea) => (
            <div className="surface-soft" key={idea.title}>
              <p className="font-semibold">{idea.title}</p>
              <p className="text-sm text-muted-foreground">{idea.why}</p>
            </div>
          ))}
        </div>
      )}
      </>
      )}
      {page === 'together' && decide && (
        <Overlay back="Decide" label="Decide together" title="Decide together" onClose={() => setPage(null)}>
          <DecideTogether
            store={decide}
            places={places}
            members={members}
            userId={userId}
            names={names}
            lists={lists}
            tags={settingsOf(group).tags}
            initialSessionId={sessionId}
            onOpenPlace={openPlace}
            onPlan={planFromVote}
          />
        </Overlay>
      )}
      {page === 'discover' && (
        <Overlay back="Decide" label="Discover nearby" title="Discover nearby" onClose={() => setPage(null)}>
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Places to eat around you that aren’t on your list yet. Add one and it goes on Want to
              try.
            </p>
            {here ? (
              <NearbyOffList
                center={here}
                auto
                max={12}
                places={allPlaces}
                supabase={supabase}
                demo={demo}
                groupId={groupId}
                userId={userId}
                addLabel="Want to try"
                onAdded={(place) => {
                  onPlaceAdded(place)
                  toast.success(`${place.name} added to Want to try`)
                }}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                {locating ? (
                  'Finding where you are…'
                ) : (
                  <>
                    Crumbs can’t see your location.{' '}
                    <button
                      type="button"
                      className="font-semibold text-primary underline"
                      onClick={openLocationSetup}
                    >
                      Location setup
                    </button>{' '}
                    shows how to allow it, or set Home in Settings.
                  </>
                )}
              </p>
            )}
          </div>
        </Overlay>
      )}
      {page === 'plans' && decide && (
        <Overlay
          back="Decide"
          label="Plans"
          title="Plans"
          onClose={() => {
            setDraft(null)
            setPage(null)
          }}
        >
          <PlansPage
            store={decide}
            places={allPlaces}
            members={members}
            userId={userId}
            names={names}
            draft={draft}
            onDraft={setDraft}
            onOpenPlace={openPlace}
            onVoteForPlace={voteForPlan}
          />
        </Overlay>
      )}
      {page === 'crawl' && (
        <Overlay back="Decide" label="Food crawls" title="Food crawls" onClose={() => setPage(null)}>
          <CrawlPlanner
            lists={lists}
            places={allPlaces}
            groupId={groupId}
            userId={userId}
            supabase={supabase}
            demo={demo}
            onLists={onLists}
            onOpenPlace={openPlace}
            onShowOnMap={(id) => {
              setPage(null)
              onShowOnMap(id)
            }}
            onPlaceAdded={onPlaceAdded}
          />
        </Overlay>
      )}
    </section>
  )
}
