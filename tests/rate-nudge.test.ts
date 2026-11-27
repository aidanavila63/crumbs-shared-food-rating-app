import { test } from 'node:test'
import assert from 'node:assert/strict'
import { yesterdayInToronto } from '../lib/rate-nudge.ts'

test('yesterday is Toronto’s yesterday when the job runs at 14:17 UTC', () => {
  assert.equal(yesterdayInToronto(Date.UTC(2026, 10, 28, 14, 17)), '2026-11-27')
  assert.equal(yesterdayInToronto(Date.UTC(2026, 6, 2, 14, 17)), '2026-07-01')
})
