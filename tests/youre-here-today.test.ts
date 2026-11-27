import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localDay, loggedOn } from '../lib/youre-here.ts'

test('today is the phone’s local day, not UTC', () => {
  assert.equal(localDay(new Date(2026, 10, 27, 23, 30)), '2026-11-27')
  assert.equal(localDay(new Date(2026, 0, 5, 0, 5)), '2026-01-05')
})

test('a visit logged today hides “You’re at …”', () => {
  const place = { place_visits: [{ visited_on: '2026-11-20' }, { visited_on: '2026-11-27' }] }
  assert.equal(loggedOn(place, '2026-11-27'), true)
  assert.equal(loggedOn(place, '2026-11-28'), false)
  assert.equal(loggedOn({}, '2026-11-27'), false)
})
