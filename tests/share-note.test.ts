import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanShare, readShare, shareSecret, signShare } from '../lib/share-note.ts'

const secret = shareSecret({ SHARE_SECRET: 'test' } as any)!

test('a signed note reads back; a changed one does not', () => {
  const share = cleanShare({ n: 'Hana Ramen', t: 'get the tonkotsu', b: 'Maya', a: '60 Ossington' })!
  const { d, s } = signShare(share, secret)
  assert.deepEqual(readShare(d, s, secret), share)
  const forged = Buffer.from(JSON.stringify({ ...share, t: 'something else' })).toString('base64url')
  assert.equal(readShare(forged, s, secret), null)
  assert.equal(readShare(d, s, shareSecret({ SHARE_SECRET: 'other' } as any)), null)
  assert.equal(readShare(d, s, null), null)
})

test('notes are trimmed and need a place, a note and a name', () => {
  assert.equal(cleanShare({ n: 'X', t: '  ', b: 'M' }), null)
  assert.equal(cleanShare({ n: 'X', t: 'a'.repeat(300), b: 'M' })!.t.length, 140)
  assert.equal(shareSecret({} as any), null)
})
