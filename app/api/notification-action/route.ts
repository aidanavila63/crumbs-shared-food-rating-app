// #325 / #346 (Round 127): a button pressed on a notification. Runs as the signed-in person (the
// service worker's request carries their sign-in), so the database's own rules still decide:
// only the gatekeeper can let someone in, and you can only answer for yourself.
import { createClient } from '@/lib/supabase/server'
import { gate } from '@/lib/server-gate'
import { tooManyRequests } from '@/lib/rate-limit'
import { keepErrors } from '@/lib/server-errors'
import { readAction } from '@/lib/notification-actions'

async function handlePOST(request: Request) {
  const supabase = await createClient()
  const pass = await gate(supabase)
  if ('response' in pass) return pass.response
  if (tooManyRequests(`note-action:${pass.userId}`, 30)) return Response.json({ error: 'Slow down' }, { status: 429 })
  const act = readAction(await request.json().catch(() => null))
  if (!act) return Response.json({ done: false })
  if (act.kind === 'access') {
    const { data, error } = await supabase.rpc('answer_access', { person: act.id, accept: true })
    if (error) return Response.json({ error: error.message }, { status: 400 })
    // the service worker sends this on to /api/notify, like the Let in button in the app does
    return Response.json({
      done: true,
      notify: { type: 'access_answered', userId: act.id, status: data?.status, group: data?.group, groupId: data?.group_id },
    })
  }
  const { error } = await supabase
    .from('plan_rsvps')
    .upsert({ plan_id: act.id, user_id: pass.userId, answer: act.answer, updated_at: new Date().toISOString() })
  if (error) return Response.json({ error: error.message }, { status: 400 })
  return Response.json({ done: true })
}

export const POST = keepErrors('POST /api/notification-action', handlePOST)
