// #353 (Round 137): the calendar subscription. Calendar apps fetch this without signing in, so the
// random token in the address is the key; resetting it in Settings stops the old link.
import { createClient } from '@supabase/supabase-js'
import { tooManyRequests } from '@/lib/rate-limit'
import { feedIcs, feedToken } from '@/lib/calendar-feed'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const token = feedToken((await params).file)
  if (!token) return new Response('Not found', { status: 404 })
  if (tooManyRequests(`calendar:${token}`, 30, 60 * 60 * 1000)) return new Response('Slow down', { status: 429 })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return new Response('Not set up', { status: 503 })
  const supabase = createClient(url, key, { auth: { persistSession: false } })
  const { data, error } = await supabase.rpc('calendar_feed', { token })
  if (error) return new Response('Try again later', { status: 503 })
  return new Response(feedIcs(data ?? []), {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'inline; filename="crumbs-plans.ics"',
      'cache-control': 'private, max-age=900',
    },
  })
}
