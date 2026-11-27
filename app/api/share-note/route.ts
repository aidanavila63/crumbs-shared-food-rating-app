// #332 (Round 129): makes a "place with a note" link (see lib/share-note.ts). Signed-in members only.
import { createClient } from '@/lib/supabase/server'
import { gate } from '@/lib/server-gate'
import { tooManyRequests } from '@/lib/rate-limit'
import { keepErrors } from '@/lib/server-errors'
import { cleanShare, shareSecret, signShare } from '@/lib/share-note'
import { siteUrl } from '@/lib/site'

async function handlePOST(request: Request) {
  const supabase = await createClient()
  const pass = await gate(supabase)
  if ('response' in pass) return pass.response
  if (tooManyRequests(`share-note:${pass.userId}`, 20)) return Response.json({ error: 'Slow down' }, { status: 429 })
  const secret = shareSecret()
  if (!secret) return Response.json({ error: 'not-configured' }, { status: 503 })
  const body = await request.json().catch(() => ({}))
  const { data: me } = await supabase.from('profiles').select('display_name').eq('id', pass.userId).maybeSingle()
  const share = cleanShare({ ...body, b: (me?.display_name || 'A friend').split(' ')[0] })
  if (!share) return Response.json({ error: 'Add a note first' }, { status: 400 })
  const { d, s } = signShare(share, secret)
  return Response.json({ url: `${siteUrl()}/n?d=${d}&s=${s}` })
}

export const POST = keepErrors('POST /api/share-note', handlePOST)
