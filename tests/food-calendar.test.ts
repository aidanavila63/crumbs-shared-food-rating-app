import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byDay, monthGrid } from '../lib/food-calendar.ts'

test('November 2026 starts on a Sunday and fills 5 weeks', () => {
  const weeks = monthGrid(2026, 10)
  assert.equal(weeks.length, 5)
  assert.equal(weeks[0][0], '2026-11-01')
  assert.equal(weeks[4][1], '2026-11-30')
  assert.equal(weeks[4][2], null)
})

test('a day with a photo shows the photo first', () => {
  const days = byDay([
    { visited_on: '2026-11-03', place_id: 'a' },
    { visited_on: '2026-11-03', place_id: 'b', photo_paths: ['x.jpg'] },
  ])
  assert.equal(days.get('2026-11-03')?.[0].photo, 'x.jpg')
})
