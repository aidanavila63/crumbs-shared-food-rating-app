import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextDays } from '../lib/week-plan.ts'

test('the week starts today and runs 7 days, across a month end', () => {
  const days = nextDays(new Date(2026, 10, 27, 20, 0))
  assert.equal(days.length, 7)
  assert.equal(days[0].label, 'Today')
  assert.equal(days[0].day, '2026-11-27')
  assert.equal(days[6].day, '2026-12-03')
})
