import { createClient } from '@/lib/supabase/server'
import { gate } from '@/lib/server-gate'
import { keepErrors } from '@/lib/server-errors'
import { hoodsFromGeoJson, type Hood } from '@/lib/neighbourhoods'

// #381 (Round 148): Toronto's 158 neighbourhood boundaries from the City's map service (Open
// Government Licence – Toronto), made small (fewer points, 4 decimals) and kept for a month. The
// phone works out which neighbourhood each place is in; nothing about you is sent here.
const SOURCE =
  'https://gis.toronto.ca/arcgis/rest/services/cot_geospatial26/FeatureServer/71/query?where=1%3D1&outFields=AREA_NAME,AREA_SHORT_CODE&outSR=4326&f=geojson&geometryPrecision=5'
let kept: { hoods: Hood[]; at: number } | null = null

async function handleGET() {
  const supabase = await createClient()
  const pass = await gate(supabase)
  if ('response' in pass) return pass.response
  if (!kept || Date.now() - kept.at > 30 * 864e5) {
    try {
      const response = await fetch(SOURCE, { signal: AbortSignal.timeout(15000), next: { revalidate: 30 * 86400 } })
      if (!response.ok) return Response.json({ hoods: [] })
      const hoods = hoodsFromGeoJson(await response.json())
      if (hoods.length < 100) return Response.json({ hoods: [] })
      kept = { hoods, at: Date.now() }
    } catch {
      return Response.json({ hoods: [] })
    }
  }
  return Response.json({ hoods: kept.hoods }, { headers: { 'cache-control': 'private, max-age=604800' } })
}

export const GET = keepErrors('GET /api/neighbourhoods', handleGET)
