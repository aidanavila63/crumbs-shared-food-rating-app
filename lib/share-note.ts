// #332 (Round 129): share a place with your own note on the link preview. The link carries the
// place and the note, signed by the server, so nobody can make a Crumbs link that says something
// a Crumbs member didn't write. Server only (uses node:crypto).
import { createHmac, timingSafeEqual } from 'node:crypto'

export type NoteShare = {
  /** place name */ n: string
  /** address */ a?: string
  /** cuisine */ c?: string
  /** the note */ t: string
  /** who it's from (first name) */ b: string
}

const LIMITS = { n: 80, a: 120, c: 40, t: 140, b: 30 } as const

export function cleanShare(input: any): NoteShare | null {
  const pick = (key: keyof typeof LIMITS) =>
    typeof input?.[key] === 'string' ? input[key].replace(/\s+/g, ' ').trim().slice(0, LIMITS[key]) : ''
  const share: NoteShare = { n: pick('n'), t: pick('t'), b: pick('b') }
  if (pick('a')) share.a = pick('a')
  if (pick('c')) share.c = pick('c')
  return share.n && share.t && share.b ? share : null
}

export function shareSecret(env = process.env) {
  const base = env.SHARE_SECRET || env.SUPABASE_SERVICE_ROLE_KEY || ''
  return base ? createHmac('sha256', base).update('crumbs-share-note').digest() : null
}

const b64 = (text: string) => Buffer.from(text).toString('base64url')

export function signShare(share: NoteShare, secret: Buffer) {
  const d = b64(JSON.stringify(share))
  const s = createHmac('sha256', secret).update(d).digest('base64url').slice(0, 22)
  return { d, s }
}

export function readShare(d: unknown, s: unknown, secret: Buffer | null): NoteShare | null {
  if (!secret || typeof d !== 'string' || typeof s !== 'string' || d.length > 1200) return null
  const want = createHmac('sha256', secret).update(d).digest('base64url').slice(0, 22)
  if (want.length !== s.length || !timingSafeEqual(Buffer.from(want), Buffer.from(s))) return null
  try {
    return cleanShare(JSON.parse(Buffer.from(d, 'base64url').toString('utf8')))
  } catch {
    return null
  }
}

export const mapsLink = (share: Pick<NoteShare, 'n' | 'a'>) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${share.n} ${share.a ?? ''}`.trim())}`
