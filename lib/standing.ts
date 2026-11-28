// #286 / #290 / #241 (Round 135): a claimed restaurant's standing, as `restaurant_standing` gives it.
export type Standing = {
  claimed: boolean
  founding?: boolean
  tier?: 'claimed' | 'complete' | 'responsive' | 'favourite'
  checks?: { hours: boolean; phone: boolean; logo: boolean; menu: boolean }
  dishes?: number
  tips?: number
  answered?: number
}

export const TIER_LABEL = {
  claimed: 'Claimed',
  complete: 'Complete',
  responsive: 'Responsive',
  favourite: 'Community favourite',
} as const

export const CHECK_LABEL: Record<keyof NonNullable<Standing['checks']>, string> = {
  hours: 'Opening hours',
  phone: 'Phone number',
  logo: 'Logo',
  menu: 'At least 5 dishes on your menu',
}

/** What the owner needs for the next tier, in a line. */
export function nextStep(standing: Standing): string | null {
  if (!standing.claimed || !standing.tier) return null
  if (standing.tier === 'claimed') {
    const left = Object.entries(standing.checks ?? {})
      .filter(([, done]) => !done)
      .map(([key]) => CHECK_LABEL[key as keyof typeof CHECK_LABEL].toLowerCase())
    return left.length ? `For Complete: add your ${left.join(', ')}.` : null
  }
  if (standing.tier === 'complete') return 'For Responsive: reply to members’ tips within 3 days (4 in 5 of them).'
  if (standing.tier === 'responsive') return 'Community favourite comes from groups: 4.3 or more from 5+ groups.'
  return null
}

/** The setup ring: how much of the Complete list is done (0 to 1). */
export const setupDone = (standing: Standing) => {
  const values = Object.values(standing.checks ?? {})
  return values.length ? values.filter(Boolean).length / values.length : 0
}
