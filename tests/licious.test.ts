import test from 'node:test'
import assert from 'node:assert/strict'
import { liciousPrices, liciousShowing, liciousState } from '../lib/licious.ts'

const w = { id: 'winterlicious-2027', name: 'Winterlicious', starts_on: '2027-01-29', ends_on: '2027-02-11' }

test('shows from 3 weeks before until it ends', () => {
  assert.equal(liciousShowing(w, '2027-01-07'), false)
  assert.equal(liciousShowing(w, '2027-01-08'), true)
  assert.equal(liciousShowing(w, '2027-02-11'), true)
  assert.equal(liciousShowing(w, '2027-02-12'), false)
})

test('state and prices', () => {
  assert.equal(liciousState(w, '2027-01-20'), 'Coming up')
  assert.equal(liciousState(w, '2027-01-29'), 'On now')
  assert.equal(liciousPrices({ lunch: 35, dinner: null }), '$35 lunch')
  assert.equal(liciousPrices({ lunch: 35, dinner: 55 }), '$35 lunch · $55 dinner')
})
