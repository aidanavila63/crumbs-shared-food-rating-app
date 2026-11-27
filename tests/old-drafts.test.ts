import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshDrafts } from '../lib/offline-drafts.ts'

test('drafts older than 90 days are dropped', () => {
  const now = Date.UTC(2026, 10, 27)
  const day = 864e5
  const list = [
    { id: 'a', at: new Date(now - 10 * day).toISOString() },
    { id: 'b', at: new Date(now - 91 * day).toISOString() },
  ] as any
  assert.deepEqual(freshDrafts(list, now).map((d: any) => d.id), ['a'])
})
