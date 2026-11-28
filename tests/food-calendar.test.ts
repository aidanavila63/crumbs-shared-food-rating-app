import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byDay, collageTiles, monthGrid, outings } from '../lib/food-calendar.ts'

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

test('outings needs 4 photos across the day', () => {
  const list = outings([
    { visited_on: '2026-11-20', place_id: 'a', photo_paths: ['1', '2'] },
    { visited_on: '2026-11-20', place_id: 'b', photo_paths: ['3', '4'] },
    { visited_on: '2026-11-21', place_id: 'a', photo_paths: ['5', '6', '7'] },
  ])
  assert.equal(list.length, 1)
  assert.deepEqual(list[0].places, ['a', 'b'])
  assert.equal(list[0].photos.length, 4)
})

test('collageTiles fills the box', () => {
  const five = collageTiles(5, 1000, 1000, 0)
  assert.equal(five.length, 5)
  assert.equal(five[3].w, 500)
  assert.equal(collageTiles(12, 900, 900).length, 9)
})
