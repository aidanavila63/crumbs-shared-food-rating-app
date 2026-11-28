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

/** #359 (Round 137): days out with enough photos for a collage (every visit's photos that day). */
export const COLLAGE_MIN = 4
export function outings(
  visits: { visited_on: string; place_id: string; photo_paths?: string[] | null }[],
  min = COLLAGE_MIN,
) {
  const map = new Map<string, { day: string; places: string[]; photos: string[] }>()
  for (const visit of visits) {
    const day = map.get(visit.visited_on) ?? { day: visit.visited_on, places: [], photos: [] }
    if (!day.places.includes(visit.place_id)) day.places.push(visit.place_id)
    for (const path of visit.photo_paths ?? []) if (!day.photos.includes(path)) day.photos.push(path)
    map.set(visit.visited_on, day)
  }
  return [...map.values()].filter((d) => d.photos.length >= min).sort((a, b) => b.day.localeCompare(a.day))
}

/** Tiles for a collage of n photos (n is cut to 9): rows of 2 or 3, the last row filling the width. */
export function collageTiles(n: number, width: number, height: number, gap = 12) {
  const count = Math.min(n, 9)
  const cols = count <= 4 ? 2 : 3
  const rows: number[] = []
  for (let left = count; left > 0; left -= cols) rows.push(Math.min(cols, left))
  const h = (height - gap * (rows.length - 1)) / rows.length
  const tiles: { x: number; y: number; w: number; h: number }[] = []
  rows.forEach((inRow, r) => {
    const w = (width - gap * (inRow - 1)) / inRow
    for (let i = 0; i < inRow; i++) tiles.push({ x: i * (w + gap), y: r * (h + gap), w, h })
  })
  return tiles
}
