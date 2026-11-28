import { createClient } from '@/lib/supabase/server'
import { tooManyRequests } from '@/lib/rate-limit'
import { gate } from '@/lib/server-gate'
import { keepErrors } from '@/lib/server-errors'
import { inToronto } from '@/lib/inspection'
import { column, dinesafeTable, search } from '@/lib/dinesafe'
import { nearbyFood, newOnes } from '@/lib/new-nearby'

// #367 (Round 141): food places near your group's spots whose first City inspection is recent,
// which usually means they just opened. The recent inspections are kept for 12 hours and shared
// by everyone; then one small lookup per request for those places' older inspections.
let recent: { rows: Record<string, unknown>[]; at: number } | null = null

async function recentRows() {
  if (recent && Date.now() - recent.at < 12 * 36e5) return recent.rows
  const table = await dinesafeTable()
  if (!table) return null
  const date = column(table.fields, /inspectiondate/)
  const wanted = [/establishmentid/, /establishmentname/, /establishmenttype/, /establishmentaddress/, /latitude/, /longitude/, /inspectiondate/]
    .map((p) => column(table.fields, p))
    .filter((f): f is string => !!f)
  if (!date || wanted.length < 7) return null
  const rows = await search({ resource_id: table.id, sort: `${date} desc`, limit: 8000, fields: wanted })
  if (!rows) return null
  recent = { rows, at: Date.now() }
  return rows
}

async function handlePOST(request: Request) {
  const supabase = await createClient()
  const pass = await gate(supabase)
  if ('response' in pass) return pass.response
  if (tooManyRequests(`new-nearby:${pass.userId}`, 10))
    return Response.json({ error: 'Too many requests, wait a moment' }, { status: 429 })
  const body = await request.json().catch(() => ({}))
  const points = (Array.isArray(body.points) ? body.points : [])
    .slice(0, 5)
    .map((p: any) => ({ lat: Number(p?.lat), lng: Number(p?.lng) }))
    .filter((p: { lat: number; lng: number }) => inToronto(p.lat, p.lng))
  const km = Math.min(5, Math.max(0.5, Number(body.km) || 2))
  if (!points.length) return Response.json({ places: [], reason: 'outside' })
  try {
    const rows = await recentRows()
    const table = await dinesafeTable()
    if (!rows || !table) return Response.json({ places: [] })
    const candidates = nearbyFood(rows, points, km).slice(0, 80)
    if (!candidates.length) return Response.json({ places: [] })
    const idField = column(table.fields, /establishmentid/)!
    const dateField = column(table.fields, /inspectiondate/)!
    const history = await search({
      resource_id: table.id,
      filters: { [idField]: candidates.map((c) => c.id) },
      fields: [idField, dateField],
      limit: 5000,
    })
    if (!history) return Response.json({ places: [] })
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto' })
    return Response.json(
      { places: newOnes(candidates, history, today).slice(0, 12) },
      { headers: { 'cache-control': 'private, max-age=43200' } },
    )
  } catch {
    return Response.json({ places: [] })
  }
}

export const POST = keepErrors('POST /api/new-nearby', handlePOST)
