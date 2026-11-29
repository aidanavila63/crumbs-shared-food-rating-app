// U17 (Round 93): pick-a-day poll on a plan — the order to show the days in, and the favourite.
export type PollOption = { id: string; starts_at: string; votes: string[] }

/** Soonest first; the one that works for the most people is the favourite (earliest on a tie). */
export function pollSummary(options: PollOption[]) {
  const sorted = [...options].sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const most = Math.max(0, ...sorted.map((o) => o.votes.length))
  const favourite = most > 0 ? (sorted.find((o) => o.votes.length === most)?.id ?? null) : null
  return { sorted, favourite, most }
}

/** "yyyy-mm-ddThh:mm" (a datetime-local box) → ISO, or null when empty/bad/past. */
export function pollTime(local: string, now = new Date()) {
  if (!local) return null
  const at = new Date(local)
  if (Number.isNaN(at.getTime()) || at.getTime() < now.getTime() - 60_000) return null
  return at.toISOString()
}

/** #412 (Round 159): Find a date: the next `n` days from tomorrow (Toronto calendar days as
 * 'YYYY-MM-DD'), for the planner to tick the nights to offer. */
export function nextDays(today: string, n = 14): string[] {
  const [y, m, d] = today.split('-').map(Number)
  return Array.from({ length: n }, (_, i) => {
    const at = new Date(Date.UTC(y, m - 1, d + 1 + i))
    return at.toISOString().slice(0, 10)
  })
}

/** A day ('YYYY-MM-DD') at a time ('HH:MM') on this phone's clock, as ISO. */
export function nightAt(day: string, time: string) {
  const [y, m, d] = day.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  return new Date(y, m - 1, d, h || 0, min || 0).toISOString()
}

/** The best night so far, and whether everyone in the group can make it. */
export function bestNight(options: PollOption[], members: number) {
  const { favourite, most } = pollSummary(options)
  return { id: favourite, votes: most, everyone: members > 0 && most >= members }
}
