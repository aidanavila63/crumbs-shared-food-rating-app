// #371 (Round 143): the owner's year in review. Plain sentences worked out from the totals.
export type OwnerYear = {
  year: number
  groups: number
  visits: number
  visits_before: number
  new_groups: number
  repeat_share: number | null
  saved: number
  saved_then_went: number
  by_month: { m: number; n: number }[]
  by_dow: { d: number; n: number }[] | null
  rating: number | null
  rating_before: number | null
  per_head: number | null
  per_head_before: number | null
  takeout_share: number | null
  occasions: { date: number; celebration: number } | null
  top_dishes: { name: string; score: number; groups: number }[]
  tips: number
  tips_answered: number
  questions: number
  wishes: { wish: string; n: number }[]
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']

/** Percent change, or null when there's nothing to compare. */
export const change = (now: number | null, before: number | null) =>
  now === null || before === null || before === 0 ? null : Math.round(((now - before) / before) * 100)

/** Twelve months, zero where nothing was logged. */
export const months12 = (rows: { m: number; n: number }[]) => Array.from({ length: 12 }, (_, i) => rows.find((r) => r.m === i + 1)?.n ?? 0)

/** The few things worth saying, most useful first. */
export function takeaways(y: OwnerYear) {
  const out: string[] = []
  const visits = change(y.visits, y.visits_before)
  if (visits !== null && Math.abs(visits) >= 5)
    out.push(`Visits ${visits > 0 ? 'up' : 'down'} ${Math.abs(visits)}% on ${y.year - 1}.`)
  const busiest = [...y.by_month].sort((a, b) => b.n - a.n)[0]
  if (busiest && y.visits >= 6) out.push(`${MONTHS[busiest.m - 1]} was your busiest month.`)
  if (y.by_dow?.length) {
    const day = [...y.by_dow].sort((a, b) => b.n - a.n)[0]
    out.push(`${DAYS[day.d]} bring the most Crumbs visits.`)
  }
  if (y.repeat_share !== null) out.push(`${y.repeat_share}% of groups came back at least once.`)
  if (y.saved >= 3) out.push(`${y.saved} groups saved you this year; ${y.saved_then_went} of them have been.`)
  const rating = y.rating !== null && y.rating_before !== null ? Math.round((y.rating - y.rating_before) * 10) / 10 : null
  if (rating) out.push(`Members rated you ${rating > 0 ? 'higher' : 'lower'} than last year (${rating > 0 ? '+' : ''}${rating}).`)
  if (y.top_dishes[0]) out.push(`${y.top_dishes[0].name} is the dish members rate highest.`)
  if (y.tips && y.tips_answered < y.tips) out.push(`${y.tips - y.tips_answered} tips from members are still waiting for a reply.`)
  return out.slice(0, 5)
}
