// #386 (Round 147): "Bring a group to Crumbs" links (/welcome?from=<group id>). The group the
// link came from is remembered on the phone for a week, and linked once the new person makes
// their own group.
const KEY = 'crumbs-group-from'
const WEEK = 7 * 864e5
const ID = /^[0-9a-f-]{36}$/i

export const bringGroupLink = (origin: string, groupId: string) => `${origin}/welcome?from=${encodeURIComponent(groupId)}`

export function rememberGroupFrom(groupId: string | null, now = Date.now()) {
  if (!groupId || !ID.test(groupId)) return
  try {
    localStorage.setItem(KEY, JSON.stringify({ id: groupId, at: now }))
  } catch {}
}

export function groupFrom(now = Date.now()): string | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const { id, at } = JSON.parse(raw) as { id: string; at: number }
    if (!ID.test(id) || now - at > WEEK) {
      localStorage.removeItem(KEY)
      return null
    }
    return id
  } catch {
    return null
  }
}

export function forgetGroupFrom() {
  try {
    localStorage.removeItem(KEY)
  } catch {}
}
