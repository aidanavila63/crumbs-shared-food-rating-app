import test from 'node:test'
import assert from 'node:assert/strict'
import { tasteTwin } from '../lib/stats.ts'

const place = (scores: Record<string, number>) =>
  ({ place_ratings: Object.entries(scores).map(([user_id, score]) => ({ user_id, score })) }) as any

test('tasteTwin finds who rates most like you, over enough places', () => {
  const places = Array.from({ length: 6 }, () => place({ me: 4, sam: 4, maya: 2 }))
  assert.deepEqual(tasteTwin(places, 'me', 5), { id: 'sam', percent: 100, count: 6 })
  assert.equal(tasteTwin(places.slice(0, 3), 'me', 5), null)
})

test('tasteTwin only looks at the people given', () => {
  const places = Array.from({ length: 5 }, () => place({ me: 4, sam: 4, maya: 3 }))
  assert.equal(tasteTwin(places, 'me', 5, ['maya'])?.id, 'maya')
})
