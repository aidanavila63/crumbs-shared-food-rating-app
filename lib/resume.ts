// Round 166: an iPhone can restart a home-screen app by itself (low on memory, or after you were in
// another app). Crumbs keeps where you are and what you've typed on the phone, so a restart opens the
// same screen again. Cleared on sign-out (lib/offline-drafts.ts forgetCopies).
export const RESUME = 'crumbs-resume-'
/** Where you were: long enough for a restart, short enough that opening Crumbs later starts fresh. */
export const PLACE_FOR = 15 * 60_000
/** Something half typed is worth keeping longer. */
export const TYPED_FOR = 7 * 864e5

export function keep(key: string, value: unknown) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(RESUME + key)
    else localStorage.setItem(RESUME + key, JSON.stringify({ at: Date.now(), value }))
  } catch {}
}

export function kept<T>(key: string, maxAge: number, now = Date.now()): T | null {
  try {
    const saved = JSON.parse(localStorage.getItem(RESUME + key) ?? 'null')
    if (!saved || typeof saved.at !== 'number') return null
    if (now - saved.at > maxAge) {
      localStorage.removeItem(RESUME + key)
      return null
    }
    return saved.value as T
  } catch {
    return null
  }
}
