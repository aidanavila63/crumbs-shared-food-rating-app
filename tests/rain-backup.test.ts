import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hasPatio, rainLikely } from '../lib/weather.ts'

const hourly = {
  time: ['2026-11-28T18:00', '2026-11-28T19:00', '2026-11-28T20:00'],
  precipitation_probability: [10, 70, 20],
  weather_code: [3, 61, 3],
}

test('rain at the plan’s hour, in the place’s own time', () => {
  // 7 pm in Toronto (UTC-5) is midnight UTC
  assert.deepEqual(rainLikely(hourly, new Date(Date.UTC(2026, 10, 29, 0, 30)), -5 * 3600), { chance: 70, snow: false })
  assert.equal(rainLikely(hourly, new Date(Date.UTC(2026, 10, 29, 1, 0)), -5 * 3600), null)
  assert.equal(rainLikely(null, new Date()), null)
})

test('patio places', () => {
  assert.equal(hasPatio({ tags: ['Patio'] }), true)
  assert.equal(hasPatio({ tags: ['Cozy'] }), false)
  assert.equal(hasPatio({}), false)
})
