// #360 (Round 137): Winterlicious and Summerlicious on a place.
export type LiciousEvent = { id: string; name: string; starts_on: string; ends_on: string }
export type LiciousTag = { event_id: string; restaurant_id: string; lunch: number | null; dinner: number | null }

const day = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })

/** "Jan 29 – Feb 11" */
export const liciousDates = (event: LiciousEvent) => `${day(event.starts_on)} – ${day(event.ends_on)}`

/** "$55 lunch · $75 dinner" */
export const liciousPrices = (tag: Pick<LiciousTag, 'lunch' | 'dinner'>) =>
  [tag.lunch ? `$${tag.lunch} lunch` : null, tag.dinner ? `$${tag.dinner} dinner` : null].filter(Boolean).join(' · ')

/** Shown from 3 weeks before it starts (when booking opens) until it ends. */
export function liciousShowing(event: LiciousEvent, today: string) {
  const from = new Date(`${event.starts_on}T12:00:00Z`)
  from.setUTCDate(from.getUTCDate() - 21)
  return today >= from.toISOString().slice(0, 10) && today <= event.ends_on
}

/** "On now" while it runs, otherwise "Coming up". */
export const liciousState = (event: LiciousEvent, today: string) => (today >= event.starts_on ? 'On now' : 'Coming up')
