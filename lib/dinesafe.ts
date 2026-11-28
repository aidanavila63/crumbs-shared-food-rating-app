// #367 (Round 141): reading the City of Toronto's DineSafe data (CKAN). Shared by the server
// routes; anything unexpected gives null so callers can show nothing.
export const CKAN = 'https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action'

let resource: { id: string; fields: string[]; at: number } | null = null

/** The live DineSafe table and its column names (checked once a day). */
export async function dinesafeTable() {
  if (resource && Date.now() - resource.at < 864e5) return resource
  const pkg = await fetch(`${CKAN}/package_show?id=dinesafe`, { signal: AbortSignal.timeout(6000) })
  if (!pkg.ok) return null
  const live = ((await pkg.json())?.result?.resources ?? []).find((r: any) => r?.datastore_active)
  if (!live?.id) return null
  const probe = await fetch(`${CKAN}/datastore_search?resource_id=${live.id}&limit=0`, { signal: AbortSignal.timeout(6000) })
  if (!probe.ok) return null
  const fields: string[] = ((await probe.json())?.result?.fields ?? []).map((f: any) => String(f.id))
  resource = { id: String(live.id), fields, at: Date.now() }
  return resource
}

/** The table's own name for a column ("Inspection Date" or "inspection_date"). */
export const column = (fields: string[], pattern: RegExp) =>
  fields.find((f) => pattern.test(f.toLowerCase().replace(/[^a-z]/g, ''))) ?? null

/** One datastore_search call (POST, so long filter lists fit). */
export async function search(body: Record<string, unknown>) {
  const response = await fetch(`${CKAN}/datastore_search`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) return null
  return ((await response.json())?.result?.records ?? null) as Record<string, unknown>[] | null
}
