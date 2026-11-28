import test from 'node:test'
import assert from 'node:assert/strict'
import { challengesWon, featuredChallenge } from '../lib/goals.ts'

const place = (id: string, cuisine: string, visits: [string, string][]): any => ({
  id,
  name: id,
  cuisine,
  created_at: '2026-01-01',
  place_ratings: [],
  place_visits: visits.map(([visited_on, created_by]) => ({ id: id + visited_on, place_id: id, visited_on, created_by })),
})

test('the featured challenge turns each month and credits who logged', () => {
  const places = [
    place('a', 'Thai', [['2026-11-03', 'me']]),
    place('b', 'Sushi', [['2026-11-05', 'maya']]),
    place('c', 'Thai', [['2026-11-06', 'maya']]),
    place('d', 'Ethiopian', [['2026-11-20', 'maya']]),
  ]
  const nov = featuredChallenge(places, new Date('2026-11-28T12:00:00'))
  const dec = featuredChallenge(places, new Date('2026-12-02T12:00:00'))
  assert.notEqual(nov.id, dec.id)
  assert.equal(nov.daysLeft, 2)
  assert.ok(nov.helpers.length > 0)
  assert.equal(nov.helpers.reduce((s, h) => s + h.n, 0), Math.min(nov.done, nov.target))
})

test('challengesWon counts finished months', () => {
  assert.equal(challengesWon([], new Date('2026-11-28T12:00:00')), 0)
})
