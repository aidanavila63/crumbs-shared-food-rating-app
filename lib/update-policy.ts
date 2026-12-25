// Round 165: when may Crumbs reload itself for a newer version? Only as part of opening it: in the
// first seconds, before anything was touched, and only while it has been on screen the whole time.
// Any other time it offers "Update ready" and the next open uses the new version anyway (sw.js asks
// the network first). Pure: tests/update-policy.test.ts.

/** Still "opening" for this long after the page loaded. */
export const OPENING = 8_000
/** At most one reload by itself in this long, so a phone that keeps getting an old copy can't loop. */
export const ONCE_PER = 10 * 60_000

export function updateAction(state: {
  live: string | null | undefined
  mine: string
  sinceOpen: number
  touched: boolean
  leftSinceOpen: boolean
  sinceAuto: number
}): 'none' | 'reload' | 'offer' {
  const { live, mine } = state
  if (!live || live === 'local' || mine === 'local' || live === mine) return 'none'
  const opening = state.sinceOpen < OPENING && !state.touched && !state.leftSinceOpen
  return opening && state.sinceAuto > ONCE_PER ? 'reload' : 'offer'
}
