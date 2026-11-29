import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { loadRestaurant } from '@/lib/public-data'
import { isRedirect, restaurantPath } from '@/lib/public-page'
import { ThanksPage } from '@/components/thanks-page'

// #399 (Round 158): where the QR on a restaurant's bill-folder card goes. Log the visit on Crumbs,
// or tell the restaurant privately how it went. Same data and caching as the table menu.
export const revalidate = 3600

export function generateStaticParams() {
  return []
}

type Params = { params: Promise<{ city: string; slug: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { city, slug } = await params
  const data = await loadRestaurant(city, slug).catch(() => null)
  const name = data && !isRedirect(data) ? data.name : 'Crumbs'
  return { title: `Thanks for coming · ${name}`, robots: { index: false, follow: false } }
}

export default async function ThanksRoute({ params }: Params) {
  const { city, slug } = await params
  const data = await loadRestaurant(city, slug)
  if (!data) notFound()
  if (isRedirect(data)) redirect(`${restaurantPath(data.redirect.city, data.redirect.slug)}/thanks`)
  return <ThanksPage data={data} />
}
