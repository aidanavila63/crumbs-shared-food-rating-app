import { test } from 'node:test'
import assert from 'node:assert/strict'
import { snowing, wrappedCard } from '../lib/season.ts'

test('snow only in December', () => {
  assert.equal(snowing(new Date(2026, 11, 1)), true)
  assert.equal(snowing(new Date(2026, 10, 30)), false)
  assert.equal(snowing(new Date(2027, 0, 2)), false)
})

test('the Wrapped card shows while Wrapped is open and there is a year to show', () => {
  assert.deepEqual(wrappedCard([2026], new Date(2026, 11, 3)), { year: 2026, key: '2026', title: 'Your 2026 in food' })
  assert.equal(wrappedCard([2026], new Date(2027, 0, 20))?.year, 2026)
  assert.equal(wrappedCard([2026], new Date(2027, 1, 2)), null) // closed in February
  assert.equal(wrappedCard([2025], new Date(2026, 11, 3)), null) // nothing this year
  assert.equal(wrappedCard([2026], new Date(2026, 6, 5))?.title, 'Your first half of 2026')
})
