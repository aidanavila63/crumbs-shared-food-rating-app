import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gettingStarted } from '../lib/getting-started.ts'

test('a new group starts at 0 of 4', () => {
  const start = gettingStarted({ personal: false, places: 0, members: 1, visits: 0, homeScreen: false })
  assert.deepEqual(start.steps.map((s) => s.id), ['place', 'invite', 'visit', 'home'])
  assert.equal(start.done, 0)
  assert.equal(start.finished, false)
})

test('steps tick themselves off', () => {
  const half = gettingStarted({ personal: false, places: 3, members: 2, visits: 0, homeScreen: false })
  assert.equal(half.done, 2)
  const all = gettingStarted({ personal: false, places: 3, members: 2, visits: 1, homeScreen: true })
  assert.equal(all.finished, true)
  // the home-screen tip alone doesn't keep the card up
  const browser = gettingStarted({ personal: false, places: 3, members: 2, visits: 1, homeScreen: false })
  assert.equal(browser.finished, true)
  assert.equal(browser.done, 3)
})

test('a just-me space skips inviting', () => {
  const solo = gettingStarted({ personal: true, places: 1, members: 1, visits: 1, homeScreen: true })
  assert.equal(solo.total, 3)
  assert.equal(solo.finished, true)
})
