import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { loadRestaurant } from '@/lib/public-data'
import { isRedirect, restaurantPath } from '@/lib/public-page'
import { TvMenu } from '@/components/tv-menu'

// #392 (Round 157): a restaurant's TV menu, full screen for a TV in the restaurant (?menu=<its id>).
// Same data and caching as the table menu; the page reloads itself every 10 minutes.
export const revalidate = 3600

export function generateStaticParams() {
  return []
}

type Params = { params: Promise<{ city: string; slug: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { city, slug } = await params
  const data = await loadRestaurant(city, slug).catch(() => null)
  const name = data && !isRedirect(data) ? data.name : 'Menu'
  return { title: `${name} · Crumbs`, robots: { index: false, follow: false } }
}

export default async function TvMenuRoute({ params }: Params) {
  const { city, slug } = await params
  const data = await loadRestaurant(city, slug)
  if (!data) notFound()
  if (isRedirect(data)) redirect(`${restaurantPath(data.redirect.city, data.redirect.slug)}/tv`)
  return <TvMenu data={data} />
}
