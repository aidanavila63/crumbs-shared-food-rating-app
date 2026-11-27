// #327 (Round 128): the next 7 days, for the week's meals on Home.
import { localDay } from './youre-here.ts'

export function nextDays(from = new Date(), count = 7) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)
    return {
      day: localDay(d),
      label: i === 0 ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short' }),
      date: d.getDate(),
    }
  })
}
