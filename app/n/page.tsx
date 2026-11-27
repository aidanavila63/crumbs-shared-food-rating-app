import type { Metadata } from 'next'
import Link from 'next/link'
import { mapsLink, readShare, shareSecret } from '@/lib/share-note'
import { OnboardPage } from '@/components/onboarding'

// #332 (Round 129): a place a Crumbs member shared with their own note. The note shows on the
// link preview (iMessage, WhatsApp…) and on this page. Only links made by Crumbs (signed) show a note.
type Props = { searchParams: Promise<{ d?: string; s?: string }> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { d, s } = await searchParams
  const share = readShare(d, s, shareSecret())
  if (!share) return { title: 'Crumbs', robots: { index: false } }
  const description = `“${share.t}” ${share.b}`
  return {
    title: `${share.n} · from ${share.b}`,
    description,
    robots: { index: false },
    openGraph: {
      title: share.n,
      description,
      images: [{ url: `/n/og?d=${d}&s=${s}`, width: 1200, height: 630 }],
    },
    twitter: { card: 'summary_large_image' },
  }
}

export default async function NotePage({ searchParams }: Props) {
  const { d, s } = await searchParams
  const share = readShare(d, s, shareSecret())
  return (
    <OnboardPage>
      {share ? (
        <section className="flex flex-col gap-4">
          <span className="onboard-tag">From {share.b}</span>
          <h1 className="onboard-hero-title">{share.n}</h1>
          {(share.c || share.a) && <p className="onboard-lead">{[share.c, share.a].filter(Boolean).join(' · ')}</p>}
          <blockquote className="surface font-serif text-2xl leading-snug">“{share.t}”</blockquote>
          <a className="primary text-center" href={mapsLink(share)} target="_blank" rel="noopener noreferrer">
            Directions
          </a>
          <Link className="secondary text-center" href="/welcome">
            What’s Crumbs?
          </Link>
        </section>
      ) : (
        <section className="flex flex-col gap-4">
          <h1 className="onboard-hero-title">This link doesn’t work</h1>
          <Link className="primary text-center" href="/welcome">
            What’s Crumbs?
          </Link>
        </section>
      )}
    </OnboardPage>
  )
}
