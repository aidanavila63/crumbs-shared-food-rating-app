// #367 (Round 141): new places near you. The City's food-safety inspections (DineSafe) inspect a
// place soon after it opens, so a food place whose first inspection in the data is recent has
// probably just opened. Open Government Licence – Toronto (same credit as the inspection line).
import { field, normName } from './inspection.ts'
import { distanceKm } from './stats.ts'

export type NewPlace = { id: string; name: string; address: string; type: string; lat: number; lng: number; firstSeen: string; km: number }

const FOOD = /restaurant|take ?out|bakery|bake shop|food court|cafe|caf[eé]/i
const LAT = [/^latitude$/, /latitude/]
const LNG = [/^longitude$/, /longitude/]
const TYPE = [/^establishmenttype$/, /type/]
const ID = [/^establishmentid$/, /establishmentid/]
const NAME = [/^establishmentname$/, /establishmentname/]
const ADDRESS = [/^establishmentaddress$/, /address/]
const DATE = [/^inspectiondate$/, /inspectiondate/]

/** Food places from recent inspections that sit within `km` of any of `points`, nearest first. */
export function nearbyFood(rows: Record<string, unknown>[], points: { lat: number; lng: number }[], km: number) {
  const found = new Map<string, Omit<NewPlace, 'firstSeen'>>()
  for (const row of rows) {
    const id = field(row, ...ID)
    const type = field(row, ...TYPE)
    const lat = Number(field(row, ...LAT))
    const lng = Number(field(row, ...LNG))
    if (!id || found.has(id) || !FOOD.test(type) || !lat || !lng) continue
    const near = Math.min(...points.map((p) => distanceKm(p, { lat, lng })))
    if (near > km) continue
    found.set(id, { id, name: field(row, ...NAME), address: field(row, ...ADDRESS), type, lat, lng, km: Math.round(near * 10) / 10 })
  }
  return [...found.values()].sort((a, b) => a.km - b.km)
}

/** Of those, the ones whose first inspection on record is within `days` of today. */
export function newOnes(
  candidates: Omit<NewPlace, 'firstSeen'>[],
  history: Record<string, unknown>[],
  today: string,
  days = 75,
) {
  const first = new Map<string, string>()
  for (const row of history) {
    const id = field(row, ...ID)
    const date = field(row, ...DATE).slice(0, 10)
    if (!id || !date) continue
    if (!first.has(id) || date < first.get(id)!) first.set(id, date)
  }
  const since = new Date(`${today}T12:00:00Z`)
  since.setUTCDate(since.getUTCDate() - days)
  const cutoff = since.toISOString().slice(0, 10)
  return candidates
    .filter((c) => (first.get(c.id) ?? '') >= cutoff)
    .map((c) => ({ ...c, firstSeen: first.get(c.id)! }))
}

/** Leave out what the group already saved (same name, any case or filler words). */
export function notSaved(list: NewPlace[], saved: { name: string }[]) {
  const names = new Set(saved.map((p) => normName(p.name)))
  return list.filter((p) => !names.has(normName(p.name)))
}

/** "Bar Raval" from "BAR RAVAL": the City writes names in capitals. */
export const niceName = (name: string) =>
  name === name.toUpperCase() ? name.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()) : name
