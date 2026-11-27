// #332 (Round 129): the link preview picture for a place shared with a note.
import { ImageResponse } from 'next/og'
import { ogWarm, shareCard } from '@/lib/og-card'
import { readShare, shareSecret } from '@/lib/share-note'

export const runtime = 'nodejs'

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const share = readShare(params.get('d'), params.get('s'), shareSecret())
  if (!share) return new Response('Not found', { status: 404 })
  return new ImageResponse(
    shareCard({
      name: share.n,
      meta: [share.c, share.a].filter(Boolean).join(' · ') || 'Shared from Crumbs',
      score: `“${share.t}”`,
      known: `${share.b} on Crumbs`,
      tiles: [{ name: share.n, bg: ogWarm(share.n), letter: share.n.slice(0, 1).toUpperCase() }],
    }),
    { width: 1200, height: 630, headers: { 'cache-control': 'public, max-age=86400, immutable' } },
  )
}
