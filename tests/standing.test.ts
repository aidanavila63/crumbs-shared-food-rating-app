import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextStep, setupDone } from '../lib/standing.ts'

test('the next step names what is missing', () => {
  const s = { claimed: true, tier: 'claimed' as const, checks: { hours: false, phone: true, logo: false, menu: true } }
  assert.equal(nextStep(s), 'For Complete: add your opening hours, logo.')
  assert.equal(setupDone(s), 0.5)
  assert.match(nextStep({ claimed: true, tier: 'complete' })!, /Responsive/)
  assert.equal(nextStep({ claimed: false }), null)
})
