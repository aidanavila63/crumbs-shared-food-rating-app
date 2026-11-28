import { test } from 'node:test'
import assert from 'node:assert/strict'
import { waitText } from '../lib/wait.ts'

test('the wait reads plainly and goes after two hours', () => {
  const now = Date.UTC(2026, 10, 28, 0, 0)
  const until = (minsLeft: number) => new Date(now + minsLeft * 60e3).toISOString()
  assert.equal(waitText({ status: '15', until: until(100) }, now), 'About 15 min wait · from the restaurant, 20 min ago')
  assert.equal(waitText({ status: 'full', until: until(120) }, now), 'Full right now · from the restaurant, just now')
  assert.equal(waitText({ status: 'none', until: until(30) }, now), 'No wait right now · from the restaurant, 1 h ago')
  assert.equal(waitText({ status: '30', until: until(-1) }, now), null)
  assert.equal(waitText(null, now), null)
})
