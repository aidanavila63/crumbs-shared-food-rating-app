// Round 159: Find a date, the trip by day, gatherings, My order.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bestNight, nextDays } from '../lib/day-poll.ts'
import { placesByDay, tripDays } from '../lib/trip-days.ts'
import { gatheringText, itemsFromText } from '../lib/gathering.ts'
import { changeOrder, orderCount, orderLines, readOrder } from '../lib/my-order.ts'

test('Find a date: the next 14 days and the best night', () => {
  const days = nextDays('2026-12-30')
  assert.equal(days.length, 14)
  assert.equal(days[0], '2026-12-31')
  assert.equal(days[1], '2027-01-01')
  const opts = [
    { id: 'a', starts_at: '2026-12-04T19:00', votes: ['x', 'y'] },
    { id: 'b', starts_at: '2026-12-05T19:00', votes: ['x', 'y', 'z'] },
  ]
  assert.deepEqual(bestNight(opts, 3), { id: 'b', votes: 3, everyone: true })
  assert.equal(bestNight(opts, 4).everyone, false)
  assert.equal(bestNight([], 3).id, null)
})

test('a trip by day', () => {
  assert.deepEqual(tripDays('2027-02-27', '2027-03-02'), ['2027-02-27', '2027-02-28', '2027-03-01', '2027-03-02'])
  assert.deepEqual(tripDays('2027-03-02', '2027-03-01'), [])
  assert.equal(tripDays('2027-01-01', '2027-06-01').length, 21)
  const days = tripDays('2027-03-01', '2027-03-02')
  const { byDay, loose } = placesByDay([
    { place_id: 'b', position: 2, day: '2027-03-01' },
    { place_id: 'a', position: 1, day: '2027-03-01' },
    { place_id: 'c', position: 3, day: '2027-04-01' },
    { place_id: 'd', position: 4 },
  ], days)
  assert.deepEqual(byDay.get('2027-03-01')!.map((r) => r.place_id), ['a', 'b'])
  assert.deepEqual(byDay.get('2027-03-02'), [])
  assert.deepEqual(loose.map((r) => r.place_id), ['c', 'd'])
})

test('a gathering as a plain list', () => {
  const names: Record<string, string> = { m: 'Maya', j: 'Jordan', s: 'Sam' }
  const text = gatheringText({ title: 'Potluck', starts_at: null, at_text: 'At Maya’s' },
    [{ user_id: 'm', answer: 'yes' }, { user_id: 'j', answer: 'yes' }, { user_id: 's', answer: 'maybe' }],
    [{ id: '1', what: 'Salad', who: 'j' }, { id: '2', what: 'Drinks', who: null }], (id) => names[id])
  assert.equal(text, 'Potluck\nDate to be decided · At Maya’s\nComing (2): Maya, Jordan\nMaybe (1): Sam\n\nBringing:\n- Salad: Jordan\n- Drinks: nobody yet')
  assert.deepEqual(itemsFromText('- Salad\n\n* drinks\nSalad\n  Dessert  '), ['Salad', 'drinks', 'Dessert'])
})

test('My order', () => {
  let o = readOrder(null, '2026-11-29')
  o = changeOrder(changeOrder(changeOrder(o, 'a', 1), 'a', 1), 'b', 1)
  assert.equal(orderCount(o), 3)
  o = changeOrder(o, 'b', -1)
  assert.deepEqual(o.items, { a: 2 })
  assert.deepEqual(readOrder(JSON.stringify(o), '2026-11-30').items, {})
  assert.deepEqual(readOrder('nonsense', '2026-11-29').items, {})
  const { lines, total, unpriced } = orderLines(changeOrder(o, 'c', 1), [
    { id: 'c', name: 'Tea', price: null }, { id: 'a', name: 'Pho', price: 13.5 },
  ])
  assert.deepEqual(lines.map((l) => [l.name, l.n]), [['Tea', 1], ['Pho', 2]])
  assert.equal(total, 27)
  assert.equal(unpriced, true)
})
