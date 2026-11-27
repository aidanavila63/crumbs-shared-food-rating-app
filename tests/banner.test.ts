import { test } from 'node:test'
import assert from 'node:assert/strict'
import { favouritePlace } from '../lib/banner.ts'

const place = (id: string, score: number | null, photo = false, last = '2026-01-01') => ({
  id,
  photo_path: photo ? 'x.jpg' : null,
  place_ratings: score ? [{ user_id: 'me', score }] : [{ user_id: 'them', score: 5 }],
  place_visits: [{ visited_on: last }],
})

test('your top score wins; a photo, then the newest visit, break ties', () => {
  assert.equal(favouritePlace([place('a', 4), place('b', 5), place('c', 4.5)], 'me')?.id, 'b')
  assert.equal(favouritePlace([place('a', 5), place('b', 5, true)], 'me')?.id, 'b')
  assert.equal(favouritePlace([place('a', 5, false, '2026-02-01'), place('b', 5, false, '2026-03-01')], 'me')?.id, 'b')
  assert.equal(favouritePlace([place('a', null)], 'me'), null)
  assert.equal(favouritePlace([place('a', 5)], null), null)
})
