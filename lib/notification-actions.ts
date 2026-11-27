// #325 / #346 (Round 127): buttons on a notification (Android and computers; iPhone shows none and
// a tap opens Crumbs as before). The service worker sends the button to /api/notification-action.
export type Act = { kind: 'access'; id: string } | { kind: 'rsvp'; id: string }
export type NoteAction = { action: string; title: string }

export const ACCESS_ACTIONS: NoteAction[] = [
  { action: 'yes', title: 'Let in' },
  { action: 'later', title: 'Not now' },
]
export const RSVP_ACTIONS: NoteAction[] = [
  { action: 'yes', title: 'I’m in' },
  { action: 'no', title: 'Can’t make it' },
]

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** What a button press asks for, or null if it isn't one Crumbs knows. "later" does nothing. */
export function readAction(body: any): { kind: 'access' | 'rsvp'; id: string; answer: 'yes' | 'no' } | null {
  const kind = body?.kind
  const id = String(body?.id ?? '')
  const action = body?.action
  if (!UUID.test(id)) return null
  if (kind === 'access' && action === 'yes') return { kind, id, answer: 'yes' }
  if (kind === 'rsvp' && (action === 'yes' || action === 'no')) return { kind, id, answer: action }
  return null
}
