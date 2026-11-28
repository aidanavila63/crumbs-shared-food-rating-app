import test from 'node:test'
import assert from 'node:assert/strict'
import { withPhoto } from '../lib/photo-queue.ts'

test('withPhoto adds once and keeps at most 3', () => {
  assert.deepEqual(withPhoto(['a'], 'b'), ['a', 'b'])
  assert.deepEqual(withPhoto(['a', 'b'], 'b'), ['a', 'b'])
  assert.deepEqual(withPhoto(['a', 'b', 'c'], 'd'), ['a', 'b', 'c'])
  assert.deepEqual(withPhoto(null, 'a'), ['a'])
})
