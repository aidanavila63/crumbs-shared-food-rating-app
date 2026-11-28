// #248 (Round 133): live wait, set by the restaurant, gone after two hours.
export type Wait = { status: 'none' | '15' | '30' | 'full'; until: string }

export const WAIT_CHOICES: { status: Wait['status']; label: string }[] = [
  { status: 'none', label: 'No wait' },
  { status: '15', label: 'About 15 min' },
  { status: '30', label: 'About 30 min' },
  { status: 'full', label: 'Full' },
]

/** "About 15 min wait · from the restaurant, 20 min ago", or null when there's none or it ran out. */
export function waitText(wait: Wait | null | undefined, now = Date.now()) {
  if (!wait?.until) return null
  const left = new Date(wait.until).getTime() - now
  if (!(left > 0)) return null
  const ago = Math.max(0, Math.round((2 * 3600e3 - left) / 60e3))
  const when = ago < 2 ? 'just now' : ago < 60 ? `${ago} min ago` : `${Math.floor(ago / 60)} h ago`
  const what =
    wait.status === 'none' ? 'No wait right now' : wait.status === 'full' ? 'Full right now' : `About ${wait.status} min wait`
  return `${what} · from the restaurant, ${when}`
}
