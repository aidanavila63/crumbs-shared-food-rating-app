// #336 (Round 129): the place behind your profile picture: your favourite (your highest score,
// photo first, newest visit breaks ties). Null when you haven't rated anywhere.
type P = {
  id: string
  photo_path?: string | null
  place_ratings: { user_id: string; score: number }[]
  place_visits?: { visited_on: string; photo_paths?: string[] | null }[] | null
}

export function favouritePlace<T extends P>(places: T[], userId?: string | null): T | null {
  if (!userId) return null
  let best: { place: T; key: [number, number, string] } | null = null
  for (const place of places) {
    const mine = place.place_ratings.find((rating) => rating.user_id === userId)?.score
    if (!mine) continue
    const photo = place.photo_path || place.place_visits?.some((visit) => visit.photo_paths?.length) ? 1 : 0
    const last = (place.place_visits ?? []).reduce((max, visit) => (visit.visited_on > max ? visit.visited_on : max), '')
    const key: [number, number, string] = [mine, photo, last]
    if (!best || key[0] > best.key[0] || (key[0] === best.key[0] && (key[1] > best.key[1] || (key[1] === best.key[1] && key[2] > best.key[2]))))
      best = { place, key }
  }
  return best?.place ?? null
}
