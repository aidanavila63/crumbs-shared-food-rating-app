// #365 / #368 (Round 140): one spot on Decide that takes turns. Tonight's pick, a quick poll for
// the group (now and then), a patio when it's warm and clear, and a favourite you haven't been
// back to. The order changes each day; a poll that's open always goes first.
import type { Place } from '../hooks/use-crumbs-data'
import type { Weather } from './weather.ts'
import { hasPatio } from './weather.ts'
import { average5 } from './ratings.ts'

export type SpotKind = 'tonight' | 'poll' | 'patio' | 'again' | 'birthday' | 'late'

/** Day number in Toronto, so the turn changes at midnight there. */
export const spotDay = (now = new Date()) =>
  Math.floor(new Date(now.toLocaleString('en-US', { timeZone: 'America/Toronto' })).getTime() / 864e5)

/** Today's order: a birthday first, then an open poll; the rest turned by the day. Night out
 *  leads after 9 pm. */
export function spotOrder(available: SpotKind[], day: number, openPoll: boolean) {
  if (!available.length) return []
  const first: SpotKind[] = []
  if (available.includes('birthday')) first.push('birthday')
  if (openPoll && available.includes('poll')) first.push('poll')
  if (available.includes('late')) first.push('late')
  const rest = available.filter((k) => !first.includes(k))
  if (!rest.length) return first
  const start = day % rest.length
  return [...first, ...rest.slice(start), ...rest.slice(0, start)]
}

/** #380 (Round 144): Night out runs 9 pm to 2 am (the same window as the Night out filter). */
export const nightOut = (now = new Date()) => now.getHours() >= 21 || now.getHours() < 2

/** Up to 3 places for tonight: open now (or tagged late night), from your list or rated 4+. */
export function lateNightPicks(places: Place[], isOpen: (p: Place) => boolean | null) {
  const good = (p: Place) => p.status === 'Want to try' || average5(p.place_ratings) >= 4
  const late = (p: Place) => (p.tags ?? []).some((t) => /late night/i.test(t))
  return places
    .filter((p) => good(p) && (isOpen(p) === true || (isOpen(p) === null && late(p))))
    .sort((a, b) => Number(b.status === 'Want to try') - Number(a.status === 'Want to try') || average5(b.place_ratings) - average5(a.place_ratings))
    .slice(0, 3)
}

/** #374 (Round 144): someone's 3 favourite places in this group, by their own score. */
export function favouritesOf(places: Place[], userId: string) {
  return places
    .map((p) => ({ place: p, mine: p.place_ratings.find((r) => r.user_id === userId) }))
    .filter((x): x is { place: Place; mine: NonNullable<typeof x.mine> } => !!x.mine)
    .sort((a, b) => (b.mine.points ?? b.mine.score * 20) - (a.mine.points ?? a.mine.score * 20))
    .slice(0, 3)
    .map((x) => x.place)
}

/** Suggesting a new poll is for now and then: one day in three. */
export const pollDay = (day: number) => day % 3 === 0

/** A two-way poll from what's on your list: "Thai or sushi tonight?" */
export function pollIdea(places: Place[], day: number, skip = 0) {
  const wants = places.filter((p) => p.status === 'Want to try')
  const cuisines = [...new Set((wants.length >= 2 ? wants : places).map((p) => p.cuisine?.trim()).filter((c): c is string => !!c))].sort()
  if (cuisines.length >= 2) {
    const a = (day + skip) % cuisines.length
    const b = (a + 1 + ((day + skip * 3) % (cuisines.length - 1))) % cuisines.length
    return { question: `${cuisines[a]} or ${cuisines[b]} tonight?`, options: [cuisines[a], cuisines[b]] }
  }
  if (wants.length >= 2) {
    const a = (day + skip) % wants.length
    const b = (a + 1) % wants.length
    return { question: `${wants[a].name} or ${wants[b].name}?`, options: [wants[a].name, wants[b].name] }
  }
  return { question: 'In or out tonight?', options: ['Out', 'In'] }
}

/** Warm, clear and in patio hours (May to September, 11 am to 8 pm). */
export function patioWeather(weather: Weather | null, now = new Date()) {
  if (!weather) return false
  const month = now.getMonth()
  const hour = now.getHours()
  return weather.temp >= 18 && weather.code <= 3 && month >= 4 && month <= 8 && hour >= 11 && hour <= 20
}

const PATIO_NAME = /\b(patio|rooftop|terrace|beer garden)\b/i

/** A place with a patio: something on your list first, then a place you liked. */
export function patioPick(places: Place[], day: number) {
  const patios = places.filter((p) => hasPatio(p) || PATIO_NAME.test(p.name))
  const wants = patios.filter((p) => p.status === 'Want to try')
  const liked = patios.filter((p) => p.status === 'Been' && average5(p.place_ratings) >= 3.5)
  const pool = wants.length ? wants : liked
  return pool.length ? pool[day % pool.length] : null
}

/** A place you loved (4.3+) and haven't been back to in 3 months. */
export function againPick(places: Place[], day: number, today = new Date()) {
  const cutoff = new Date(today.getTime() - 90 * 864e5).toISOString().slice(0, 10)
  const last = (p: Place) =>
    [...(p.place_visits ?? []).map((v) => v.visited_on), p.visited_on ?? ''].filter(Boolean).sort().at(-1) ?? null
  const pool = places
    .filter((p) => p.status === 'Been' && p.place_ratings.length && average5(p.place_ratings) >= 4.3)
    .map((p) => ({ place: p, last: last(p) }))
    .filter((x) => x.last && x.last < cutoff)
    .sort((a, b) => a.last!.localeCompare(b.last!))
  if (!pool.length) return null
  const hit = pool[day % Math.min(pool.length, 5)]
  const months = Math.max(3, Math.round((today.getTime() - new Date(`${hit.last}T12:00:00`).getTime()) / (30.4 * 864e5)))
  return { place: hit.place, months }
}
