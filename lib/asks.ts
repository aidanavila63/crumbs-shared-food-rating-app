// #280 / #284 (Round 136): questions on a place and menu wishes.
export const WISHES = [
  ['vegan', '🌱 Vegan options'],
  ['vegetarian', '🥕 More vegetarian'],
  ['gluten_free', '🌾 Gluten-free'],
  ['kids', '🧒 Kids menu'],
  ['smaller', '🍽️ Smaller plates'],
  ['spicier', '🌶️ Spicier'],
  ['dessert', '🍰 Dessert'],
  ['brunch', '🥞 Brunch'],
  ['late', '🌙 Open later'],
  ['takeout', '🥡 Takeout'],
] as const
export type Wish = (typeof WISHES)[number][0]
export const WISH_LABEL = Object.fromEntries(WISHES) as Record<Wish, string>

export type Answer = { id: string; body: string; by_owner: boolean; user_id: string | null; created_at: string }
export type Question = {
  id: string
  body: string
  user_id: string | null
  created_at: string
  restaurant_answers: Answer[]
  /** #402 (Round 155): the owner pinned it to the place's FAQ */
  pinned?: boolean
}

/** A question needs "?"-ish shape: 3–200 characters once trimmed. */
export const cleanQuestion = (text: string) => {
  const t = text.replace(/\s+/g, ' ').trim().slice(0, 200)
  return t.length >= 3 ? t : null
}

/** Questions with the restaurant's own answer first, then newest. Answers oldest first, owner's on top. */
export function sortQuestions(list: Question[]) {
  const answered = (q: Question) => q.restaurant_answers.some((a) => a.by_owner)
  return [...list]
    .map((q) => ({
      ...q,
      restaurant_answers: [...q.restaurant_answers].sort(
        (a, b) => Number(b.by_owner) - Number(a.by_owner) || a.created_at.localeCompare(b.created_at),
      ),
    }))
    .sort(
      (a, b) =>
        Number(!!b.pinned) - Number(!!a.pinned) || Number(answered(b)) - Number(answered(a)) || b.created_at.localeCompare(a.created_at),
    )
}

/** Wish totals, biggest first. */
export const wishOrder = (totals: Partial<Record<Wish, number>>) =>
  (Object.entries(totals) as [Wish, number][]).sort((a, b) => b[1] - a[1])
