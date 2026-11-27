// #322 (Round 126): a list's places in the order you put them (positions first, then the order they
// were added), and the new positions after moving one.
type Entry = { place_id: string; position?: number | null }

export function orderedIds(entries: Entry[] | undefined) {
  return (entries ?? [])
    .map((entry, added) => ({ entry, added }))
    .sort((a, b) => (a.entry.position ?? 1e9 + a.added) - (b.entry.position ?? 1e9 + b.added))
    .map(({ entry }) => entry.place_id)
}

export function moved(ids: string[], from: number, to: number) {
  const next = [...ids]
  const [one] = next.splice(from, 1)
  next.splice(to, 0, one)
  return next
}
