// #364 (Round 139): the group's rankings. A board for every kind of food (best ramen, best
// burgers…) and every cuisine (best Thai places…), with how each one moved since you last looked.
import type { Place } from '../hooks/use-crumbs-data'
import { DISH_KINDS, dishKind } from './dish-kinds.ts'
import { dishAverage } from './stats.ts'
import { foodEmoji } from './food-emoji.ts'
import { average5 } from './ratings.ts'

export type BoardRow = { key: string; title: string; sub: string; score: number; place: Place; photo: string | null }
export type Board = { id: string; family: 'food' | 'cuisine'; label: string; emoji: string; rows: BoardRow[] }

/** Boards with at least `min` rated entries, biggest first. Scores are on the 0–5 scale. */
export function groupBoards(places: Place[], min = 2): Board[] {
  const foods = new Map<string, BoardRow[]>()
  const cuisines = new Map<string, { label: string; rows: BoardRow[] }>()
  for (const place of places) {
    for (const dish of place.dishes ?? []) {
      const points = dishAverage(dish)
      const kind = dishKind(dish)
      if (points === null || !kind) continue
      const rows = foods.get(kind.id) ?? []
      rows.push({ key: dish.id, title: dish.name, sub: place.name, score: points / 20, place, photo: dish.photo_path ?? null })
      foods.set(kind.id, rows)
    }
    const cuisine = place.cuisine?.trim()
    if (cuisine && place.place_ratings.length) {
      const hit = cuisines.get(cuisine.toLowerCase()) ?? { label: cuisine, rows: [] }
      hit.rows.push({
        key: place.id,
        title: place.name,
        sub: `${place.place_ratings.length} rating${place.place_ratings.length === 1 ? '' : 's'}`,
        score: average5(place.place_ratings),
        place,
        photo: null,
      })
      cuisines.set(cuisine.toLowerCase(), hit)
    }
  }
  const sorted = (rows: BoardRow[]) => [...rows].sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, 10)
  const boards: Board[] = [
    ...DISH_KINDS.filter((k) => (foods.get(k.id)?.length ?? 0) >= min).map((k) => ({
      id: `food:${k.id}`,
      family: 'food' as const,
      label: k.label,
      emoji: k.emoji,
      rows: sorted(foods.get(k.id)!),
    })),
    ...[...cuisines.entries()]
      .filter(([, c]) => c.rows.length >= min)
      .map(([id, c]) => ({ id: `cuisine:${id}`, family: 'cuisine' as const, label: c.label, emoji: foodEmoji(c.label), rows: sorted(c.rows) })),
  ]
  return boards.sort((a, b) => b.rows.length - a.rows.length || a.label.localeCompare(b.label))
}

/** How each row moved since `before` (the keys in their old order): up 2, down 1, or new. */
export function rankMoves(before: string[] | null, now: string[]) {
  const moves: Record<string, number | 'new'> = {}
  if (!before) return moves
  now.forEach((key, i) => {
    const was = before.indexOf(key)
    if (was === -1) moves[key] = 'new'
    else if (was !== i) moves[key] = was - i
  })
  return moves
}
