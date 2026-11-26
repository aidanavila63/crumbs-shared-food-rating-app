// U20 (Round 110): the latest Toronto Public Health food-safety inspection for a place, from the
// City of Toronto's open data (Open Government Licence – Toronto: commercial use is fine with the
// attribution line; it must not suggest the City endorses Crumbs). Pure helpers, so they can be
// tested without the network; the fetching lives in app/api/inspection/route.ts.

export type InspectionStatus = 'Pass' | 'Conditional Pass' | 'Closed'
export type Inspection = {
  status: InspectionStatus
  /** yyyy-mm-dd */
  date: string
  /** how many infractions were written up that day (0 when none) */
  infractions: number
}

/** The attribution line the licence asks for. */
export const INSPECTION_CREDIT =
  'Contains information licensed under the Open Government Licence – Toronto.'
export const INSPECTION_LINK = 'https://www.toronto.ca/DineSafe'

/** Roughly the City of Toronto (inspections only exist there). */
export function inToronto(lat: number | null | undefined, lng: number | null | undefined) {
  if (lat == null || lng == null) return false
  return lat > 43.57 && lat < 43.86 && lng > -79.64 && lng < -79.11
}

/** Read a field whatever the dataset calls it this year ("Establishment Name", "establishment_name"…). */
export function field(row: Record<string, unknown>, ...patterns: RegExp[]) {
  for (const pattern of patterns) {
    for (const key of Object.keys(row)) {
      if (pattern.test(key.toLowerCase().replace(/[^a-z]/g, ''))) {
        const value = row[key]
        if (value !== null && value !== undefined && String(value).trim() !== '') return String(value).trim()
      }
    }
  }
  return ''
}

const NAME = [/^establishmentname$/, /^name$/, /establishmentname/]
const ADDRESS = [/^establishmentaddress$/, /^address$/, /address/]
const STATUS = [/^establishmentstatus$/, /^status$/, /^outcome$/, /status/]
const DATE = [/^inspectiondate$/, /^date$/, /inspectiondate/]
const SEVERITY = [/^severity$/, /^infractiondetails$/, /infraction/]
const ID = [/^establishmentid$/, /establishmentid/]

/** Lower-case words only, without "the", "restaurant", "inc" and other filler. */
export function normName(name: string) {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !['the', 'restaurant', 'inc', 'ltd', 'cafe', 'bar', 'and', 'co'].includes(w))
    .join(' ')
}

/** "1000 Queen St W, Toronto, ON" → { number: "1000", street: "queen" } */
export function streetKey(address: string) {
  const first = address.toLowerCase().split(',')[0].replace(/[^a-z0-9 -]+/g, ' ').trim()
  const match = first.match(/^(?:unit\s+\S+\s+)?(\d+)[a-z]?(?:-\d+)?\s+(.+)$/)
  if (!match) return null
  const street = match[2]
    .split(/\s+/)
    .find((w) => !/^(n|s|e|w|north|south|east|west|st|street|ave|avenue|rd|road|blvd|dr|drive)$/.test(w))
  return street ? { number: match[1], street } : null
}

function statusOf(value: string): InspectionStatus | null {
  const v = value.toLowerCase()
  if (v.includes('closed')) return 'Closed'
  if (v.includes('conditional')) return 'Conditional Pass'
  if (v.includes('pass')) return 'Pass'
  return null
}

/** Does this row look like the same place (name and street number + street)? */
export function sameEstablishment(row: Record<string, unknown>, name: string, address: string) {
  const want = normName(name)
  const got = normName(field(row, ...NAME))
  if (!want || !got) return false
  const nameOk = got === want || got.includes(want) || want.includes(got)
  if (!nameOk) return false
  const a = streetKey(address)
  const b = streetKey(field(row, ...ADDRESS))
  // No usable address on either side: a name match alone isn't enough.
  if (!a || !b) return false
  return a.number === b.number && a.street === b.street
}

/** The latest inspection among rows (one row per infraction, or per inspection when there were none). */
export function latestInspection(
  rows: Record<string, unknown>[],
  name: string,
  address: string,
): Inspection | null {
  const mine = rows.filter((row) => sameEstablishment(row, name, address))
  if (!mine.length) return null
  // Several establishments can share a name and street (food court stalls): keep the commonest id.
  const ids = new Map<string, number>()
  for (const row of mine) {
    const id = field(row, ...ID)
    ids.set(id, (ids.get(id) ?? 0) + 1)
  }
  const topId = [...ids.entries()].sort((x, y) => y[1] - x[1])[0][0]
  const same = mine.filter((row) => field(row, ...ID) === topId)
  const dated = same
    .map((row) => ({ row, date: field(row, ...DATE).slice(0, 10) }))
    .filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item.date))
  if (!dated.length) return null
  const date = dated.map((item) => item.date).sort().at(-1)!
  const day = dated.filter((item) => item.date === date).map((item) => item.row)
  const status = day.map((row) => statusOf(field(row, ...STATUS))).find(Boolean)
  if (!status) return null
  const infractions = day.filter((row) => {
    const severity = field(row, ...SEVERITY).toLowerCase()
    return !!severity && !/^(n\/a|na|none|-)$/.test(severity)
  }).length
  return { status, date, infractions }
}

/** "Passed · Oct 12, 2026" */
export function inspectionLine(inspection: Inspection) {
  const when = new Date(`${inspection.date}T12:00:00`).toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  const word =
    inspection.status === 'Pass'
      ? 'Passed'
      : inspection.status === 'Conditional Pass'
        ? 'Conditional pass'
        : 'Closed by inspectors'
  return `${word} · ${when}`
}
