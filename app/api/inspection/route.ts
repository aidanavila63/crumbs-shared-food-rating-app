import { createClient } from '@/lib/supabase/server'
import { tooManyRequests } from '@/lib/rate-limit'
import { gate } from '@/lib/server-gate'
import { keepErrors } from '@/lib/server-errors'
import { latestInspection } from '@/lib/inspection'

// U20 (Round 110): the latest food-safety inspection for one Toronto place, from the City of
// Toronto's open data portal (CKAN). Open Government Licence – Toronto; the app shows the
// attribution line and links to the City's own page. Anything unexpected → { inspection: null }.
const CKAN = 'https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action'
const PACKAGE = 'dinesafe'
let resourceId: { id: string; at: number } | null = null

async function findResource() {
  if (resourceId && Date.now() - resourceId.at < 24 * 60 * 60 * 1000) return resourceId.id
  const response = await fetch(`${CKAN}/package_show?id=${PACKAGE}`, {
    signal: AbortSignal.timeout(6000),
    next: { revalidate: 86400 },
  })
  if (!response.ok) return null
  const body = await response.json()
  const resources: any[] = body?.result?.resources ?? []
  const live = resources.find((r) => r?.datastore_active) ?? null
  if (!live?.id) return null
  resourceId = { id: String(live.id), at: Date.now() }
  return resourceId.id
}

async function handleGET(request: Request) {
  const supabase = await createClient()
  const pass = await gate(supabase)
  if ('response' in pass) return pass.response
  if (tooManyRequests(`inspection:${pass.userId}`, 40))
    return Response.json({ error: 'Too many requests, wait a moment' }, { status: 429 })

  const params = new URL(request.url).searchParams
  const name = (params.get('name') ?? '').slice(0, 120).trim()
  const address = (params.get('address') ?? '').slice(0, 200).trim()
  if (name.length < 2 || address.length < 4) return Response.json({ inspection: null })
  try {
    const id = await findResource()
    if (!id) return Response.json({ inspection: null })
    const url = new URL(`${CKAN}/datastore_search`)
    url.searchParams.set('resource_id', id)
    url.searchParams.set('q', name)
    url.searchParams.set('limit', '300')
    const response = await fetch(url, { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } })
    if (!response.ok) return Response.json({ inspection: null })
    const body = await response.json()
    const rows: Record<string, unknown>[] = body?.result?.records ?? []
    return Response.json(
      { inspection: latestInspection(rows, name, address) },
      { headers: { 'cache-control': 'private, max-age=86400' } },
    )
  } catch {
    return Response.json({ inspection: null })
  }
}

export const GET = keepErrors('GET /api/inspection', handleGET)
