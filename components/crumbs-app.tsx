'use client'
import { identify, resetAnalytics, track } from '@/lib/analytics'
import { GroupBadge } from './group-badge'
import dynamic from 'next/dynamic'
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  Bookmark,
  CheckCheck,
  ChevronDown,
  CookingPot,
  Dices,
  Map as MapIcon,
  Plus,
  Search,
  Users,
  UtensilsCrossed,
  X,
  Lock,
} from 'lucide-react'
import { toast } from 'sonner'
import { Wordmark } from './wordmark'
import { useCrumbsData, type List, type Place } from '@/hooks/use-crumbs-data'
import { PlaceCard, placeAverage } from './place-card'
import { EmptyMap, GettingStarted } from './getting-started'
import { MapsProvider } from './maps-provider'
import { notifyMates } from '@/lib/push'
import { takePending, takePendingList } from '@/lib/pending-add'
import { askConfirm } from '@/lib/ask'
import { HoursRefresher } from './place-hours'
import { maskRatings, mergeMasked, openStatus } from '@/lib/place-info'
import { haptic, motionAllowed, useMotionPrefs } from '@/lib/motion'
import { distanceKm } from '@/lib/stats'
import { useUserLocation } from '@/lib/use-user-location'
import { cleanCode, invitePath, isJoinCode, pendingInvite } from '@/lib/invite'
import { BUILD_ID, SiteNotice } from './site-notice'
import { PLACE_FOR, keep, kept } from '@/lib/resume'
import { doing, watchRestarts, type Restart } from '@/lib/restarts'
import { ConsentScreen, useConsentNeeded } from './consent-screen'
import { FromPicker } from './from-picker'
import { useGrow } from '@/lib/use-grow'
import { resolveFrom, saveFrom, savedFrom, type FromChoice } from '@/lib/anchor'
import { Collage, OnGroup, OnboardPage, TopPill } from './onboarding'
import { ChevronRight } from 'lucide-react'
import { NotifyWhenIn } from './notify-when-in'
import { StorageWarning } from './storage-warning'
import { WrappedCard } from './wrapped-card'
// #334: the picture loads only when "Nothing matches" shows
const PlateArt = dynamic(() => import('./empty-art').then((m) => m.PlateArt), { ssr: false })
import { headGuess } from '@/lib/value'
import { undoableDelete } from '@/lib/undoable'
import { UnderlineTabs } from './underline-tabs'
import { YoureHere } from './youre-here'
import { StatusRow } from './places-filter'
import { MotionList } from './motion-list'
import { Sheet } from './sheet'
import { DnCard, DnRow } from './diner-ui'
import { PfHead, PfStrip, PhotoCard, placeEmoji, placePhoto } from './photo-first'
import { openAtLabel, openAtMatches, type OpenAt } from '@/lib/open-at'
import { ATTRS, FILTER_ATTRS, hasAllFacts } from '@/lib/good-to-know'
import { ProfileButton, ProfileHub, type HubPage } from './profile-hub'
import { SocialContext, useSocialStore } from '@/hooks/use-social'
import { ScaleContext } from './score-input'
import { useFlags } from '@/hooks/use-flags'
import { useDecide } from '@/hooks/use-decide'
import { installErrorReporter } from '@/lib/report-errors'
import { flushQueue } from '@/lib/offline-queue'
import { flushPhotos } from '@/lib/photo-queue'
import { forgetGroupFrom, groupFrom } from '@/lib/group-from'
import { AboutYouScreen, useAboutYou } from './about-you'
import { addFoundPlace } from '@/lib/add-found'
import { fromShare } from '@/lib/maps-link'
import { inArea } from '@/lib/decide-more'
import { catchUpSeen, isNewMember } from '@/lib/catch-up'
import { CatchUpCard } from './catch-up-card'
import { tourDone } from '@/lib/guidebook'
import { GroupActions } from './group-actions'
import { listEmoji } from '@/lib/group-look'
import { cuisineWords, searchAll } from '@/lib/search-all'
import { settingsOf } from '@/lib/ratings'
import { middleOf, openLocationSetup, startAutoLocation } from '@/lib/location'
import { areaChoices, groupAnchor } from '@/lib/areas'
import { LegalLinks } from '@/components/legal-page'
import { orderSpaces } from '@/lib/spaces'
import { inTry } from '@/lib/demo'

// Screens and sheets load on demand (then all get fetched quietly once the app is idle),
// so the first paint only carries the Places list.
const load = {
  map: () => import('./map-tab'),
  lists: () => import('./lists-tab'),
  decide: () => import('./decide-tab'),
  group: () => import('./group-tab'),
  home: () => import('./home-tab'),
  place: () => import('./place-sheet'),
  add: () => import('./add-place-sheet'),
  surprise: () => import('./surprise-sheet'),
  quickLog: () => import('./quick-log-sheet'),
  drafts: () => import('./drafts-review'),
  guide: () => import('./guidebook'),
}
function PaneSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-12" />
      <div className="skeleton h-40" />
      <div className="skeleton h-28" />
    </div>
  )
}
/** Round 165: the app's own outline while it opens, so it fills in instead of jumping from a blank page. */
function AppOpening() {
  return (
    <main className="app-main min-h-screen bg-background pb-28" aria-busy="true">
      <p className="sr-only" role="status">
        Loading Crumbs…
      </p>
      <div className="app-column mx-auto max-w-6xl px-4 sm:px-8" aria-hidden="true">
        <div className="app-header">
          <span className="skeleton opening-line" />
          <span className="skeleton opening-dot" />
          <span className="skeleton opening-dot" />
        </div>
        <span className="skeleton opening-title" />
        <span className="skeleton opening-tabs" />
        <span className="skeleton opening-tabs" />
        <span className="opening-cards">
          <span className="skeleton" />
          <span className="skeleton" />
          <span className="skeleton" />
        </span>
        <span className="skeleton opening-list" />
      </div>
    </main>
  )
}
const MapTab = dynamic(() => import('./map-tab').then((m) => m.MapTab), { ssr: false, loading: () => <PaneSkeleton /> })
const ListsTab = dynamic(() => import('./lists-tab').then((m) => m.ListsTab), { ssr: false, loading: () => <PaneSkeleton /> })
const DecideTab = dynamic(() => import('./decide-tab').then((m) => m.DecideTab), { ssr: false, loading: () => <PaneSkeleton /> })
const GroupTab = dynamic(() => import('./group-tab').then((m) => m.GroupTab), { ssr: false, loading: () => <PaneSkeleton /> })
// #369 (Round 142): Import from Getting started
const ImportPlaces = dynamic(() => import('./import-places').then((m) => m.ImportPlaces), { ssr: false })
const ImportOverlay = dynamic(() => import('./overlay').then((m) => m.Overlay), { ssr: false })
const HomeTab = dynamic(() => import('./home-tab').then((m) => m.HomeTab), { ssr: false, loading: () => <PaneSkeleton /> })
// Round 121: the first-run pictures load only on that screen
const CriticArt = dynamic(() => import('./first-run-art').then((m) => m.CriticArt), {
  ssr: false,
  loading: () => <span className="first-run-art" />,
})
const FriendsArt = dynamic(() => import('./first-run-art').then((m) => m.FriendsArt), {
  ssr: false,
  loading: () => <span className="first-run-art" />,
})
// #341 (Round 130): only signed-out people, or only once opened, so not in everyone's first download
const Landing = dynamic(() => import('./landing').then((m) => m.Landing))
const SignInForm = dynamic(() => import('./sign-in-form').then((m) => m.SignInForm))
const FilterSheet = dynamic(() => import('./places-filter').then((m) => m.FilterSheet), { ssr: false })
const GroupSwitcher = dynamic(() => import('./group-switcher').then((m) => m.GroupSwitcher), { ssr: false })
const PickBar = dynamic(() => import('./pick-bar').then((m) => m.PickBar), { ssr: false })
const PlaceSheet = dynamic(() => import('./place-sheet').then((m) => m.PlaceSheet), { ssr: false })
const AddPlaceSheet = dynamic(() => import('./add-place-sheet').then((m) => m.AddPlaceSheet), { ssr: false })
const SurpriseSheet = dynamic(() => import('./surprise-sheet').then((m) => m.SurpriseSheet), { ssr: false })
const QuickLogSheet = dynamic(() => import('./quick-log-sheet').then((m) => m.QuickLogSheet), { ssr: false })
const DraftsReview = dynamic(() => import('./drafts-review').then((m) => m.DraftsReview), { ssr: false })
const MenuPhotoAsks = dynamic(() => import('./menu-photo-asks').then((m) => m.MenuPhotoAsks), { ssr: false })
const LocationPrompt = dynamic(() => import('./location-setting').then((m) => m.LocationPrompt), { ssr: false })
const LocationSetupHost = dynamic(() => import('./location-setup').then((m) => m.LocationSetupHost), { ssr: false })
const Walkthrough = dynamic(() => import('./guidebook').then((m) => m.Walkthrough), { ssr: false })

const tabs = [
  { id: 'Places', label: 'Places', icon: UtensilsCrossed },
  { id: 'Map', label: 'Map', icon: MapIcon },
  { id: 'Decide', label: 'Decide', icon: Dices },
  { id: 'Group', label: 'Group', icon: Users },
] as const
type Tab = (typeof tabs)[number]['id']
// Old tab names (before the Oct 2026 layout) map onto the new ones.
/** Round 152: what was open (your profile pages, a place), kept for this visit only */
const OPEN_KEY = 'crumbs-open'
type SavedOpen = { hub: HubPage[]; place: string | null; at: number }
const OLD_TABS: Record<string, Tab> = { Lists: 'Places', Goals: 'Decide', 'For you': 'Decide' }
const tabIndex = (id: Tab) => tabs.findIndex((item) => item.id === id)
/** Where you stand with Crumbs itself (everyone new waits for the gatekeeper's OK). */
type Access = {
  status: 'approved' | 'pending' | 'declined'
  mode: 'admin' | 'everyone' | 'off'
  asked: boolean
  note: string | null
  group: string | null
  gatekeeper: string | null
  is_gatekeeper: boolean
}

export function CrumbsApp() {
  return (
    // #310: the sample group at /try uses the free map, so visitors cost nothing in Google calls.
    <MapsProvider apiKey={inTry() ? undefined : process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}>
      <CrumbsShell />
    </MapsProvider>
  )
}

function CrumbsShell() {
  const data = useCrumbsData()
  const { refreshGroups } = data
  // Round 76: signed-out visitors see the landing page first; "Sign in" (or /?signin=1) shows the box.
  // (Read once on the phone; while the first screen is still "Loading…" so nothing flickers.)
  const [emailSent, setEmailSent] = useState(false)
  const [signingIn, setSigningIn] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('signin'),
  )
  // Third pass #4: the sign-in link had expired or was already used (from /auth/callback, or the
  // sign-in service's own "#error_code=otp_expired" on the address).
  const [linkExpired, setLinkExpired] = useState(
    () =>
      typeof window !== 'undefined' &&
      (new URLSearchParams(window.location.search).get('link') === 'expired' ||
        /error_code=(otp_expired|access_denied)|error=access_denied/.test(window.location.hash)),
  )
  const social = useSocialStore({
    groupId: data.group?.id,
    userId: data.user?.id,
    supabase: data.supabase,
    demo: data.demo,
    v4: data.v4,
  })
  const decide = useDecide({
    groupId: data.group?.id,
    userId: data.user?.id,
    supabase: data.supabase,
    demo: data.demo,
    v4: data.v4,
  })
  const isAdmin = !!data.members.find((member) => member.id === data.user?.id)?.is_admin
  const flag = useFlags({ supabase: data.supabase, demo: data.demo, v4: data.v4, isAdmin })
  // #107 Anonymous usage counts (only when a PostHog key is set).
  useEffect(() => {
    if (data.demo || !data.user?.id || !data.group) return
    identify(data.user.id, { group_size: data.members.length, v4: data.v4 })
    track('app_open')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.user?.id, data.group?.id])
  // #75 Send Quick logs that were saved offline, now and whenever the signal comes back.
  useEffect(() => {
    const uid = data.user?.id
    if (data.demo || !uid) return
    const sync = async () => {
      const sent = await flushQueue(data.supabase, uid)
      // #370 (Round 142): then the photos that waited (after the visits they belong to)
      const photos = await flushPhotos(data.supabase, uid)
      if (!sent && !photos) return
      const parts = [
        sent ? `${sent} saved log${sent === 1 ? '' : 's'}` : null,
        photos ? `${photos} photo${photos === 1 ? '' : 's'}` : null,
      ].filter(Boolean)
      toast.success(`Synced ${parts.join(' and ')}`)
      data.load().catch(() => {})
    }
    sync()
    window.addEventListener('online', sync)
    return () => window.removeEventListener('online', sync)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.demo, data.user?.id, data.supabase])
  // #386 (Round 147): a group made from someone's "Bring a group" link is linked to theirs, once
  useEffect(() => {
    const g = data.group
    const from = groupFrom()
    if (data.demo || !from || !g || !data.user?.id || g.is_personal || g.created_by !== data.user.id) return
    data.supabase.rpc('record_group_referral', { from_group: from, new_group: g.id }).then(({ data: linked }: any) => {
      if (linked === true) forgetGroupFrom()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.demo, data.group?.id, data.user?.id])
  // Round 166: note how the last visit ended; one the phone stopped on screen goes to the error log
  const [ended, setEnded] = useState<Restart | null>(null)
  useEffect(() => {
    if (data.demo) return
    const watch = watchRestarts(BUILD_ID)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnded(watch.ended)
    return watch.stop
  }, [data.demo])
  useEffect(() => {
    if (!ended || ended.why !== 'screen' || !data.v4 || !data.user?.id) return
    data.supabase
      .from('client_errors')
      .insert({ user_id: data.user.id, message: `Restarted by the phone: ${ended.doing} (${ended.build})`.slice(0, 500), stack: null, url: '/' })
      .then(() => {})
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnded(null)
  }, [ended, data.v4, data.user?.id, data.supabase])
  // #110 Send a few browser errors to the admin error log (only once the table exists).
  useEffect(() => {
    if (data.demo || !data.v4 || !data.user?.id) return
    return installErrorReporter(data.supabase, data.user.id)
  }, [data.demo, data.v4, data.user?.id, data.supabase])
  useMotionPrefs() // applies the Animations setting to the page
  // Start on Places (same as the server render), then go back to the tab you were on.
  const [tab, setTabState] = useState<Tab>('Places')
  // D6 (Round 83): on the Map tab the page doesn't scroll or bounce — only the map moves.
  useEffect(() => {
    if (tab !== 'Map') return
    window.scrollTo(0, 0)
    document.documentElement.classList.add('map-locked')
    return () => document.documentElement.classList.remove('map-locked')
  }, [tab])
  const [direction, setDirection] = useState<'left' | 'right'>('right')
  const [placesView, setPlacesView] = useState<'places' | 'lists' | 'home'>('places')
  useLayoutEffect(() => {
    let saved = 'Places'
    try {
      saved = sessionStorage.getItem('crumbs-tab') ?? 'Places'
    } catch {}
    const next =
      OLD_TABS[saved] ?? (tabs.some((item) => item.id === saved) ? (saved as Tab) : 'Places')
    if (next !== 'Places') setTabState(next)
    if (saved === 'Lists') setPlacesView('lists')
    // Round 166: the phone restarted Crumbs a moment ago: back to the same screen
    const view = kept<{ tab: Tab; placesView: 'places' | 'lists' | 'home' }>('view', PLACE_FOR)
    if (!view || inTry()) return
    if (tabs.some((item) => item.id === view.tab)) setTabState(view.tab)
    if (['places', 'lists', 'home'].includes(view.placesView)) setPlacesView(view.placesView)
  }, [])
  const viewRead = useRef(false)
  useEffect(() => {
    // (the first run is before the saved screen is put back)
    if (viewRead.current) keep('view', { tab, placesView })
    viewRead.current = true
    if (tab !== 'Places' || placesView !== 'home') doing(tab === 'Places' ? placesView : tab)
  }, [tab, placesView])
  const [hub, setHub] = useState<HubPage[]>([])
  const [switching, setSwitching] = useState(false)
  // Each tab keeps its own scroll spot; tapping the tab you're on goes back to the top.
  const scrolls = useRef<Partial<Record<Tab, number>>>({})
  const restore = useRef<number | null>(null)
  function setTab(next: Tab) {
    if (next === tab) {
      haptic('tap')
      window.scrollTo({ top: 0, behavior: motionAllowed() ? 'smooth' : 'auto' })
      return
    }
    haptic('tap')
    scrolls.current[tab] = window.scrollY
    restore.current = scrolls.current[next] ?? 0
    setDirection(tabIndex(next) > tabIndex(tab) ? 'right' : 'left')
    setTabState(next)
    track('tab', { tab: next })
    try {
      sessionStorage.setItem('crumbs-tab', next)
    } catch {}
  }
  useLayoutEffect(() => {
    if (restore.current === null) return
    const top = restore.current
    restore.current = null
    window.scrollTo({ top })
    // Lazy screens can arrive a frame later; try again once they've laid out.
    if (top) requestAnimationFrame(() => window.scrollTo({ top }))
  }, [tab])
  // Places ⇄ Lists ⇄ Home slide the way you tapped.
  const [subDirection, setSubDirection] = useState<'left' | 'right'>('right')
  useEffect(() => {
    const prefetch = () => Object.values(load).forEach((get) => get().catch(() => {}))
    const w = window as any
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(prefetch, { timeout: 5000 })
      return () => w.cancelIdleCallback(id)
    }
    const id = setTimeout(prefetch, 3000)
    return () => clearTimeout(id)
  }, [])
  function signOut() {
    resetAnalytics()
    setHub([])
    if (data.demo) {
      data.setUser(null)
      toast.success('Signed out')
    } else data.supabase.auth.signOut()
  }

  // Hide the tab bar while the keyboard is up so it can't float over the form you're typing in.
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const isText = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.tagName === 'TEXTAREA' ||
        (el.tagName === 'INPUT' &&
          !['checkbox', 'radio', 'button', 'submit'].includes((el as HTMLInputElement).type)))
    const onIn = (event: FocusEvent) => {
      if (isText(event.target)) {
        clearTimeout(timer)
        setTyping(true)
      }
    }
    const onOut = () => {
      clearTimeout(timer)
      timer = setTimeout(() => setTyping(false), 80)
    }
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
    }
  }, [])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // Round 152: coming back from a page outside the app (a shared restaurant page, a profile)
  // reopens what you had open, like the tab above, so Back lands where you left.
  useLayoutEffect(() => {
    try {
      const open = (JSON.parse(sessionStorage.getItem(OPEN_KEY) ?? 'null') ?? (inTry() ? null : kept('open', PLACE_FOR))) as SavedOpen | null
      if (open && Date.now() - open.at < 60 * 60 * 1000) {
        if (open.hub?.length) setHub(open.hub)
        if (open.place) setSelectedId(open.place)
      }
    } catch {}
  }, [])
  useEffect(() => {
    try {
      if (!data.demo && (selectedId || hub.length)) doing(selectedId ? 'A place is open' : `Profile, ${hub.at(-1)}`)
      const open: SavedOpen = { hub: hub.filter((page) => page !== 'whatsnew'), place: selectedId, at: Date.now() }
      sessionStorage.setItem(OPEN_KEY, JSON.stringify(open))
      keep('open', open.hub.length || open.place ? open : null)
    } catch {}
  }, [hub, selectedId])
  const userId = data.user?.id
  // Round 78: agree to the Terms and Privacy Policy once (and again when they change).
  const consent = useConsentNeeded(data.supabase, userId, data.demo)
  const about = useAboutYou(data.supabase, userId, data.demo)
  // Round 78 (hibernation): the account counts as active; at most once a day.
  useEffect(() => {
    if (!userId || data.demo) return
    data.supabase.rpc('seen_today').then(() => {}, () => {})
  }, [userId, data.demo, data.supabase])
  const me = data.members.find((member) => member.id === userId) ?? null
  const blind = !!me?.blind_ratings
  // With blind ratings on, everything you look at is a copy with your partner's scores hidden
  // for places and dishes you haven't rated. The real ratings stay in data.places.
  const view = useMemo(
    () => (blind ? maskRatings(data.places, userId) : data.places),
    [blind, data.places, userId],
  )
  const selected = view.find((place) => place.id === selectedId) ?? null
  // #318 (Round 126): choosing several places at once (null = not choosing)
  // #320 (Round 126): "~$22 each" on Want to try cards, from your group's visits
  const wantCost = (place: Place) => {
    const guess = headGuess(place, data.places, Math.max(1, data.members.length || 2))
    return guess ? `~$${guess} each` : place.price_level ? '$'.repeat(place.price_level) : null
  }
  const [picking, setPicking] = useState<Set<string> | null>(null)
  const togglePick = useCallback(
    (place: Place) =>
      setPicking((current) => {
        if (!current) return current
        const next = new Set(current)
        if (next.has(place.id)) next.delete(place.id)
        else next.add(place.id)
        return next
      }),
    [],
  )
  async function pickedToList(list: List) {
    const ids = [...(picking ?? [])].filter((id) => !list.list_places?.some((item) => item.place_id === id))
    if (ids.length && !data.demo) {
      const { error } = await data.supabase
        .from('list_places')
        .insert(ids.map((place_id) => ({ list_id: list.id, place_id, added_by: userId })))
      if (error) return toast.error(error.message)
    }
    data.setLists((current) =>
      current.map((item) =>
        item.id === list.id
          ? { ...item, list_places: [...(item.list_places ?? []), ...ids.map((place_id) => ({ place_id }))] }
          : item,
      ),
    )
    toast.success(ids.length ? `Added ${ids.length} to ${list.name}` : `Already in ${list.name}`)
    setPicking(null)
  }
  async function pickedBeen() {
    const ids = data.places.filter((place) => picking?.has(place.id) && place.status !== 'Been').map((place) => place.id)
    if (ids.length && !data.demo) {
      const { error } = await data.supabase.from('places').update({ status: 'Been' }).in('id', ids)
      if (error) return toast.error(error.message)
    }
    data.setPlaces((current) => current.map((place) => (ids.includes(place.id) ? { ...place, status: 'Been' } : place)))
    toast.success(ids.length ? `Marked ${ids.length} as Been` : 'Already marked Been')
    setPicking(null)
  }
  function pickedDelete() {
    const removed = data.places.filter((place) => picking?.has(place.id))
    if (!removed.length) return
    const ids = removed.map((place) => place.id)
    undoableDelete({
      id: `places:${ids.join(',')}`,
      ids,
      message: `Deleted ${removed.length} place${removed.length === 1 ? '' : 's'}`,
      hide: () => data.setPlaces((current) => current.filter((place) => !ids.includes(place.id))),
      restore: () =>
        data.setPlaces((current) => [...removed.filter((place) => !current.some((item) => item.id === place.id)), ...current]),
      commit: async () => {
        if (data.demo) return null
        const { error } = await data.supabase.from('places').delete().in('id', ids)
        return error
      },
    })
    setPicking(null)
  }
  const [home, setHomeState] = useState<{ lat: number; lng: number } | null>(null)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('crumbs-home') ?? 'null')
      if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lng)) setHomeState(saved)
    } catch {}
  }, [])
  function setHome(next: { lat: number; lng: number } | null) {
    setHomeState(next)
    try {
      next
        ? localStorage.setItem('crumbs-home', JSON.stringify(next))
        : localStorage.removeItem('crumbs-home')
    } catch {}
  }
  // Round 77: where "near" is measured from in Decide, Tonight, Surprise and Explore — the group's
  // main location unless this phone swapped it for now (lib/anchor.ts).
  const [fromChoice, setFromChoice] = useState<FromChoice>('auto')
  useEffect(() => {
    if (data.group?.id) setFromChoice(savedFrom(data.group.id))
  }, [data.group?.id])
  const fromHere = useUserLocation(fromChoice === 'here', { ask: true })
  const anchor = useMemo(
    () =>
      resolveFrom(fromChoice, {
        locations: data.groupLocations,
        mainId: settingsOf(data.group).main_location,
        mine: me?.areas ?? [],
        home,
        here: fromHere,
      }),
    [fromChoice, data.groupLocations, data.group, me?.areas, home, fromHere],
  )
  function chooseFrom(choice: FromChoice) {
    setFromChoice(choice)
    if (data.group?.id) saveFrom(data.group.id, choice)
  }
  const [tripMapId, setTripMapId] = useState<string | null>(null)
  const tripList = data.lists.find((list) => list.id === tripMapId) ?? null
  // #193 All my groups on one read-only map
  const [allGroups, setAllGroups] = useState(false)
  const [otherPlaces, setOtherPlaces] = useState<Place[]>([])
  useEffect(() => {
    if (!allGroups || !data.group || data.demo) return
    const others = data.groups.filter((g) => g.id !== data.group!.id)
    if (!others.length) return
    let cancelled = false
    data.supabase
      .from('places')
      .select('*,place_ratings(*)')
      .in(
        'group_id',
        others.map((g) => g.id),
      )
      .then(({ data: rows }: any) => {
        if (cancelled) return
        setOtherPlaces(
          (rows ?? []).map((p: Place) => {
            const g = others.find((x) => x.id === p.group_id)
            return { ...p, name: `${listEmoji(g?.emoji) ?? '👥'} ${p.name}` }
          }),
        )
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allGroups, data.group?.id, data.groups.length])
  const mapPlaces = useMemo(() => {
    if (!tripList) {
      if (!allGroups) return view
      const here = new Set(view.map((p) => p.google_place_id))
      return [...view, ...otherPlaces.filter((p) => !here.has(p.google_place_id))]
    }
    const ids = new Set((tripList.list_places ?? []).map((item) => item.place_id))
    return view.filter((place) => ids.has(place.id))
  }, [view, tripList, allGroups, otherPlaces])
  // #26 A crawl shown on the map gets a walking line through its stops, in order.
  const crawl = useMemo(() => {
    if (tripList?.kind !== 'crawl') return { route: [], labels: {} }
    const stops = [...(tripList.list_places ?? [])]
      .sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9))
      .map((item) => data.places.find((p) => p.id === item.place_id))
      .filter((p): p is Place => !!p)
    return {
      route: stops
        .filter((p) => p.latitude !== null && p.longitude !== null)
        .map((p) => ({ lat: p.latitude!, lng: p.longitude! })),
      labels: Object.fromEntries(stops.map((p, i) => [p.id, `${i + 1}`])) as Record<string, string>,
    }
  }, [tripList, data.places])
  const setSelected = useCallback((place: Place | null) => setSelectedId(place?.id ?? null), [])
  const [sort, setSort] = useState<(typeof SORTS)[number]>('Newest')
  const [filtering, setFiltering] = useState(false)
  // U3 / U16 (Round 87): filter by Good to know details and by "open at"
  const [factKeys, setFactKeys] = useState<string[]>([])
  const [openAt, setOpenAt] = useState<OpenAt>(null)
  const [spaceFacts, setSpaceFacts] = useState<Record<string, string[]> | null>(null)
  useEffect(() => {
    const groupId = data.group?.id
    if (!groupId || data.demo) return
    let cancelled = false
    data.supabase.rpc('space_facts', { target_group: groupId }).then(({ data: facts, error }: any) => {
      if (!cancelled) setSpaceFacts(error ? null : (facts ?? {}))
    })
    return () => {
      cancelled = true
    }
  }, [data.group?.id, data.demo, data.supabase])
  const [quickLog, setQuickLog] = useState(false)
  // #316: the place "You're at …" opened Log a visit for
  const [logAt, setLogAt] = useState<string | undefined>()
  const openLog = (placeId?: string) => {
    setLogAt(placeId)
    setQuickLog(true)
  }
  // Only asks for location once you pick "Nearest"; falls back to the Home saved in Settings.
  const here = useUserLocation(sort === 'Nearest' || sort === 'Open now, closest', { ask: true })
  const origin = here ?? home
  const [adding, setAdding] = useState(false)
  const [importing, setImporting] = useState(false)
  // Round 105: the + asks what you're adding
  const [choosing, setChoosing] = useState(false)
  // #163/#164 Home-screen shortcuts (?do=log, ?do=add) and things shared to Crumbs (?title=&text=&url=).
  const [shared, setShared] = useState<{ link: string | null; name: string | null } | null>(null)
  // #367 (Round 141): "Add" on New near you opens the add sheet searching for that place
  useEffect(() => {
    const onAdd = (event: Event) => {
      const name = (event as CustomEvent<{ name?: string }>).detail?.name
      if (!name) return
      setShared({ link: null, name })
      setAdding(true)
    }
    window.addEventListener('crumbs:add', onAdd)
    return () => window.removeEventListener('crumbs:add', onAdd)
  }, [])
  // Round 165: a notification tapped while Crumbs is open shows its place here, without reloading
  // the app (sw.js sends the place's id). If it's in another of your groups, that group opens.
  const openPlace = useRef<(id: string) => void>(() => {})
  useEffect(() => {
    openPlace.current = async (id) => {
      setHub([])
      setSelectedId(id)
      if (data.demo || data.places.some((place) => place.id === id)) return
      const { data: row } = await data.supabase.from('places').select('group_id').eq('id', id).maybeSingle()
      const target = data.groups.find((g) => g.id === row?.group_id)
      if (target && target.id !== data.group?.id) data.setGroup(target)
      else if (target) data.load().catch(() => {})
    }
  })
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const id = event.data?.type === 'crumbs-open' ? event.data.place : null
      if (typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id)) openPlace.current(id)
    }
    navigator.serviceWorker?.addEventListener('message', onMessage)
    return () => navigator.serviceWorker?.removeEventListener('message', onMessage)
  }, [])
  const launched = useRef(false)
  const [surprising, setSurprising] = useState(false)
  const [query, setQuery] = useState('')
  // Typing stays snappy on big groups; the list catches up a beat later.
  const deferredQuery = useDeferredValue(query)
  const [filter, setFilter] = useState('All')
  const [groupName, setGroupName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const names = useMemo(
    () => Object.fromEntries(data.members.map((m) => [m.id, m.display_name])),
    [data.members],
  )
  // #168 the welcome tour, once per phone (skippable; replay from Settings → Guidebook)
  const [touring, setTouring] = useState(false)
  useEffect(() => {
    if (!data.group || data.demo || data.loading || tourDone()) return
    const timer = setTimeout(() => setTouring(true), 600)
    return () => clearTimeout(timer)
  }, [data.group, data.demo, data.loading])
  // Location: refresh it each time Crumbs opens (if switched on), and ask once per phone
  // (after the welcome tour) whether to switch it on.
  useEffect(() => startAutoLocation(), [])
  const [askLocation, setAskLocation] = useState(false)
  useEffect(() => {
    if (!data.group || data.demo || data.loading || touring || !tourDone()) return
    if (localStorage.getItem('crumbs-location')) return
    const timer = setTimeout(() => setAskLocation(true), 800)
    return () => clearTimeout(timer)
  }, [data.group, data.demo, data.loading, touring])
  // #190 catch-up card for someone who just joined (dismissed per group on this phone)
  const [catchUpSeenNow, setCatchUpSeen] = useState(false)
  const catchUp =
    !!data.group &&
    !catchUpSeenNow &&
    isNewMember(me) &&
    data.places.length >= 3 &&
    !catchUpSeen(data.group.id)
  // #225 search everything
  const found = useMemo(
    () =>
      searchAll(deferredQuery, {
        places: data.places,
        lists: data.lists,
        meals: data.homeMeals,
        plans: decide?.plans ?? [],
      }),
    [deferredQuery, data.places, data.lists, data.homeMeals, decide?.plans],
  )
  // #128 a saved area to filter the list by
  // Round 75: the group's shared locations sit in the same picker as your own (private) areas.
  // `areaName` holds the choice's key ("group:<id>" or "me:<name>").
  const [areaName, setAreaName] = useState<string | null>(null)
  const areaOptions = useMemo(
    () => areaChoices(me?.areas ?? [], data.groupLocations),
    [me?.areas, data.groupLocations],
  )
  const areaChoice = areaOptions.find((choice) => choice.key === areaName) ?? null
  const area = areaChoice?.area ?? null
  // #82: search also looks inside dishes and everyone's notes. Built once per data change,
  // not on every keystroke.
  const haystacks = useMemo(() => {
    const text = new Map<string, string>()
    for (const place of view)
      text.set(
        place.id,
        [
        place.name,
        place.formatted_address,
        place.cuisine,
        cuisineWords(place.cuisine),
        ...(place.tags ?? []),
        ...place.place_ratings.map((rating) => rating.notes),
        ...(place.dishes ?? []).flatMap((dish) => [
          dish.name,
          ...(dish.tags ?? []),
          ...dish.dish_ratings.map((rating) => rating.notes),
        ]),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      )
    return text
  }, [view])
  const inFilter = useCallback(
    (place: Place, which: string) =>
      which === 'All' ? true : which === 'Pinned' ? !!place.pinned : place.status === which,
    [],
  )
  // How many each filter chip would show (with the current search and area).
  const counts = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase()
    const base = view.filter(
      (place) =>
        (!area || inArea(place, area)) &&
        (!needle || (haystacks.get(place.id) ?? '').includes(needle)),
    )
    return Object.fromEntries(
      ['All', 'Been', 'Want to try', 'Pinned'].map((f) => [f, base.filter((p) => inFilter(p, f)).length]),
    ) as Record<string, number>
  }, [view, area, deferredQuery, haystacks, inFilter])
  const filtered = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase()
    const now = new Date()
    const list = view.filter(
      (place) =>
        (!area || inArea(place, area)) &&
        inFilter(place, filter) &&
        (!needle || (haystacks.get(place.id) ?? '').includes(needle)) &&
        hasAllFacts(place.restaurant_id, factKeys, spaceFacts) &&
        (!openAt || openAtMatches(place.opening_hours, openAt, now)),
    )
    if (sort === 'Top rated') {
      const score = new Map(list.map((place) => [place.id, placeAverage(place)]))
      return [...list].sort((a, b) => score.get(b.id)! - score.get(a.id)!)
    }
    if (sort === 'A–Z') return [...list].sort((a, b) => a.name.localeCompare(b.name))
    if ((sort === 'Nearest' || sort === 'Open now, closest') && origin) {
      const km = (place: Place) =>
        place.latitude !== null && place.longitude !== null
          ? distanceKm(origin, { lat: place.latitude, lng: place.longitude })
          : Infinity
      // #321 (Round 126): places open right now first (then ones with unknown hours, then
      // closed), each closest first
      const now = new Date()
      const rank = (place: Place) => {
        if (sort !== 'Open now, closest') return 0
        const status = openStatus(place.opening_hours, now)
        return status ? (status.open ? 0 : 2) : 1
      }
      return [...list].sort((a, b) => rank(a) - rank(b) || km(a) - km(b))
    }
    return list
  }, [view, filter, deferredQuery, sort, origin, area, haystacks, inFilter, factKeys, spaceFacts, openAt])
  // E10 (Round 77): long lists draw 60 cards at a time as you scroll.
  const { shown: shownPlaces, more: morePlaces, sentinel: moreSentinel, showAll: showAllPlaces } =
    useGrow(filtered)
  // Blind ratings: which cards hide the group score (looked up once, not per card).
  const hiddenIds = useMemo(() => {
    if (!blind) return null
    const ids = new Set<string>()
    for (const real of data.places)
      if (
        !real.place_ratings.some((rating) => rating.user_id === userId) &&
        real.place_ratings.some((rating) => rating.user_id !== userId)
      )
        ids.add(real.id)
    return ids
  }, [blind, data.places, userId])
  const filtersOn =
    filter !== 'All' || !!areaChoice || query.trim() !== '' || factKeys.length > 0 || !!openAt
  const factOptions = useMemo(() => {
    const seen = new Set(Object.values(spaceFacts ?? {}).flat())
    return FILTER_ATTRS.filter((key) => seen.has(key) || factKeys.includes(key)).map((key) => ({
      key,
      label: ATTRS.find((a) => a.key === key)?.yes ?? key,
    }))
  }, [spaceFacts, factKeys])
  function clearFilters() {
    haptic('tap')
    setQuery('')
    setFilter('All')
    setAreaName(null)
    setFactKeys([])
    setOpenAt(null)
  }
  // Round 80 (#22): first run asks "just me" or "with other people". Just me makes My Crumbs, a
  // private space for one — open to anyone who's been let in, invite or not.
  const [firstRun, setFirstRun] = useState<'ask' | 'together'>('ask')
  async function startSolo() {
    if (!data.user) return
    setBusy(true)
    const { data: mine, error } = await data.supabase.rpc('ensure_my_crumbs')
    setBusy(false)
    if (error) {
      // Before 20261119_round80.sql has run there's no such thing yet: show the group options.
      setFirstRun('together')
      return toast.error(
        /ensure_my_crumbs|schema cache|PGRST202/i.test(error.message ?? '')
          ? 'A private space isn’t switched on yet. Start or join a group for now'
          : error.message,
      )
    }
    haptic('success')
    data.setGroups((current) => orderSpaces([...current.filter((g) => g.id !== mine.id), mine]))
    data.setGroup(mine)
    toast.success('My Crumbs is ready. Only you can see it')
  }
  async function createGroup() {
    if (!groupName.trim() || !data.user) return
    setBusy(true)
    const { data: group, error } = await data.supabase.rpc('create_group', {
      group_name: groupName.trim(),
    })
    setBusy(false)
    if (error) return toast.error(error.message)
    data.setGroups([...data.groups, group])
    data.setGroup(group)
    setGroupName('')
    toast.success('Group created')
  }
  /** A code typed in: open its invite page (it explains the group, then joins or asks). */
  function openInvite(code = joinCode) {
    const clean = cleanCode(code)
    if (!isJoinCode(clean)) return toast.error('That code doesn’t look right')
    window.location.href = invitePath(clean)
  }
  // Invite links open their own page (/invite/CODE). Signing in from there can bring you back to
  // the app instead, so send you on to the invite you opened (while you're in no group yet, or
  // right after signing in from it).
  const forwarded = useRef(false)
  useEffect(() => {
    if (!data.user || !data.groupsLoaded || data.demo || forwarded.current) return
    const pending = pendingInvite()
    if (!pending) return
    if (data.groups.length && Date.now() - pending.at > 15 * 60_000) return
    forwarded.current = true
    window.location.replace(invitePath(pending.code))
  }, [data.user, data.groupsLoaded, data.groups.length, data.demo])
  // Invite-only for now: are you let into Crumbs yet (everyone new waits for the gatekeeper's OK),
  // can you start a group, and which groups are you waiting on?
  const [gate, setGate] = useState<{
    canStart: boolean
    waiting: { group_id: string; name: string; emoji: string | null }[]
    access: Access | null
  } | null>(null)
  const loadGate = useCallback(async () => {
    const [start, waiting, access] = await Promise.all([
      data.supabase.rpc('can_start_group'),
      data.supabase.rpc('my_join_requests'),
      data.supabase.rpc('my_access'),
    ])
    // Before the invites / approval SQL has run these fail: keep today's screen.
    const next = {
      canStart: start.error ? true : !!start.data,
      waiting: waiting.data ?? [],
      access: access.error ? null : ((access.data as Access | null) ?? null),
    }
    setGate(next)
    return next
  }, [data.supabase])
  useEffect(() => {
    if (!data.user || !data.groupsLoaded || data.group || data.demo) return
    loadGate()
  }, [data.user, data.groupsLoaded, data.group, data.demo, loadGate])
  // Waiting for the gatekeeper: look every 15 s (while the screen is showing); once let in, reload
  // (you may already be in the group you were invited to).
  const askedIn = !!gate?.access?.asked && gate.access.status === 'pending'
  useEffect(() => {
    if (!askedIn || !data.user || data.group) return
    const timer = setInterval(async () => {
      if (document.visibilityState !== 'visible') return
      const { data: access } = await data.supabase.rpc('my_access')
      if (access?.status !== 'approved') return
      // Round 165: straight into the app, no reload
      const mine = await refreshGroups()
      if (!mine.length) loadGate()
    }, 15_000)
    return () => clearInterval(timer)
  }, [askedIn, data.user, data.group, data.supabase, refreshGroups, loadGate])
  const [note, setNote] = useState('')
  async function askIn() {
    setBusy(true)
    const { error } = await data.supabase.rpc('request_access', { code: null, note: note.trim() || null })
    setBusy(false)
    if (error) return toast.error(error.message)
    haptic('success')
    fetch('/api/notify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'access_request' }),
    }).catch(() => {})
    loadGate()
  }
  async function cancelAsk() {
    setBusy(true)
    const { error } = await data.supabase.rpc('cancel_access_request')
    setBusy(false)
    if (error) return toast.error(error.message)
    toast('Request cancelled')
    loadGate()
  }
  // Waiting to be let in: look every 15 s (while the screen is showing) and open the app once in.
  const waitingOn = gate?.waiting.length ?? 0
  useEffect(() => {
    if (!waitingOn || !data.user || data.group) return
    const uid = data.user.id
    const timer = setInterval(async () => {
      if (document.visibilityState !== 'visible') return
      const { data: rows } = await data.supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', uid)
        .limit(1)
      if (rows?.length) refreshGroups()
    }, 15_000)
    return () => clearInterval(timer)
  }, [waitingOn, data.user, data.group, data.supabase, refreshGroups])
  useEffect(() => {
    if (!data.user || !data.group || data.loading || launched.current || typeof window === 'undefined')
      return
    launched.current = true
    const params = new URLSearchParams(window.location.search)
    const action = params.get('do')
    const incoming = fromShare(params)
    // Tapped a notification about a place: open it (if it's in the group that's showing).
    const placeId = params.get('place')
    if (placeId && /^[0-9a-f-]{36}$/i.test(placeId)) {
      params.delete('place')
      const rest = params.toString()
      window.history.replaceState(null, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`)
      openPlace.current(placeId)
      return
    }
    // #212 scanned a restaurant's "Find us on Crumbs" poster: add it (or open it if it's saved)
    // (or "Save to try" on a public restaurant page, remembered across signing in)
    const pendingAdd = takePending()
    const addId = params.get('add') ?? pendingAdd?.id ?? null
    // #385 (Round 146): from a table menu's "Log a visit": open the log for it, not the page
    const logIt = params.get('log') === '1' || (!params.get('add') && !!pendingAdd?.log)
    if (addId && /^[0-9a-f-]{36}$/i.test(addId)) {
      params.delete('add')
      params.delete('log')
      const rest = params.toString()
      window.history.replaceState(null, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`)
      const saved = data.places.find((p) => p.restaurant_id === addId)
      if (saved) {
        if (logIt) openLog(saved.id)
        else setSelected(saved)
        return
      }
      if (data.demo) return
      ;(async () => {
        const { data: r } = await data.supabase
          .from('restaurants')
          .select('id,source_key,name,formatted_address,latitude,longitude,cuisine,website,google_maps_url')
          .eq('id', addId)
          .maybeSingle()
        if (!r || r.latitude === null) return toast.error('Couldn’t find that restaurant')
        try {
          const place = await addFoundPlace({
            supabase: data.supabase,
            demo: data.demo,
            groupId: data.group!.id,
            userId: data.user!.id,
            found: {
              google_place_id: r.source_key,
              name: r.name,
              formatted_address: r.formatted_address,
              latitude: r.latitude,
              longitude: r.longitude,
              cuisine: r.cuisine,
              website: r.website,
              google_maps_url: r.google_maps_url,
            },
          })
          data.setPlaces((current) => [place, ...current])
          if (logIt) {
            openLog(place.id)
            return
          }
          toast.success(`${r.name} is on your Want to try list`)
          setSelected(place)
        } catch (error: any) {
          toast.error(error?.message || 'Could not add it')
        }
      })()
      return
    }
    // U11 (Round 95): "Save to my Crumbs" on a shared list page
    const pendingList = takePendingList()
    const addList = params.get('addlist') ?? pendingList
    if (addList && /^[a-f0-9]{16,128}$/.test(addList)) {
      params.delete('addlist')
      const rest = params.toString()
      window.history.replaceState(null, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`)
      if (data.demo) return
      ;(async () => {
        if (!(await askConfirm(`Save this list (and its places) to ${data.group!.name}?`, { confirm: 'Save' }))) return
        const { data: copied, error } = await data.supabase.rpc('copy_shared_list', {
          share_token: addList,
          target_group: data.group!.id,
        })
        if (error)
          return toast.error(/copy_shared_list|schema cache|PGRST202/i.test(error.message ?? '') ? 'Saving shared lists isn’t switched on yet' : error.message)
        toast.success(
          `Saved “${copied?.name ?? 'the list'}”: ${copied?.added ?? 0} new place${copied?.added === 1 ? '' : 's'}${copied?.reused ? `, ${copied.reused} you already had` : ''}`,
        )
        data.load().catch(() => {})
      })()
      return
    }
    if (action === 'log') openLog()
    else if (action === 'add' || incoming.link || incoming.name) {
      setShared(incoming.link || incoming.name ? incoming : null)
      setAdding(true)
    } else return
    for (const key of ['do', 'title', 'text', 'url']) params.delete(key)
    const rest = params.toString()
    window.history.replaceState(null, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.user, data.group, data.loading])
  if (!data.user && data.loading) return <AppOpening />
  // Round 76: someone who isn't signed in sees what Crumbs is first; the sign-in box is one tap
  // away (or straight there from a "Sign in" link: /?signin=1).
  if (!data.user && !signingIn && !linkExpired) return <Landing onSignIn={() => setSigningIn(true)} />
  // Round 112: sign in on the off-white page; "Check your email" takes over the screen once sent.
  if (!data.user)
    return (
      <OnboardPage
        right={
          <button
            className="onboard-link"
            onClick={() => {
              setSigningIn(false)
              setLinkExpired(false)
            }}
          >
            What is Crumbs?
          </button>
        }
      >
        {!emailSent && (
          <>
            <Collage small />
            <div className="flex flex-col gap-3">
              <h1 className="onboard-title">Sign in to Crumbs</h1>
              {linkExpired && (
                <p role="alert" className="site-notice site-notice-warn m-0">
                  That sign-in link expired or was already used. Links work once, for an hour. Send
                  yourself a new one below.
                </p>
              )}
              <p className="onboard-lead">
                New here? Sign in and ask to join. Until full release, everyone is approved by hand.
              </p>
            </div>
          </>
        )}
        <SignInForm supabase={data.supabase} onSent={setEmailSent} />
        {!emailSent && (
          <p className="onboard-fine">
            An invite link doesn’t skip approval. It only decides which group you land in.
          </p>
        )}
        <LegalLinks />
      </OnboardPage>
    )
  if (consent.needed)
    return (
      <ConsentScreen
        supabase={data.supabase}
        onDone={consent.done}
        onSignOut={() => data.supabase.auth.signOut()}
      />
    )
  // #374 (Round 150): new accounts: name and birthday, once
  if (about.needed && data.user)
    return (
      <AboutYouScreen
        supabase={data.supabase}
        userId={data.user.id}
        me={about.me}
        onDone={() => {
          about.done()
          data.load().catch(() => {})
        }}
        onSignOut={() => data.supabase.auth.signOut()}
      />
    )
  if (!data.groupsLoaded || (about.needed === null && data.user)) return <AppOpening />
  // Round 112: Almost there / You're on the list / Start your food map in the onboarding look.
  // No approver's name anywhere (Aidan), and plain wording.
  if (!data.group) {
    const signOut = <TopPill onClick={() => data.supabase.auth.signOut()}>Sign out</TopPill>
    const codeBox = (
      <OnGroup label="Have a code?">
        <p className="m-0 text-sm text-muted-foreground">Enter the 6-letter code from your invite.</p>
        <div className="flex gap-2">
          <input
            aria-label="Join code"
            onKeyDown={(event) => event.key === 'Enter' && openInvite()}
            className="field min-w-0 flex-1 uppercase tracking-widest"
            maxLength={8}
            placeholder="ABC123"
            value={joinCode}
            onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
          />
          <button className="secondary !px-5" disabled={!isJoinCode(joinCode)} onClick={() => openInvite()}>
            Open
          </button>
        </div>
      </OnGroup>
    )
    const waiting = gate?.waiting ?? []
    const access = gate?.access
    if (access && access.status !== 'approved') {
      return (
        <OnboardPage right={signOut}>
          {access.status === 'declined' ? (
            <div className="flex flex-col gap-4">
              <h1 className="onboard-title">Crumbs isn’t open to you right now</h1>
              <p className="onboard-lead">
                You’re signed in as {data.user.email}. If you think that’s a mistake, ask whoever
                invited you.
              </p>
              <a href="/welcome#waitlist" className="secondary w-full text-center">
                Join the waitlist
              </a>
            </div>
          ) : access.asked ? (
            <div className="flex flex-col gap-3 text-center" role="status">
              <div className="onboard-wait" aria-hidden="true">
                <span />
                <span />
                <span>⏳</span>
              </div>
              <h1 className="onboard-title !text-3xl">You’re on the list</h1>
              <p className="onboard-lead">
                Your request is in.{' '}
                {access.group ? (
                  <>
                    Once you’re approved you’ll head straight to{' '}
                    <strong className="text-foreground">{access.group}</strong>.
                  </>
                ) : (
                  'Once you’re approved you can start or join a group.'
                )}
              </p>
              <div className="mt-3 flex flex-col gap-3">
                <NotifyWhenIn supabase={data.supabase} userId={data.user.id} />
              </div>
              <button className="onboard-link self-center !text-muted-foreground" disabled={busy} onClick={cancelAsk}>
                Cancel request
              </button>
            </div>
          ) : access.mode === 'off' ? (
            <div className="flex flex-col gap-4">
              <h1 className="onboard-title">Crumbs isn’t taking new people right now</h1>
              <p className="onboard-lead">Join the waitlist to hear when it opens.</p>
              <a href="/welcome#waitlist" className="primary w-full text-center">
                Join the waitlist
              </a>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-3">
                <h1 className="onboard-title">Almost there</h1>
                <p className="onboard-lead">
                  Until full release, Crumbs lets people in one by one. Everyone who joins is approved
                  by hand, invite link or not.
                </p>
              </div>
              <OnGroup label="Ask to join">
                <textarea
                  aria-label="Who are you? (optional)"
                  className="field min-h-20"
                  maxLength={300}
                  placeholder="Who are you, or who sent you? (optional)"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
                <button className="primary w-full" disabled={busy} onClick={askIn}>
                  {busy ? 'One moment…' : 'Ask to join Crumbs'}
                </button>
              </OnGroup>
              {codeBox}
            </>
          )}
        </OnboardPage>
      )
    }
    const choice = (art: React.ReactNode, title: string, sub: string, onClick: () => void) => (
      <button
        className="first-run-card"
        disabled={busy}
        onClick={() => {
          haptic('tap')
          onClick()
        }}
      >
        {art}
        <span className="first-run-card-text">
          <span className="min-w-0 flex-1">
            <span className="block font-serif text-xl">{title}</span>
            <span className="block text-sm text-muted-foreground">{sub}</span>
          </span>
          <ChevronRight size={18} className="text-muted-foreground" aria-hidden="true" />
        </span>
      </button>
    )
    return (
      <OnboardPage right={signOut}>
        {gate && firstRun === 'together' && (
          <button className="onboard-link -mb-2 self-start" onClick={() => setFirstRun('ask')}>
            ‹ Back
          </button>
        )}
        {waiting.map((w) => (
          <div key={w.group_id} className="onboard-group" role="status">
            <p className="invite-waiting m-0">
              <span className="invite-dot" aria-hidden="true" />
              Waiting to be let into {listEmoji(w.emoji) ? `${listEmoji(w.emoji)} ` : ''}
              {w.name}
            </p>
            <p className="m-0 text-sm text-muted-foreground">
              You’ll get in as soon as the owner says yes.
            </p>
          </div>
        ))}
        {!gate ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : firstRun === 'ask' && !waiting.length ? (
          <>
            <div className="flex flex-col gap-3">
              <h1 className="onboard-title">Start your food map</h1>
              <p className="onboard-lead">Who’s it for? You can change this later.</p>
            </div>
            {choice(
              <CriticArt />,
              busy ? 'Making your space…' : 'Just me for now',
              'Your own food map. Only you can see it.',
              startSolo,
            )}
            {choice(<FriendsArt />, 'With other people', 'Start a group, or join one with an invite.', () =>
              setFirstRun('together'),
            )}
          </>
        ) : gate.canStart ? (
          <>
            <div className="flex flex-col gap-3">
              <h1 className="onboard-title">With other people</h1>
              <p className="onboard-lead">
                Start a group and invite people, or join one you’ve been invited to.
              </p>
            </div>
            <OnGroup label="Create a group">
              <input
                aria-label="Group name"
                onKeyDown={(event) => event.key === 'Enter' && createGroup()}
                className="field"
                placeholder="Maya & Jordan"
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
              />
              <button className="primary w-full" disabled={busy} onClick={createGroup}>
                {busy ? 'Creating…' : 'Create group'}
              </button>
            </OnGroup>
            {codeBox}
          </>
        ) : (
          <>
            <div className="flex flex-col gap-3">
              <h1 className="onboard-title">Groups are invite-only for now</h1>
              <p className="onboard-lead">
                You’re signed in as {data.user.email}. To join a group, open the invite link someone
                in it sent you.
              </p>
            </div>
            <OnGroup label="Or keep your own food map while you wait">
              <button className="primary w-full" disabled={busy} onClick={startSolo}>
                {busy ? 'Making your space…' : 'Just me for now'}
              </button>
            </OnGroup>
            {codeBox}
          </>
        )}
      </OnboardPage>
    )
  }
  // Food crawls (#26) live in Decide & Plan, not in the Lists view.
  const listParts = placeSections(
    shownPlaces,
    filtered,
    !picking && filter === 'All' && sort === 'Newest' && !deferredQuery.trim(),
  )
  const firstRows = listParts.findIndex((part) => part.key !== 'want' && part.title)
  const plainLists = data.lists.filter((list) => list.kind !== 'crawl')
  const setPlainLists = (next: typeof data.lists) =>
    data.setLists([...next, ...data.lists.filter((list) => list.kind === 'crawl')])
  // #77 Home cooking sits next to Places and Lists (a group can switch it off).
  const views = (
    settingsOf(data.group).home ? ['places', 'lists', 'home'] : ['places', 'lists']
  ) as ('places' | 'lists' | 'home')[]
  return (
    <SocialContext.Provider value={social}>
    <ScaleContext.Provider value={data.v4 ? settingsOf(data.group).scale : '5'}>
    <main className="app-main min-h-screen bg-background pb-28">
      <div className="app-column app-ready mx-auto max-w-6xl px-4 sm:px-8">
        {/* D1 (Round 83): one compact line — badge, group name (switch / start / join), ⋯ menu, you. */}
        <header className="app-header">
          <button
            type="button"
            className="app-header-group"
            aria-label={`${data.group.name}: switch, create or join a group`}
            onClick={() => {
              haptic('tap')
              setSwitching(true)
            }}
          >
            <GroupBadge group={data.group} size={18} />
            <span className="app-header-name font-serif font-bold">{data.group.name}</span>
            {data.group.is_personal && (
              <Lock size={15} className="shrink-0 text-muted-foreground" aria-label="Only you" />
            )}
            <ChevronDown size={20} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
          <GroupActions
            group={data.group}
            members={data.members}
            userId={userId}
            supabase={data.supabase}
            demo={data.demo}
            v4={data.v4}
            onGroup={(group) => {
              data.setGroup(group)
              data.setGroups((current) => current.map((item) => (item.id === group.id ? group : item)))
            }}
            onReload={() => {
              refreshGroups().catch(() => {})
              data.load().catch(() => {})
            }}
            locations={data.groupLocations}
            locationsReady={data.locationsReady}
            myAreas={me?.areas ?? []}
            places={data.places}
            onLocations={data.setGroupLocations}
            onSwitch={() => setSwitching(true)}
            onLeft={(id) => {
              const rest = data.groups.filter((g) => g.id !== id)
              data.setGroups(rest)
              data.setGroup(rest[0] ?? null)
            }}
          />
          <ProfileButton profile={me} onClick={() => setHub(['menu'])} />
        </header>
        <SiteNotice supabase={data.supabase} demo={data.demo} />
        {switching && (
          <GroupSwitcher
            group={data.group}
            groups={data.groups}
            supabase={data.supabase}
            demo={data.demo}
            onClose={() => setSwitching(false)}
            onSwitch={(g) => {
              setSwitching(false)
              setHub([])
              data.setGroup(g)
            }}
            onCreated={(g) => {
              setSwitching(false)
              setHub([])
              data.setGroups((current) => orderSpaces([...current.filter((x) => x.id !== g.id), g]))
              data.setGroup(g)
              if (!g.is_personal) setTab('Group')
            }}
            onJoined={(g) => {
              setSwitching(false)
              setHub([])
              data.setGroups((current) =>
                current.some((item) => item.id === g.id) ? current : [...current, g],
              )
              data.setGroup(g)
            }}
          />
        )}
        {touring && <Walkthrough onDone={() => setTouring(false)} />}
        {askLocation && !touring && <LocationPrompt onDone={() => setAskLocation(false)} />}
        {data.offlineCopy && (
          <p className="next-time-note mb-4 text-sm">
            Showing the copy saved on this phone on{' '}
            {new Date(data.offlineCopy).toLocaleString(undefined, {
              weekday: 'short',
              hour: 'numeric',
              minute: '2-digit',
            })}
            . Changes you make are kept as drafts to review when you’re back online.
          </p>
        )}
        {!data.demo && <DraftsReview supabase={data.supabase} onApplied={() => data.load().catch(() => {})} />}
        {/* #395 (Round 156): a restaurant asks to use your photo of a dish */}
        {tab === 'Places' && <MenuPhotoAsks supabase={data.supabase} demo={data.demo} />}
        {me?.role === 'guest' && (
          <p className="next-time-note mb-4 text-sm">
            👀 You’re a guest in {data.group.name}. To add or
            rate places, ask them to make you a member.
          </p>
        )}
        {catchUp && (
          <CatchUpCard
            group={data.group}
            places={data.places}
            lists={data.lists}
            onSelect={setSelected}
            onDone={() => setCatchUpSeen(true)}
          />
        )}
        <div key={tab} className={`tab-pane tab-from-${direction}`}>
          {tab === 'Places' && (
            <section className="flex flex-col gap-4">
              {/* Round 107: a big serif title for where you are */}
              <h1 className="app-title">
                {placesView === 'lists' ? 'Lists' : placesView === 'home' ? 'Home' : 'Places'}
              </h1>
              {/* D3 (Round 83): underline tabs */}
              <UnderlineTabs
                seg
                label="Places, lists or home cooking"
                value={placesView}
                tabs={views.map((v) => ({ id: v, label: v === 'places' ? 'Places' : v === 'lists' ? 'Lists' : 'Home' }))}
                onChange={(view) => {
                  setSubDirection(views.indexOf(view) > views.indexOf(placesView) ? 'right' : 'left')
                  setPlacesView(view)
                }}
              />
              {placesView === 'home' && views.includes('home') ? (
                <div key="home" className={`tab-pane tab-from-${subDirection}`}>
                  <HomeTab
                    meals={data.homeMeals}
                    setMeals={data.setHomeMeals}
                    groupId={data.group.id}
                    groups={data.groups}
                    userId={userId}
                    names={names}
                    members={data.members}
                    supabase={data.supabase}
                    demo={data.demo}
                    v4={data.v4}
                    places={data.places}
                  />
                </div>
              ) : placesView === 'lists' ? (
                <div key="lists" className={`tab-pane tab-from-${subDirection}`}>
                  <ListsTab
                    lists={plainLists}
                    places={view}
                    userId={data.user?.id}
                    groupId={data.group.id}
                    demo={data.demo}
                    supabase={data.supabase}
                    onLists={setPlainLists}
                    onShowOnMap={(id) => {
                      setTripMapId(id)
                      setTab('Map')
                    }}
                    onSelect={setSelected}
                    trips={settingsOf(data.group).trips}
                    groups={data.groups}
                    onPlaceAdded={(p) => data.setPlaces((current) => [p, ...current])}
                  />
                </div>
              ) : (
                <div key="places" className={`tab-pane tab-from-${subDirection} flex flex-col gap-4`}>
                  {/* U2 (Round 87): you're standing at a saved place */}
                  {!data.loading && (
                    <YoureHere
                      places={data.places}
                      onOpen={setSelected}
                      onLog={(place) => openLog(place.id)}
                    />
                  )}
                  <StorageWarning supabase={data.supabase} admin={isAdmin} demo={data.demo} />
                  {/* #333 Wrapped is open */}
                  {!data.loading && <WrappedCard places={data.places} onOpen={() => setHub(['menu', 'wrapped'])} />}
                  {/* Round 112: Getting started (replaces the welcome card) */}
                  {!data.loading && (
                    <GettingStarted
                      key={data.group.id}
                      group={data.group}
                      places={data.places}
                      members={data.members.length}
                      onAdd={() => setAdding(true)}
                      onLog={() => openLog()}
                      onImport={inTry() ? undefined : () => setImporting(true)}
                    />
                  )}
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                        size={18}
                      />
                      <input
                        aria-label="Search places"
                        className="field field-icon search-field"
                        placeholder="Search places, dishes, notes"
                        type="search"
                        enterKeyHint="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        onKeyDown={(event) => event.key === 'Escape' && query && setQuery('')}
                      />
                      {query && (
                        <button
                          type="button"
                          className="search-clear"
                          aria-label="Clear search"
                          onClick={() => {
                            haptic('tap')
                            setQuery('')
                          }}
                        >
                          <X size={16} strokeWidth={2.5} />
                        </button>
                      )}
                    </div>
                    {/* Round 105: one + for logging a visit, adding a place or a home meal */}
                    <button
                      className="primary size-12 shrink-0"
                      aria-label="Add or log"
                      onClick={() => {
                        haptic('tap')
                        setChoosing(true)
                      }}
                    >
                      <Plus />
                    </button>
                  </div>
                  {deferredQuery.trim().length >= 2 && (found || filtered.length > 0) && (
                    // #225 everything that matches, grouped: places first, then food, lists…
                    <div className="surface-soft rise-panel flex flex-col gap-2 text-sm">
                      {filtered.length > 0 && (
                        <div className="flex flex-col gap-1">
                          <p className="section-label">
                            Places
                          </p>
                          {filtered.slice(0, 5).map((place) => (
                            <button key={place.id} className="text-left" onClick={() => setSelected(place)}>
                              📍 <strong>{place.name}</strong>
                              {place.cuisine && <span className="text-muted-foreground"> · {place.cuisine}</span>}
                            </button>
                          ))}
                        </div>
                      )}
                      {found && found.dishes.length > 0 && (
                        <div className="flex flex-col gap-1">
                          <p className="section-label">
                            Dishes
                          </p>
                          {found.dishes.map(({ dish, place }) => (
                            <button key={dish.id} className="text-left" onClick={() => setSelected(place)}>
                              <strong>{dish.name}</strong>{' '}
                              <span className="text-muted-foreground">at {place.name}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {found && found.lists.length > 0 && (
                        <div className="flex flex-col gap-1">
                          <p className="section-label">
                            Lists
                          </p>
                          {found.lists.map((l) => (
                            <button key={l.id} className="text-left" onClick={() => (setSubDirection('right'), setPlacesView('lists'))}>
                              {l.emoji} <strong>{l.name}</strong>
                            </button>
                          ))}
                        </div>
                      )}
                      {found && found.plans.length > 0 && (
                        <div className="flex flex-col gap-1">
                          <p className="section-label">
                            Plans
                          </p>
                          {found.plans.map((p) => (
                            <button key={p.id} className="text-left" onClick={() => setTab('Decide')}>
                              📅 <strong>{p.title}</strong>
                            </button>
                          ))}
                        </div>
                      )}
                      {found && found.meals.length > 0 && (
                        <div className="flex flex-col gap-1">
                          <p className="section-label">
                            Home cooking
                          </p>
                          {found.meals.map((m) => (
                            <button key={m.id} className="text-left" onClick={() => (setSubDirection('right'), setPlacesView('home'))}>
                              🍳 <strong>{m.name}</strong>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {/* Round 105: status words to tap; the Filter button holds the rest */}
                  <StatusRow
                    statuses={STATUSES}
                    status={filter as (typeof STATUSES)[number]}
                    onStatus={setFilter}
                    active={
                      (sort !== 'Newest' ? 1 : 0) +
                      (areaChoice ? 1 : 0) +
                      factKeys.length +
                      (openAt ? 1 : 0)
                    }
                    onOpen={() => setFiltering(true)}
                    chips={[
                      ...(sort !== 'Newest'
                        ? [{ key: 'sort', label: sort, onClear: () => setSort('Newest') }]
                        : []),
                      ...(areaChoice
                        ? [{ key: 'area', label: `Near ${areaChoice.name}`, onClear: () => setAreaName(null) }]
                        : []),
                      ...(openAt
                        ? [{ key: 'open', label: openAtLabel(openAt) ?? 'Open', onClear: () => setOpenAt(null) }]
                        : []),
                      ...factKeys.map((key) => ({
                        key: `fact-${key}`,
                        label: ATTRS.find((a) => a.key === key)?.yes ?? key,
                        onClear: () => setFactKeys((keys) => keys.filter((k) => k !== key)),
                      })),
                    ]}
                  />
                  {filtering && (
                    <FilterSheet
                      statuses={STATUSES}
                      status={filter}
                      counts={!data.loading && data.places.length > 0 ? counts : null}
                      onStatus={setFilter}
                      sorts={SORTS}
                      sort={sort}
                      onSort={(o: string) => setSort(o as (typeof SORTS)[number])}
                      areas={areaOptions.map((choice) => ({ key: choice.key, name: choice.name, shared: choice.shared }))}
                      area={areaChoice?.key ?? null}
                      onArea={setAreaName}
                      groupName={data.group.name}
                      factOptions={factOptions}
                      facts={factKeys}
                      onFacts={spaceFacts ? setFactKeys : undefined}
                      openAt={openAt}
                      onOpenAt={setOpenAt}
                      onClose={() => setFiltering(false)}
                      onReset={() => {
                        clearFilters()
                        setSort('Newest')
                      }}
                    />
                  )}
                  {(sort === 'Nearest' || sort === 'Open now, closest') && !origin && (
                    <p className="text-xs text-muted-foreground">
                      Finding you… If location is blocked, see{' '}
                      <button
                        type="button"
                        className="font-semibold text-primary underline"
                        onClick={openLocationSetup}
                      >
                        Location setup
                      </button>{' '}
                      or set Home in Settings to sort by distance.
                    </p>
                  )}
                  {/* #318 choose several places */}
                  {!data.loading && filtered.length > 1 && !picking && !listParts.some((part) => part.key !== 'want' && part.title) && (
                    <button className="pick-start" onClick={() => setPicking(new Set())}>
                      Select
                    </button>
                  )}
                  {picking && (
                    <PickBar
                      count={picking.size}
                      lists={plainLists}
                      onList={pickedToList}
                      onBeen={pickedBeen}
                      onDelete={pickedDelete}
                      onDone={() => setPicking(null)}
                    />
                  )}
                  {data.loading ? (
                    <div
                      className="flex flex-col gap-4"
                      aria-busy="true"
                      aria-label="Loading your places"
                    >
                      <div className="skeleton h-28" />
                      <div className="skeleton h-28" />
                      <div className="skeleton h-28" />
                    </div>
                  ) : filtered.length ? (
                    <>
                      {listParts.map(
                        (part, partIndex) =>
                          part.key === 'want' ? (
                            // Round 107: Want to try as photo cards you swipe sideways
                            <section key="want" className="flex flex-col gap-3">
                              <PfHead
                                title="Want to try"
                                action={`See all ${part.count}`}
                                onAction={() => setFilter('Want to try')}
                              />
                              <PfStrip>
                                {part.places.slice(0, 24).map((place) => (
                                  <PhotoCard
                                    key={place.id}
                                    title={place.name}
                                    sub={(wantCost(place)?.startsWith('~') ? [wantCost(place), place.cuisine] : [place.cuisine, wantCost(place)])
                                      .filter(Boolean)
                                      .join(' · ')}
                                    path={placePhoto(place)}
                                    seed={place.name}
                                    emoji={placeEmoji(place)}
                                    saved={place.pinned}
                                    onClick={() => setSelected(place)}
                                  />
                                ))}
                              </PfStrip>
                            </section>
                          ) : (
                            <section key={part.key} className="flex flex-col gap-2">
                              {part.title && (
                                <PfHead
                                  title={part.title}
                                  action={!picking && filtered.length > 1 && partIndex === firstRows ? 'Select' : undefined}
                                  onAction={() => setPicking(new Set())}
                                />
                              )}
                              <div className="pf-group place-section">
                                <MotionList className="place-list place-rows" ids={part.places.map((p) => p.id)}>
                                  {part.places.map((place) => (
                                    <PlaceCard
                                      key={place.id}
                                      place={place}
                                      names={names}
                                      members={data.members}
                                      home={home}
                                      hidden={!!hiddenIds?.has(place.id)}
                                      onSelect={picking ? togglePick : setSelected}
                                      picked={picking ? picking.has(place.id) : undefined}
                                      quiet={!!part.title}
                                    />
                                  ))}
                                </MotionList>
                              </div>
                            </section>
                          ),
                      )}
                      {morePlaces > 0 && (
                        <div ref={moreSentinel}>
                          <button className="secondary w-full" onClick={showAllPlaces}>
                            Show all {filtered.length} places
                          </button>
                        </div>
                      )}
                    </>
                  ) : data.places.length > 0 && filtersOn ? (
                    <div className="empty pop-in">
                      {/* #334 (Round 129) */}
                      <div className="mx-auto mb-2 max-w-xs overflow-hidden rounded-[20px]">
                        <PlateArt />
                      </div>
                      <p className="mt-2 font-serif text-xl font-bold">Nothing matches</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {query.trim()
                          ? `No places with “${query.trim()}”${filter !== 'All' ? ` in ${filter}` : ''}${areaChoice ? ` around ${areaChoice.name}` : ''}.`
                          : `No places in ${filter !== 'All' ? filter : 'this view'}${areaChoice ? ` around ${areaChoice.name}` : ''} yet.`}
                      </p>
                      <button className="secondary mx-auto mt-4" onClick={clearFilters}>
                        Show everything
                      </button>
                    </div>
                  ) : (
                    <EmptyMap hasPlaces={data.places.length > 0} />
                  )}
                </div>
              )}
            </section>
          )}
          {tab === 'Map' && (
            <>
              {tripList && (
                <div className="surface-soft mb-3 flex items-center justify-between gap-3 text-sm">
                  <span>
                    {tripList.kind === 'crawl' ? '🚶' : '✈️'} Showing <strong>{tripList.trip_city || tripList.name}</strong> only
                  </span>
                  <button className="text-primary underline" onClick={() => setTripMapId(null)}>
                    Show everything
                  </button>
                </div>
              )}
              {data.groups.length > 1 && !tripList && (
                <div className="mb-3 flex items-center justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">
                    {allGroups ? 'Showing places from all your groups' : 'Showing this group'}
                  </span>
                  <button
                    className={`chip chip-sm ${allGroups ? 'chip-active' : ''}`}
                    aria-pressed={allGroups}
                    onClick={() => setAllGroups(!allGroups)}
                  >
                    <Users size={14} className="inline" aria-hidden="true" /> All my groups
                  </button>
                </div>
              )}
              {/* D6 (Round 83): edge to edge; the page itself is locked while the Map tab is open */}
              <div className="map-bleed">
              <MapTab
                places={mapPlaces}
                anchor={anchor}
                apiKey={inTry() ? undefined : process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}
                onSelect={(place) => {
                  if (place.group_id === data.group?.id) return setSelected(place)
                  const g = data.groups.find((x) => x.id === place.group_id)
                  toast(`${place.name.replace(/^\S+\s/, '')} is in ${g?.name ?? 'another group'}`, {
                    action: g ? { label: 'Switch', onClick: () => data.setGroup(g) } : undefined,
                  })
                }}
                route={crawl.route}
                labels={crawl.labels}
                demo={data.demo}
                supabase={data.supabase}
                onAddFound={async (spot) => {
                  try {
                    const place = await addFoundPlace({
                      supabase: data.supabase,
                      demo: data.demo,
                      groupId: data.group!.id,
                      userId: data.user!.id,
                      found: spot,
                    })
                    data.setPlaces((current) => [place, ...current])
                    haptic('success')
                    track('explore_added')
                    toast.success(`${spot.name} added to Want to try`)
                    return true
                  } catch (error: any) {
                    toast.error(error?.message || 'Could not add that place')
                    return false
                  }
                }}
              />
              </div>
            </>
          )}
          {tab === 'Decide' && (
            <DecideTab
              places={view}
              allPlaces={data.places}
              members={data.members}
              names={names}
              groupId={data.group.id}
              loading={data.loading}
              onSelect={setSelected}
              onSurprise={() => setSurprising(true)}
              onWrapped={() => setHub(['menu', 'wrapped'])}
              home={anchor}
              nearSlot={
                <FromPicker
                  choice={fromChoice}
                  anchor={anchor}
                  locations={data.groupLocations}
                  mainId={settingsOf(data.group).main_location}
                  mine={me?.areas ?? []}
                  hasHome={!!home}
                  onChoose={chooseFrom}
                />
              }
              meals={data.homeMeals}
              userId={userId}
              turns={data.v4 && settingsOf(data.group).turns}
              weather={settingsOf(data.group).weather}
              aiIdeas={flag('ai_ideas')}
              decide={decide}
              lists={data.lists}
              onLists={data.setLists}
              group={data.group}
              supabase={data.supabase}
              demo={data.demo}
              onShowOnMap={(id) => {
                setTripMapId(id)
                setTab('Map')
              }}
              onPlaceAdded={(place) => data.setPlaces((current) => [place, ...current])}
              onPlaceUpdated={(place) =>
                data.setPlaces((current) => current.map((p) => (p.id === place.id ? place : p)))
              }
            />
          )}
          {tab === 'Group' && (
            <GroupTab
              group={data.group}
              groups={data.groups}
              places={data.places}
              members={data.members}
              userId={data.user?.id}
              supabase={data.supabase}
              demo={data.demo}
              onGroup={(group) => {
                data.setGroup(group)
                data.setGroups((current) => current.map((item) => (item.id === group.id ? group : item)))
              }}
              v4={data.v4}
              onReload={() => {
                data.load().catch(() => {})
              }}
              view={view}
              meals={data.homeMeals}
              names={names}
              onSelect={setSelected}
              onLeft={(id) => {
                const rest = data.groups.filter((g) => g.id !== id)
                data.setGroups(rest)
                data.setGroup(rest[0] ?? null)
              }}
            />
          )}
        </div>
      </div>
      <nav className={`tab-bar ${typing ? 'tab-bar-hidden' : ''}`} aria-label="Main">
        {/* Round 105: the sidebar on a computer starts with the wordmark */}
        <span className="tab-brand" aria-hidden="true">
          <Wordmark height={24} />
        </span>
        <span
          className="tab-indicator"
          aria-hidden="true"
          style={{ transform: `translateX(${tabIndex(tab) * 100}%)` }}
        />
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            className={tab === id ? 'tab-active' : ''}
            aria-current={tab === id ? 'page' : undefined}
            key={id}
            onClick={() => setTab(id)}
          >
            <Icon size={21} strokeWidth={tab === id ? 2.4 : 2} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      {hub.length > 0 && (
        <ProfileHub
          pages={hub}
          onPages={setHub}
          profile={me}
          group={data.group}
          places={view}
          allPlaces={data.places}
          members={data.members}
          userId={userId}
          names={names}
          meals={data.homeMeals}
          onSelect={(place) => {
            setHub([])
            setSelected(place)
          }}
          onGroups={() => {
            setHub([])
            setSwitching(true)
          }}
          settings={{
            userId,
            supabase: data.supabase,
            demo: data.demo,
            home,
            onHome: setHome,
            onProfile: (changes) =>
              data.setMembers((current) =>
                current.map((member) =>
                  member.id === userId ? { ...member, ...changes } : member,
                ),
              ),
            onGroup: (group) => {
              data.setGroup(group)
              data.setGroups((current) => current.map((item) => (item.id === group.id ? group : item)))
            },
            onSignOut: signOut,
            members: data.members,
            v4: data.v4,
            onReload: () => {
              data.load().catch(() => {})
            },
            places: data.places,
            lists: plainLists,
            onImported: (added, newLists) => {
              if (data.demo) {
                data.setPlaces((current) => [...added, ...current])
                if (newLists.length) setPlainLists([...plainLists, ...newLists])
              } else data.load().catch(() => {})
            },
          }}
        />
      )}
      {importing && (
        <ImportOverlay label="Import places" title="Import places" onClose={() => setImporting(false)}>
          <ImportPlaces
            supabase={data.supabase}
            demo={data.demo}
            groupId={data.group.id}
            userId={data.user.id}
            places={data.places}
            lists={plainLists}
            near={home}
            onImported={(added, newLists) => {
              if (data.demo) {
                data.setPlaces((current) => [...added, ...current])
                if (newLists.length) setPlainLists([...plainLists, ...newLists])
              } else data.load().catch(() => {})
            }}
          />
        </ImportOverlay>
      )}
      {surprising && (
        <SurpriseSheet
          places={view}
          members={data.members}
          anchor={anchor}
          onClose={() => setSurprising(false)}
          onOpen={(place) => {
            setSurprising(false)
            setSelected(place)
          }}
        />
      )}
      {choosing && (
        <Sheet label="Add or log" onClose={() => setChoosing(false)}>
          <h2 className="mb-3 font-serif text-2xl font-bold">What are you adding?</h2>
          <DnCard>
            <DnRow
              icon={<CheckCheck size={20} />}
              title="Log a visit"
              sub="Rate a place you just ate at"
              onClick={() => {
                setChoosing(false)
                openLog()
              }}
            />
            <DnRow
              icon={<Bookmark size={20} />}
              title="Add a place"
              sub="Save somewhere to try"
              onClick={() => {
                setChoosing(false)
                setAdding(true)
              }}
            />
            {views.includes('home') && (
              <DnRow
                icon={<CookingPot size={20} />}
                title="Cooked at home"
                sub="Add a home-cooked meal"
                onClick={() => {
                  setChoosing(false)
                  setSubDirection('right')
                  setPlacesView('home')
                }}
              />
            )}
          </DnCard>
        </Sheet>
      )}
      {quickLog && (
        <QuickLogSheet
          places={data.places}
          userId={data.user.id}
          demo={data.demo}
          supabase={data.supabase}
          startWith={logAt}
          onClose={() => setQuickLog(false)}
          v4={data.v4}
          scale={data.v4 ? settingsOf(data.group).scale : '5'}
          members={data.members}
          turns={data.v4 && settingsOf(data.group).turns}
          onCookedAtHome={
            views.includes('home')
              ? () => {
                  setQuickLog(false)
                  setPlacesView('home')
                }
              : undefined
          }
          onAddNew={() => {
            setQuickLog(false)
            setAdding(true)
          }}
          onUpdate={(place) =>
            data.setPlaces((current) =>
              current.map((item) => (item.id === place.id ? place : item)),
            )
          }
        />
      )}
      {adding && (
        <AddPlaceSheet
          userId={data.user.id}
          groupId={data.group.id}
          demo={data.demo}
          supabase={data.supabase}
          shared={shared}
          near={groupAnchor(data.groupLocations) ?? middleOf(data.places)}
          onClose={() => {
            setAdding(false)
            setShared(null)
          }}
          onSaved={(place) => {
            track('place_added', { status: place.status, source: place.google_place_id.split(':')[0] })
            data.setPlaces([place, ...data.places])
            notifyMates({ type: 'place_added', placeId: place.id })
          }}
        />
      )}
      {selected && (
        <PlaceSheet
          place={selected}
          userId={data.user.id}
          names={names}
          members={data.members}
          lists={plainLists}
          onLists={setPlainLists}
          demo={data.demo}
          supabase={data.supabase}
          group={data.group}
          groups={data.groups}
          v4={data.v4}
          allPlaces={data.places}
          menuImport={flag('menu_import')}
          menuAi={(data.v4 || data.demo) && flag('menu_ai', isAdmin || data.demo)}
          claims={data.v4 && flag('restaurant_claims')}
          onMealAdded={(meal) => data.setHomeMeals([meal, ...data.homeMeals])}
          onOpenPlace={(p) => setSelected(p)}
          onPlaceAdded={(p) => data.setPlaces((current) => [p, ...current])}
          onMerged={(otherId) => {
            data.setPlaces((current) => current.filter((item) => item.id !== otherId))
            setSelected(null)
            if (!data.demo) data.load().catch(() => {})
          }}
          onClose={() => setSelected(null)}
          onUpdate={(place) => {
            data.setPlaces(
              data.places.map((item) =>
                item.id === place.id ? (blind ? mergeMasked(item, place, userId) : place) : item,
              ),
            )
          }}
          onDelete={() => {
            data.setPlaces((current) => current.filter((item) => item.id !== selected.id))
            setSelected(null)
          }}
          onRestore={(restored) =>
            data.setPlaces((current) =>
              current.some((item) => item.id === restored.id) ? current : [restored, ...current],
            )
          }
        />
      )}
      {!data.loading && (
        <HoursRefresher
          places={data.places}
          supabase={data.supabase}
          demo={data.demo}
          onPlace={(id, changes) =>
            data.setPlaces((current) =>
              current.map((item) => (item.id === id ? { ...item, ...changes } : item)),
            )
          }
        />
      )}
      <LocationSetupHost />
    </main>
    </ScaleContext.Provider>
    </SocialContext.Provider>
  )
}

/** All · Been · Want to try · Pinned (the bar itself lives in status-filter.tsx). */
const STATUSES = ['All', 'Been', 'Want to try', 'Pinned'] as const
const SORTS = ['Newest', 'Top rated', 'Nearest', 'Open now, closest', 'A–Z'] as const

/** Round 105: with nothing narrowing the list, places split into "Want to try" and "Been" cards;
 *  otherwise one card. `shown` is what's drawn so far, `all` gives the counts. */
function placeSections(shown: Place[], all: Place[], split: boolean) {
  if (!split) return [{ key: 'all', title: '', count: all.length, places: shown }]
  const want = (p: Place) => p.status === 'Want to try'
  const parts = [
    { key: 'want', title: 'Want to try', count: all.filter(want).length, places: all.filter(want) },
    { key: 'been', title: 'Been', count: all.filter((p) => !want(p)).length, places: shown.filter((p) => !want(p)) },
  ]
  return parts.filter((part) => part.places.length > 0)
}
