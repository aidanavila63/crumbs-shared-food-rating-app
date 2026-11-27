import { test } from 'node:test'
import assert from 'node:assert/strict'
import { leaveLead, planIcs } from '../lib/decide.ts'

test('leave alert: 15 minutes plus the trip, rounded to 5', () => {
  assert.equal(leaveLead(null, null), 45)
  assert.equal(leaveLead({ lat: 43.65, lng: -79.4 }, { latitude: 43.651, longitude: -79.4 }), 20) // next door
  const far = leaveLead({ lat: 43.65, lng: -79.4 }, { latitude: 43.75, longitude: -79.4 }) // ~11 km
  assert.ok(far >= 50 && far <= 70, String(far))
})

test('the calendar file gets a second alert to leave', () => {
  const ics = planIcs({ id: 'p', title: 'Dinner', starts_at: '2026-11-28T19:00:00Z', note: null }, null, new Date(), 35)!
  assert.match(ics, /TRIGGER:-PT35M/)
  assert.match(ics, /Leave in 15 minutes/)
  assert.doesNotMatch(planIcs({ id: 'p', title: 'Dinner', starts_at: '2026-11-28T19:00:00Z', note: null })!, /PT35M/)
})
