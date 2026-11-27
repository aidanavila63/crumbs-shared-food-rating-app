// #319 (Round 126): a month of eating out, for the calendar in Stats & memories.
export type DayVisit = { day: string; place_id: string; photo: string | null }

/** Weeks of a month (Sunday first). null = a blank square before the 1st or after the last day. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const pad = (n: number) => String(n).padStart(2, '0')
  const first = new Date(year, month, 1).getDay()
  const days = new Date(year, month + 1, 0).getDate()
  const cells: (string | null)[] = Array(first).fill(null)
  for (let d = 1; d <= days; d++) cells.push(`${year}-${pad(month + 1)}-${pad(d)}`)
  while (cells.length % 7) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

/** Visits by day; a day with a photo shows the photo. */
export function byDay(visits: { visited_on: string; place_id: string; photo_paths?: string[] | null }[]) {
  const map = new Map<string, DayVisit[]>()
  for (const visit of visits) {
    const list = map.get(visit.visited_on) ?? []
    list.push({ day: visit.visited_on, place_id: visit.place_id, photo: visit.photo_paths?.[0] ?? null })
    map.set(visit.visited_on, list)
  }
  for (const list of map.values()) list.sort((a, b) => Number(!!b.photo) - Number(!!a.photo))
  return map
}
