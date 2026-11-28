import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withoutBlocked } from '../lib/blocks.ts'

test('things by blocked people are left out', () => {
  const comments = [
    { id: 1, user_id: 'a' },
    { id: 2, user_id: 'b' },
  ]
  assert.deepEqual(withoutBlocked(comments, new Set(['b']), (c) => c.user_id), [{ id: 1, user_id: 'a' }])
  assert.equal(withoutBlocked(comments, new Set(), (c) => c.user_id), comments)
  assert.equal(withoutBlocked([{ actor: null }], new Set(['b']), (a) => a.actor).length, 1)
})
