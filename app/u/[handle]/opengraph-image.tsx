import { ImageResponse } from 'next/og'
import { loadProfile } from '@/lib/public-data'
import { shareCard } from '@/lib/og-card'
import { ogPhoto } from '@/lib/og-photo'

// Round 115: the picture a link to a public profile shows in a chat or feed: their photo (or
// initial), name, @handle, a few numbers and their top place. Private profiles get the plain card.
export const revalidate = 600
export const alt = 'A food map on Crumbs'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image({ params }: { params: Promise<{ handle: string }> }) {
  const profile = await loadProfile((await params).handle).catch(() => null)
  if (!profile)
    return new ImageResponse(
      shareCard({ name: 'Crumbs', meta: 'Your shared food map', score: null, avatar: { letter: 'C' } }),
      size,
    )
  const stats = profile.stats ?? {}
  const numbers = [
    stats.places ? `${stats.places} places` : null,
    stats.cuisines ? `${stats.cuisines} cuisines` : null,
    stats.cities ? `${stats.cities} cities` : null,
  ].filter(Boolean)
  const top = profile.show?.favourites ? profile.places[0]?.name : null
  return new ImageResponse(
    shareCard({
      name: profile.name.slice(0, 40),
      meta: `@${profile.handle}`,
      score: numbers.length ? numbers.join(' · ') : null,
      known: top ? `Favourite: ${top}` : null,
      avatar: { photo: await ogPhoto(profile.avatar_url), letter: (profile.name[0] ?? '?').toUpperCase() },
    }),
    size,
  )
}
