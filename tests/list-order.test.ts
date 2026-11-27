import { test } from 'node:test'
import assert from 'node:assert/strict'
import { moved, orderedIds } from '../lib/list-order.ts'

test('a list keeps the order you set, then the order places were added', () => {
  assert.deepEqual(
    orderedIds([{ place_id: 'a' }, { place_id: 'b', position: 1 }, { place_id: 'c', position: 0 }, { place_id: 'd' }]),
    ['c', 'b', 'a', 'd'],
  )
  assert.deepEqual(orderedIds(undefined), [])
})

test('moving a place', () => {
  assert.deepEqual(moved(['a', 'b', 'c', 'd'], 3, 0), ['d', 'a', 'b', 'c'])
  assert.deepEqual(moved(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a'])
})
