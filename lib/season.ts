// #333 (Round 125): December touches. Snow on the Tonight? card in December, and a card on Places
// while Wrapped is open (Dec 1 – Jan 31 for the year, July for the first half).
import { wrappedSeason } from './wrapped.ts'

export const snowing = (today = new Date()) => today.getMonth() === 11

/** What the Places card says while Wrapped is open, or null when it's closed. */
export function wrappedCard(years: number[], today = new Date()) {
  const season = wrappedSeason(today)
  if (!season.open || !years.includes(season.year)) return null
  return {
    year: season.year,
    key: `${season.year}${season.half ? 'h1' : ''}`,
    title: season.half ? `Your first half of ${season.year}` : `Your ${season.year} in food`,
  }
}
