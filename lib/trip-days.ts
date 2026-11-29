// #415 (Round 159): a trip, day by day. A trip list with dates gets a day for each place on it.
export const MAX_TRIP_DAYS = 21

/** The trip's days ('YYYY-MM-DD'), first to last, up to 21; none without both dates. */
export function tripDays(starts: string | null | undefined, ends: string | null | undefined): string[] {
  if (!starts || !ends || ends < starts) return []
  const out: string[] = []
  const [y, m, d] = starts.split('-').map(Number)
  for (let i = 0; i < MAX_TRIP_DAYS; i++) {
    const day = new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10)
    if (day > ends) break
    out.push(day)
  }
  return out
}

/** The list's places by day (in the list's order), and those without a day (or a day that's no
 * longer in the trip). */
export function placesByDay<T extends { place_id: string; position?: number | null; day?: string | null }>(rows: T[], days: string[]) {
  const sorted = [...rows].sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9))
  const byDay = new Map<string, T[]>(days.map((d) => [d, []]))
  const loose: T[] = []
  for (const row of sorted) {
    const list = row.day ? byDay.get(row.day) : undefined
    if (list) list.push(row)
    else loose.push(row)
  }
  return { byDay, loose }
}
