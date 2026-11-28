import test from 'node:test'
import assert from 'node:assert/strict'
import { change, months12, takeaways, type OwnerYear } from '../lib/owner-year.ts'

const base: OwnerYear = {
  year: 2026, groups: 6, visits: 31, visits_before: 25, new_groups: 4, repeat_share: 50, saved: 9, saved_then_went: 5,
  by_month: [{ m: 3, n: 4 }, { m: 7, n: 12 }], by_dow: [{ d: 5, n: 10 }, { d: 2, n: 3 }], rating: 4.4, rating_before: 4.1,
  per_head: 32, per_head_before: 30, takeout_share: 20, occasions: { date: 3, celebration: 1 },
  top_dishes: [{ name: 'Brisket', score: 4.7, groups: 4 }], tips: 5, tips_answered: 3, questions: 2, wishes: [],
}

test('change and months', () => {
  assert.equal(change(31, 25), 24)
  assert.equal(change(5, 0), null)
  assert.equal(months12([{ m: 2, n: 3 }])[1], 3)
  assert.equal(months12([]).length, 12)
})

test('takeaways say the useful things first', () => {
  const t = takeaways(base)
  assert.equal(t[0], 'Visits up 24% on 2025.')
  assert.ok(t.includes('July was your busiest month.'))
  assert.ok(t.includes('Fridays bring the most Crumbs visits.'))
  assert.equal(t.length, 5)
})
