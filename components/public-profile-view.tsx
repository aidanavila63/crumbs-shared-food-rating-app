'use client'
// /u/<handle>: what someone chose to show — name, photo, bio, favourite places and dishes, badges,
// passport, food map. No email, no groups, no ratings of anyone else. Round 113: the app's look.
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useMemo } from 'react'
import { OnGroup, OnboardPage } from './onboarding'
import { OutOf, Photo, placeEmoji } from './photo-first'
import { foodEmoji } from '@/lib/food-emoji'
import { cityLabel, restaurantPath, type PublicProfile } from '@/lib/public-page'
import type { Place } from '@/hooks/use-crumbs-data'
import { LegalLinks } from '@/components/legal-page'

const OsmMap = dynamic(() => import('./osm-map').then((m) => m.OsmMap), { ssr: false })

export function PublicProfileView({ profile }: { profile: PublicProfile | null }) {
  const mapPlaces = useMemo(
    () =>
      (profile?.places ?? [])
        .filter((p) => p.lat !== null && p.lng !== null)
        .map(
          (p) =>
            ({
              id: restaurantPath(p.city, p.slug),
              group_id: '',
              name: p.name,
              latitude: p.lat,
              longitude: p.lng,
              status: 'Been',
              tags: [],
              dishes: [],
              place_ratings: [],
              pinned: false,
            }) as unknown as Place,
        ),
    [profile],
  )
  const open = <Link href="/" className="onboard-pill">Open Crumbs</Link>
  if (!profile)
    return (
      <OnboardPage right={open}>
        <div className="flex flex-col items-center gap-3 pt-12 text-center">
          <span className="text-5xl" aria-hidden="true">
            🔒
          </span>
          <h1 className="onboard-title">This profile is private</h1>
          <p className="onboard-lead">Either it doesn’t exist or the person keeps it to themselves.</p>
          <Link className="primary mt-2 w-full" href="/">
            Open Crumbs
          </Link>
        </div>
      </OnboardPage>
    )
  const show = profile.show ?? {}
  const stats = profile.stats ?? {}
  const statItems = [
    ['places', 'Places'],
    ['cuisines', 'Cuisines'],
    ['cities', 'Cities'],
    ['visits', 'Visits'],
  ] as const
  const center = mapPlaces.length
    ? { lat: mapPlaces[0].latitude!, lng: mapPlaces[0].longitude! }
    : { lat: 43.65, lng: -79.38 }
  return (
    <OnboardPage right={open}>
      <header className={`flex flex-col items-center gap-2 text-center ${profile.places[0] ? 'pp-head-banner' : ''}`}>
        {/* #336 (Round 129): their top place behind the picture */}
        {profile.places[0] && (
          <div className="hub-banner" aria-hidden="true">
            <Photo path={null} seed={profile.places[0].name} emoji={placeEmoji(profile.places[0])} alt="" className="hub-banner-img" />
          </div>
        )}
        <div className="pp-avatar">
          {profile.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img loading="lazy" decoding="async" src={profile.avatar_url} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
          ) : (
            (profile.name?.[0] ?? '?').toUpperCase()
          )}
        </div>
        <h1 className="onboard-title mt-2">{profile.name}</h1>
        <p className="m-0 text-sm text-muted-foreground">@{profile.handle}</p>
        {profile.bio && <p className="onboard-lead max-w-xs">{profile.bio}</p>}
      </header>

      {statItems.some(([k]) => stats[k]) && (
        <div className="pp-stats">
          {statItems.map(([k, label]) => (
            <div key={k} className="pp-stat">
              <b>{stats[k] ?? 0}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>
      )}

      {show.favourites && profile.places.length > 0 && (
        <OnGroup label="Favourite places">
          <div className="-my-2.5">
            {profile.places.map((p) => (
              <Link key={`${p.city}/${p.slug}`} className="pp-row" href={restaurantPath(p.city, p.slug)}>
                <Photo path={null} seed={p.name} emoji={placeEmoji(p)} alt="" className="pp-thumb" />
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-lg leading-tight">{p.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {[p.cuisine, cityLabel(p.city)].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {p.score !== null && <OutOf value={Number(p.score).toFixed(1)} />}
              </Link>
            ))}
          </div>
        </OnGroup>
      )}

      {show.dishes && profile.dishes.length > 0 && (
        <OnGroup label="Top dishes">
          <div className="-my-2.5">
            {profile.dishes.map((d, i) => (
              <Link key={i} className="pp-row" href={restaurantPath(d.city, d.slug)}>
                <Photo path={null} seed={d.dish} emoji={foodEmoji(d.dish)} alt="" className="pp-thumb" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{d.dish}</span>
                  <span className="block text-sm text-muted-foreground">{d.restaurant}</span>
                </span>
              </Link>
            ))}
          </div>
        </OnGroup>
      )}

      {profile.badges.length > 0 && (
        <OnGroup label="Badges">
          <div className="pp-chips">
            {profile.badges.map((b) => (
              <span key={b.key} className="pp-chip">
                {b.emoji} {b.label}
              </span>
            ))}
          </div>
        </OnGroup>
      )}

      {show.passport && profile.passport.length > 0 && (
        <OnGroup label="Passport">
          <div className="pp-chips">
            {profile.passport.map((s) => (
              <span key={s.city} className="pp-chip">
                🛂 {s.city} · {s.count}
              </span>
            ))}
          </div>
        </OnGroup>
      )}

      {show.map && mapPlaces.length > 0 && (
        <OnGroup label="Food map">
          <div className="h-64 overflow-hidden rounded-2xl">
            <OsmMap
              places={mapPlaces}
              center={center}
              locateTarget={null}
              onPick={(id) => (window.location.href = id)}
              onBackgroundClick={() => {}}
            />
          </div>
        </OnGroup>
      )}

      <footer className="flex flex-col gap-4">
        <div className="onboard-group text-center">
          <p className="m-0 font-serif text-xl">Keep your own food map on Crumbs.</p>
          <Link className="primary w-full" href="/">
            Open Crumbs
          </Link>
        </div>
        <LegalLinks />
      </footer>
    </OnboardPage>
  )
}
