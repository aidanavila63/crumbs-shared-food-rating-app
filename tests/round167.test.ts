import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rowMove } from '../lib/use-list-motion.ts'

test('list motion: new rows enter, moved rows glide from where they were, the rest stay', () => {
  assert.equal(rowMove(undefined, { x: 0, y: 0 }), 'enter')
  assert.equal(rowMove({ x: 0, y: 40 }, { x: 0, y: 40.4 }), 'stay')
  assert.deepEqual(rowMove({ x: 0, y: 120 }, { x: 0, y: 40 }), { x: 0, y: 80 })
  assert.equal(rowMove({ x: 0, y: 4000 }, { x: 0, y: 40 }), 'enter')
})
