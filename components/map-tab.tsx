'use client'
import { EmptyCard, MapArt } from './empty-art'
import { OutOf, Photo, placePhoto, placeEmoji } from './photo-first'
import { useShowScore } from './score-input'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { LocateFixed, MapPin, SlidersHorizontal, Telescope, X } from 'lucide-react'
import { toast } from 'sonner'
import { notYetSaved, type FoundSpot } from '@/lib/add-found'
import { distanceKm, mustTry } from '@/lib/stats'
import { AdvancedMarker, Map, useMap, useMapsLibrary } from '@vis.gl/react-google-maps'
import { groupPins } from '@/lib/pin-groups'
import { googleNearby } from './nearby-off-list'
import { nearestSpots } from '@/lib/explore'
import type { Place, Status } from '@/hooks/use-crumbs-data'
import { placeAverage } from './place-card'
import { OsmMap } from './osm-map'
import { markGoogleDown, useGoogleDown } from '@/lib/google-status'
import { heatSpots, markerClass, type PinMode } from '@/lib/place-info'
import { haptic } from '@/lib/motion'
import { ROUGH, fixLocationAction, locate } from '@/lib/location'
import { useGoogleProvider, useWantGoogle } from './maps-provider'
function FitBounds({ places }: { places: Place[] }) {
  const map = useMap()
  const located = places.filter((place) => place.latitude !== null && place.longitude !== null)
  // Only re-fit when the pins themselves change, not on every data reload (which would
  // yank the view back while someone is panning or zooming).
  const key = located.map((place) => `${place.id}:${place.latitude},${place.longitude}`).join('|')
  useEffect(() => {
    if (!map || !located.length) return
    const bounds = new (globalThis as any).google.maps.LatLngBounds()
    located.forEach((place) => bounds.extend({ lat: place.latitude!, lng: place.longitude! }))
    map.fitBounds(bounds, 64)
    if (located.length === 1) {
      // fitBounds on one point zooms to rooftop level; back off to a neighbourhood view
      const listener = map.addListener('idle', () => {
        if ((map.getZoom() ?? 0) > 15) map.setZoom(15)
        listener.remove()
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key])
  return null
}
/** #26 dashed walking line for a food crawl (Google map). */
function RouteLine({ route }: { route: { lat: number; lng: number }[] }) {
  const map = useMap()
  useEffect(() => {
    const g = (globalThis as any).google
    if (!map || !g || route.length < 2) return
    const line = new g.maps.Polyline({
      path: route,
      map,
      strokeOpacity: 0,
      icons: [
        {
          icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.85, strokeColor: '#7b2d5b', scale: 4 },
          offset: '0',
          repeat: '16px',
        },
      ],
    })
    return () => line.setMap(null)
  }, [map, route])
  return null
}
/** #24 heatmap on the Google map: warm circles (Google's own heatmap layer is retired). */
function HeatCircles({ places, onPick }: { places: Place[]; onPick: (id: string) => void }) {
  const map = useMap()
  useEffect(() => {
    const g = (globalThis as any).google
    if (!map || !g) return
    const circles = heatSpots(places).map((spot) => {
      const circle = new g.maps.Circle({
        map,
        center: { lat: spot.lat, lng: spot.lng },
        radius: spot.radius,
        strokeWeight: 0,
        fillColor: '#d9541c',
        fillOpacity: spot.opacity,
        clickable: true,
      })
      circle.addListener('click', () => onPick(spot.id))
      return circle
    })
    return () => circles.forEach((circle: any) => circle.setMap(null))
  }, [map, places, onPick])
  return null
}
/** Where the map is looking (and how far in), for Explore. */
type MapView = { lat: number; lng: number; zoom?: number | null }
// Round 96: Explore only zoomed in to about a neighbourhood, and at most this many new spots.
const EXPLORE_MIN_ZOOM = 13
const EXPLORE_MAX_SPOTS = 40

/** Lets the Explore button ask the Google map where it's looking. */
function CenterProbe({ onProbe }: { onProbe: (probe: () => MapView | null) => void }) {
  const map = useMap()
  useEffect(() => {
    onProbe(() => {
      const c = map?.getCenter()?.toJSON()
      return c ? { ...c, zoom: map?.getZoom() ?? null } : null
    })
  }, [map, onProbe])
  return null
}
/** E9 (Round 77): overlapping pins become one bubble with a count; tapping it zooms in. */
function GroupedPins({ places, render }: { places: Place[]; render: (place: Place) => React.ReactNode }) {
  const map = useMap()
  const [zoom, setZoom] = useState(12)
  useEffect(() => {
    if (!map) return
    const update = () => setZoom(map.getZoom() ?? 12)
    update()
    const listener = map.addListener('idle', update)
    return () => listener.remove()
  }, [map])
  const pins = useMemo(
    () =>
      places
        .filter((p) => p.latitude !== null && p.longitude !== null)
        .map((p) => ({ id: p.id, lat: p.latitude!, lng: p.longitude!, place: p })),
    [places],
  )
  const groups = useMemo(() => groupPins(pins, zoom), [pins, zoom])
  return (
    <>
      {groups.map((group) =>
        group.items.length === 1 ? (
          render(group.items[0].place)
        ) : (
          <AdvancedMarker
            key={group.key}
            position={{ lat: group.lat, lng: group.lng }}
            onClick={() => {
              haptic('tap')
              const bounds = new (window as any).google.maps.LatLngBounds()
              group.items.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }))
              map?.fitBounds(bounds, 64)
            }}
          >
            <div className="marker marker-group" aria-label={`${group.items.length} places here`}>
              {group.items.length}
            </div>
          </AdvancedMarker>
        ),
      )}
    </>
  )
}

function Recenter({ target }: { target: { lat: number; lng: number } | null }) {
  const map = useMap()
  useEffect(() => {
    if (!map || !target) return
    map.panTo(target)
    map.setZoom(14)
  }, [map, target])
  return null
}

/**
 * Sizes the map to the room that's really left: from where it starts on the page down to the tab
 * bar, so every button on it is on screen without scrolling (the group name can wrap to two lines,
 * rows above can come and go, phone toolbars slide away, so this measures instead of guessing).
 */
function useFitMapHeight(ref: React.RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      const main = el.closest('main')
      const pad = (main && parseFloat(getComputedStyle(main).paddingBottom)) || 112
      const top = el.getBoundingClientRect().top + window.scrollY
      el.style.setProperty('--map-fit-h', `${Math.max(260, Math.floor(window.innerHeight - top - pad))}px`)
    }
    fit()
    // Once the tab's opening animation has settled, and whenever the page above changes size.
    const settle = setTimeout(fit, 400)
    const observer = new ResizeObserver(fit)
    observer.observe(document.body)
    window.addEventListener('resize', fit)
    return () => {
      clearTimeout(settle)
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [ref])
}

export function MapTab({
  places,
  apiKey,
  onSelect,
  route = [],
  labels = {},
  demo = false,
  onAddFound,
  supabase,
  anchor = null,
}: {
  /** Round 77: the group's main location (or this phone's swap): a button flies the map there */
  anchor?: { lat: number; lng: number; label: string } | null
  demo?: boolean
  /** for the Google backup's allowance check */
  supabase?: any
  /** #36 Explore: save an OpenStreetMap spot to Want to try */
  onAddFound?: (spot: FoundSpot) => Promise<boolean>
  route?: { lat: number; lng: number }[]
  labels?: Record<string, string>
  places: Place[]
  apiKey?: string
  onSelect: (place: Place) => void
}) {
  const show = useShowScore()
  const frame = useRef<HTMLDivElement>(null)
  useFitMapHeight(frame)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [filter, setFilter] = useState<'All' | Status | 'Pinned'>('All')
  // #22 extra filters + #21 pin colours (pin colours are remembered on this phone).
  const [showFilters, setShowFilters] = useState(false)
  const [heat, setHeat] = useState(false)
  // #36 Explore: everything to eat around where the map is looking, from OpenStreetMap (free).
  const [spots, setSpots] = useState<FoundSpot[] | null>(null)
  const [spotId, setSpotId] = useState<string | null>(null)
  const [exploring, setExploring] = useState(false)
  const [exploreCenter, setExploreCenter] = useState<{ lat: number; lng: number } | null>(null)
  const centerProbe = useRef<(() => MapView | null) | null>(null)
  const setProbe = useCallback((probe: () => MapView | null) => {
    centerProbe.current = probe
  }, [])
  const spot = spots?.find((s) => s.google_place_id === spotId) ?? null
  // The telescope is a toggle: tap to look around, tap again to stop looking or to clear the spots.
  const exploreAbort = useRef<AbortController | null>(null)
  useEffect(() => () => exploreAbort.current?.abort(), []) // leaving the map stops a look-around
  function stopExploring() {
    haptic('tap')
    exploreAbort.current?.abort()
    exploreAbort.current = null
    setExploring(false)
    setSpots(null)
    setSpotId(null)
  }
  async function explore() {
    if (exploring || spots) return stopExploring()
    haptic('tap')
    const view = centerProbe.current?.() ?? null
    const center = view ? { lat: view.lat, lng: view.lng } : location
    // Round 96 (Aidan: "a restriction on distance… to reduce crash possibilities and loading
    // times"): Explore looks about 1 km around the middle of the map, so it only runs zoomed in to
    // a neighbourhood. Zoomed further out, the map zooms in there first.
    if (view?.zoom != null && view.zoom < EXPLORE_MIN_ZOOM) {
      setLocateTarget({ ...center })
      toast('Zoomed in. Explore looks about 1 km around the middle of the map')
    }
    const abort = new AbortController()
    exploreAbort.current = abort
    const giveUp = setTimeout(() => abort.abort(new Error('timeout')), 30000)
    setExploring(true)
    setExploreCenter(center)
    setPreviewId(null)
    try {
      let found: FoundSpot[]
      if (demo)
        found = [
          ['Golden Dumpling', 'Chinese', 0.003, 0.002],
          ['Café Luna', 'Coffee Shop', -0.002, 0.004],
          ['Smash Burger Co', 'Burger', 0.004, -0.003],
        ].map(([name, cuisine, dLat, dLng], i) => ({
          google_place_id: `osm:N${900 + i}`,
          name: name as string,
          cuisine: cuisine as string,
          formatted_address: null,
          latitude: center.lat + (dLat as number),
          longitude: center.lng + (dLng as number),
          website: null,
          google_maps_url: null,
        }))
      else {
        // Free open map data first; when it's busy or empty, Google's nearby search once (it uses the
        // Google allowance, like "Discover nearby" does).
        found = []
        let freeError: string | null = null
        try {
          const url = new URL('/api/osm/nearby', window.location.origin)
          url.searchParams.set('lat', String(center.lat))
          url.searchParams.set('lon', String(center.lng))
          const response = await fetch(url, { signal: abort.signal })
          const json = await response.json().catch(() => ({}))
          if (!response.ok) throw new Error(json.error || 'Could not explore right now')
          found = json.results ?? []
        } catch (error: any) {
          if (abort.signal.aborted) throw error
          freeError = error?.message || 'Could not explore right now'
        }
        if ((freeError || !found.length) && googlePlaces && !googleDown) {
          found = await googleNearby(googlePlaces, center, supabase).catch(() => found)
        }
        if (freeError && !found.length) throw new Error(freeError)
      }
      if (abort.signal.aborted) return
      const fresh = nearestSpots(notYetSaved(found, places), center, EXPLORE_MAX_SPOTS)
      setSpots(fresh)
      if (!fresh.length) toast('Nothing new to eat around here')
    } catch (error: any) {
      // Stopped by you (or by leaving the map): no message. Took too long: say so plainly.
      if (abort.signal.aborted && abort.signal.reason?.message !== 'timeout') return
      toast.error(
        abort.signal.aborted
          ? 'Map data is taking too long right now. Try again in a minute.'
          : error?.message || 'Could not explore right now',
      )
    } finally {
      clearTimeout(giveUp)
      if (exploreAbort.current === abort) {
        exploreAbort.current = null
        setExploring(false)
      }
    }
  }
  const [minRating, setMinRating] = useState(0)
  const [prices, setPrices] = useState<number[]>([])
  const [cuisine, setCuisine] = useState<string | null>(null)
  const [pinMode, setPinModeState] = useState<PinMode>(() => {
    try {
      return localStorage.getItem('crumbs-pin-mode') === 'status' ? 'status' : 'rating'
    } catch {
      return 'rating'
    }
  })
  function setPinMode(mode: PinMode) {
    setPinModeState(mode)
    try {
      localStorage.setItem('crumbs-pin-mode', mode)
    } catch {}
  }
  const cuisines = useMemo(
    () => [...new Set(places.map((place) => place.cuisine).filter((c): c is string => !!c))].sort(),
    [places],
  )
  const extraCount = (minRating ? 1 : 0) + (prices.length ? 1 : 0) + (cuisine ? 1 : 0) + (heat ? 1 : 0)
  const [location, setLocation] = useState({ lat: 20, lng: 0 })
  const [locateTarget, setLocateTarget] = useState<{ lat: number; lng: number } | null>(null)
  const filtered = useMemo(
    () =>
      places.filter(
        (place) =>
          (filter === 'All' || (filter === 'Pinned' ? place.pinned : place.status === filter)) &&
          (!minRating || placeAverage(place) >= minRating) &&
          (!prices.length || (place.price_level !== null && prices.includes(place.price_level))) &&
          (!cuisine || place.cuisine === cuisine),
      ),
    [filter, places, minRating, prices, cuisine],
  )
  const preview = filtered.find((place) => place.id === previewId) ?? null
  const googleDown = useGoogleDown()
  const googlePlaces = useMapsLibrary('places')
  const [chooseOsm, setChooseOsm] = useState(false)
  const [googleReady, setGoogleReady] = useState(false)
  useEffect(() => {
    try {
      setChooseOsm(localStorage.getItem('crumbs-map') === 'osm')
    } catch {}
  }, [])
  // If Google's map hasn't drawn after a while, treat it as unavailable (e.g. daily quota hit).
  useEffect(() => {
    if (!apiKey || googleReady || chooseOsm || googleDown) return
    const timer = setTimeout(() => markGoogleDown(), 12000)
    return () => clearTimeout(timer)
  }, [apiKey, googleReady, chooseOsm, googleDown])
  const useOsm = chooseOsm || googleDown || !apiKey
  useWantGoogle(!useOsm)
  const providerReady = useGoogleProvider()
  function pickProvider(osm: boolean) {
    setChooseOsm(osm)
    try {
      localStorage.setItem('crumbs-map', osm ? 'osm' : 'google')
    } catch {}
  }
  // Centre on you only if location is already allowed (or remembered); the Locate button asks.
  useEffect(() => {
    let live = true
    locate({ maxAge: ROUGH, ask: false }).then((fix) => live && fix && setLocation(fix))
    return () => {
      live = false
    }
  }, [])
  return (
    <div className="flex flex-col gap-3">
      {!places.length && (
        <div className="map-empty">
          <EmptyCard art={<MapArt />} title="Your map is empty">
            Places you add show up here as pins. Explore shows spots nearby; tap one to save it.
          </EmptyCard>
        </div>
      )}
      {places.some((place) => place.latitude === null) && (
        <p className="surface-soft text-sm">
          📍 {places.filter((place) => place.latitude === null).length} saved place(s) have no map
          pin. Open one and tap <strong>Find on map</strong>.
        </p>
      )}
      <div ref={frame} className="map-frame relative overflow-hidden rounded-[28px]">
        <div className="chip-row absolute left-3 right-3 top-3 z-10">
          {['All', 'Been', 'Want to try', 'Pinned'].map((item) => (
            <button
              key={item}
              aria-pressed={filter === item}
              className={`chip ${filter === item ? 'chip-active' : ''}`}
              onClick={() => setFilter(item as typeof filter)}
            >
              {item}
            </button>
          ))}
        </div>
        {heat && !showFilters && (
          <p className="heat-legend absolute bottom-3 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap">🔥 Bigger, darker = more visits</p>
        )}
        {showFilters && (
          <div className="surface map-filters absolute bottom-24 left-3 right-3 z-20 flex flex-col gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Show</p>
              <div className="chip-row mt-1">
                {[
                  [false, 'Pins'],
                  [true, 'Where we eat most'],
                ].map(([value, label]) => (
                  <button
                    key={String(value)}
                    aria-pressed={heat === value}
                    className={`chip chip-sm ${heat === value ? 'chip-active' : ''}`}
                    onClick={() => {
                      haptic('select')
                      setHeat(value as boolean)
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Rating
              </p>
              <div className="chip-row mt-1">
                {[0, 3, 4, 4.5].map((value) => (
                  <button
                    key={value}
                    aria-pressed={minRating === value}
                    className={`chip chip-sm ${minRating === value ? 'chip-active' : ''}`}
                    onClick={() => setMinRating(value)}
                  >
                    {value ? `${value}★+` : 'Any'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Price
              </p>
              <div className="chip-row mt-1">
                {[1, 2, 3, 4].map((level) => (
                  <button
                    key={level}
                    aria-pressed={prices.includes(level)}
                    className={`chip chip-sm ${prices.includes(level) ? 'chip-active' : ''}`}
                    onClick={() =>
                      setPrices(
                        prices.includes(level)
                          ? prices.filter((p) => p !== level)
                          : [...prices, level],
                      )
                    }
                  >
                    {'$'.repeat(level)}
                  </button>
                ))}
              </div>
            </div>
            {cuisines.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Cuisine
                </p>
                <div className="chip-row mt-1">
                  <button
                    aria-pressed={!cuisine}
                    className={`chip chip-sm ${!cuisine ? 'chip-active' : ''}`}
                    onClick={() => setCuisine(null)}
                  >
                    Any
                  </button>
                  {cuisines.map((item) => (
                    <button
                      key={item}
                      aria-pressed={cuisine === item}
                      className={`chip chip-sm ${cuisine === item ? 'chip-active' : ''}`}
                      onClick={() => setCuisine(cuisine === item ? null : item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Pin colours
              </p>
              <div className="chip-row mt-1">
                {(
                  [
                    ['rating', 'By rating'],
                    ['status', 'Been / want to try'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    aria-pressed={pinMode === mode}
                    className={`chip chip-sm ${pinMode === mode ? 'chip-active' : ''}`}
                    onClick={() => setPinMode(mode)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-between">
              <button
                className="text-sm text-muted-foreground underline"
                onClick={() => {
                  setMinRating(0)
                  setPrices([])
                  setCuisine(null)
                }}
              >
                Clear filters
              </button>
              <button
                className="text-sm font-bold text-primary"
                onClick={() => setShowFilters(false)}
              >
                Done
              </button>
            </div>
          </div>
        )}
        {useOsm ? (
          <OsmMap
            places={filtered}
            center={location}
            locateTarget={locateTarget}
            onPick={setPreviewId}
            onBackgroundClick={() => setPreviewId(null)}
            pinMode={pinMode}
            selectedId={previewId}
            route={route}
            labels={labels}
            heat={heat}
            spots={spots ?? []}
            onSpot={(id) => {
              setPreviewId(null)
              setSpotId(id)
            }}
            onProbe={setProbe}
          />
        ) : !providerReady ? (
          // Round 91: Google's code is still loading (E27); the map can't exist before it
          <div className="map-fit skeleton w-full" aria-busy="true" aria-label="Loading the map" />
        ) : (
          <>
            <Map
              onTilesLoaded={() => setGoogleReady(true)}
              mapId="DEMO_MAP_ID"
              onClick={() => setPreviewId(null)}
              gestureHandling="greedy"
              disableDefaultUI
              defaultCenter={location}
              defaultZoom={2}
              className="map-fit w-full"
            >
              <FitBounds places={filtered} />
              <Recenter target={locateTarget} />
              <RouteLine route={route} />
              <CenterProbe onProbe={setProbe} />
              {(spots ?? []).map((s) => (
                <AdvancedMarker
                  key={s.google_place_id}
                  position={{ lat: s.latitude, lng: s.longitude }}
                  onClick={() => {
                    setPreviewId(null)
                    setSpotId(s.google_place_id)
                  }}
                >
                  <div className={`marker marker-ghost ${spotId === s.google_place_id ? 'marker-selected' : ''}`}>+</div>
                </AdvancedMarker>
              ))}
              {heat && <HeatCircles places={filtered} onPick={setPreviewId} />}
              {!heat && (
                <GroupedPins
                  places={filtered}
                  render={(place) => (
                    <AdvancedMarker
                      key={place.id}
                      position={{ lat: place.latitude!, lng: place.longitude! }}
                      onClick={() => setPreviewId(place.id)}
                    >
                      <div
                        className={`marker ${markerClass(place, placeAverage(place), pinMode)} ${previewId === place.id ? 'marker-selected' : ''}`}
                      >
                        {labels[place.id] ?? (placeAverage(place) ? show(placeAverage(place)) : '+')}
                      </div>
                    </AdvancedMarker>
                  )}
                />
              )}
            </Map>
          </>
        )}

        {spots && (
          <button
            type="button"
            className="chip chip-sm chip-active absolute right-3 top-16 z-10"
            aria-label="Stop exploring"
            onClick={() => {
              setSpots(null)
              setSpotId(null)
            }}
          >
            <Telescope size={14} className="mr-1" aria-hidden="true" /> {spots.length} new spot{spots.length === 1 ? '' : 's'} <X size={14} className="ml-1" />
          </button>
        )}
        {spot && !preview && (
          <div
            key={spot.google_place_id}
            className="surface preview-pop absolute bottom-4 left-3 right-16 z-10 flex flex-col gap-2"
          >
            <div>
              <p className="tag mb-1 w-fit">New to you</p>
              <p className="font-serif text-xl font-bold">{spot.name}</p>
              <p className="text-xs text-muted-foreground">
                {[
                  spot.cuisine,
                  spot.formatted_address,
                  exploreCenter &&
                    (() => {
                      const km = distanceKm(exploreCenter, { lat: spot.latitude, lng: spot.longitude })
                      return km < 1 ? `${Math.round(km * 100) * 10} m from the map centre` : `${km.toFixed(1)} km from the map centre`
                    })(),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                className="primary !min-h-10 flex-1 !px-3 text-sm"
                disabled={!onAddFound}
                onClick={async () => {
                  if (!onAddFound || !(await onAddFound(spot))) return
                  setSpots((current) => current?.filter((s) => s.google_place_id !== spot.google_place_id) ?? null)
                  setSpotId(null)
                }}
              >
                + Want to try
              </button>
              <a
                className="secondary !min-h-10 !px-3 text-sm"
                target="_blank"
                rel="noreferrer"
                href={
                  spot.google_maps_url ||
                  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${spot.name} ${spot.latitude},${spot.longitude}`)}`
                }
              >
                Look
              </a>
              <button className="icon-btn !h-10 !w-10" aria-label="Close" onClick={() => setSpotId(null)}>
                ×
              </button>
            </div>
            <p className="text-[0.6875rem] text-muted-foreground">© OpenStreetMap contributors</p>
          </div>
        )}
        {preview && (
          <div
            key={preview.id}
            className="surface preview-pop absolute bottom-4 left-3 right-16 z-10 flex flex-col gap-2"
          >
            <div className="flex items-start gap-3">
              {/* Round 108: the place's photo beside its name */}
              <Photo path={placePhoto(preview)} seed={preview.name} emoji={placeEmoji(preview)} alt="" className="map-preview-photo" />
              <div className="min-w-0 flex-1">
                <p className="font-serif text-xl">{preview.name}</p>
                <p className="text-xs text-muted-foreground">
                  {[
                    preview.status,
                    preview.cuisine,
                    preview.price_level ? '$'.repeat(preview.price_level) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {mustTry(preview.dishes ?? [])[0] && (
                  <p className="mt-1 text-xs">
                    <span className="tag mr-1 !px-2 !py-0.5 !text-[0.625rem]">MUST TRY</span>
                    <strong>{mustTry(preview.dishes ?? [])[0].name}</strong>
                  </p>
                )}
              </div>
              {placeAverage(preview) > 0 && <OutOf value={show(placeAverage(preview))} />}
            </div>
            <div className="flex gap-2">
              <button
                className="primary !min-h-10 flex-1 !px-3 text-sm"
                onClick={() => onSelect(preview)}
              >
                Details
              </button>
              <a
                className="secondary !min-h-10 flex-1 !px-3 text-sm"
                target="_blank"
                rel="noreferrer"
                href={
                  preview.google_maps_url ||
                  `https://www.google.com/maps/dir/?api=1&destination=${preview.latitude},${preview.longitude}`
                }
              >
                Directions
              </a>
              <button
                className="icon-btn !h-10 !w-10"
                aria-label="Close preview"
                onClick={() => setPreviewId(null)}
              >
                ×
              </button>
            </div>
          </div>
        )}
        {apiKey && (
          <button
            type="button"
            className="chip chip-sm absolute left-3 top-16 z-10"
            onClick={() => pickProvider(!chooseOsm)}
          >
            {useOsm
              ? googleDown && !chooseOsm
                ? 'Basic map (main map unavailable)'
                : 'Use main map'
              : 'Use basic map'}
          </button>
        )}
        {!preview && !spot && (
          <button
            type="button"
            aria-pressed={showFilters}
            aria-label="More filters and pin colours"
            className={`icon-btn map-filter-btn absolute bottom-12 left-4 z-10 ${showFilters || extraCount ? 'map-filter-on' : ''}`}
            onClick={() => {
              haptic('tap')
              setShowFilters(!showFilters)
            }}
          >
            <SlidersHorizontal size={20} />
            {extraCount ? <span className="map-filter-count">{extraCount}</span> : null}
          </button>
        )}
        <button
          type="button"
          aria-label={
            exploring
              ? 'Stop looking around'
              : spots
                ? 'Hide the spots found'
                : 'Explore places to eat around here'
          }
          aria-pressed={exploring || !!spots}
          className={`icon-btn explore-btn absolute bottom-20 right-4 z-10 ${showFilters ? 'hidden' : ''}`}
          onClick={explore}
        >
          {exploring || spots ? (
            <X size={20} className={exploring ? 'animate-pulse' : ''} />
          ) : (
            <Telescope size={20} />
          )}
        </button>
        {anchor && (
          <button
            type="button"
            aria-label={`Go to ${anchor.label}`}
            title={anchor.label}
            className={`icon-btn absolute bottom-36 right-4 z-10 ${showFilters ? 'hidden' : ''}`}
            onClick={() => {
              haptic('tap')
              setLocateTarget({ lat: anchor.lat, lng: anchor.lng })
            }}
          >
            <MapPin size={20} />
          </button>
        )}
        <button
          type="button"
          aria-label="Locate me"
          className="icon-btn absolute bottom-4 right-4 z-10"
          onClick={async () => {
            haptic('tap')
            const fix = await locate({ maxAge: 2 * 60 * 1000, precise: true })
            if (fix) setLocateTarget(fix)
            else
              toast.error('Location is off for Crumbs.', { action: fixLocationAction })
          }}
        >
          <LocateFixed />
        </button>
      </div>
    </div>
  )
}
