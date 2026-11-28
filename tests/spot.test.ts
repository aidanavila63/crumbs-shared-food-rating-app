import test from 'node:test'
import assert from 'node:assert/strict'
import { againPick, patioPick, patioWeather, pollIdea, spotOrder } from '../lib/spot.ts'

const p = (name: string, extra: any = {}): any => ({ id: name, name, status: 'Want to try', cuisine: null, place_ratings: [], place_visits: [], tags: [], ...extra })

test('spotOrder turns each day and puts an open poll first', () => {
  assert.deepEqual(spotOrder(['tonight', 'patio', 'again'], 1, false), ['patio', 'again', 'tonight'])
  assert.deepEqual(spotOrder(['tonight', 'poll', 'again'], 0, true), ['poll', 'tonight', 'again'])
  assert.deepEqual(spotOrder([], 3, false), [])
})

test('pollIdea picks two different cuisines from your list', () => {
  const idea = pollIdea([p('A', { cuisine: 'Thai' }), p('B', { cuisine: 'Sushi' }), p('C', { cuisine: 'Thai' })], 4)
  assert.equal(idea.options.length, 2)
  assert.notEqual(idea.options[0], idea.options[1])
  assert.match(idea.question, / or .* tonight\?$/)
  assert.deepEqual(pollIdea([], 0).options, ['Out', 'In'])
})

test('patio weather and picks', () => {
  const june = new Date('2026-06-12T18:00:00')
  assert.equal(patioWeather({ temp: 22, code: 1, isDay: true }, june), true)
  assert.equal(patioWeather({ temp: 22, code: 61, isDay: true }, june), false)
  assert.equal(patioWeather({ temp: 22, code: 1, isDay: true }, new Date('2026-11-12T18:00:00')), false)
  assert.equal(patioPick([p('Bar Raval', { tags: ['patio'] }), p('Indoor')], 0)?.name, 'Bar Raval')
  assert.equal(patioPick([p('The Rooftop')], 3)?.name, 'The Rooftop')
})

test('againPick finds a loved place you have not been back to', () => {
  const loved = p('Hana', { status: 'Been', place_ratings: [{ user_id: 'a', score: 5, points: 95 }], place_visits: [{ visited_on: '2026-05-01' }] })
  const recent = p('Kinton', { status: 'Been', place_ratings: [{ user_id: 'a', score: 5, points: 95 }], place_visits: [{ visited_on: '2026-11-01' }] })
  const hit = againPick([loved, recent], 0, new Date('2026-11-28T12:00:00'))
  assert.equal(hit?.place.name, 'Hana')
  assert.equal(hit?.months, 7)
})

test('birthday and night out lead the spot', async () => {
  const { favouritesOf, lateNightPicks, nightOut } = await import('../lib/spot.ts')
  assert.deepEqual(spotOrder(['tonight', 'late', 'birthday', 'again'], 1, false), ['birthday', 'late', 'again', 'tonight'])
  assert.equal(nightOut(new Date('2026-11-28T22:30:00')), true)
  assert.equal(nightOut(new Date('2026-11-28T18:30:00')), false)
  const open = p('Open', { status: 'Want to try' })
  const tagged = p('Bar', { status: 'Want to try', tags: ['Late night'] })
  const shut = p('Shut', { status: 'Want to try' })
  const picks = lateNightPicks([open, tagged, shut], (x: any) => (x.name === 'Open' ? true : x.name === 'Shut' ? false : null))
  assert.deepEqual(picks.map((x: any) => x.name), ['Open', 'Bar'])
  const fav = favouritesOf([p('A', { place_ratings: [{ user_id: 'm', score: 3, points: 60 }] }), p('B', { place_ratings: [{ user_id: 'm', score: 5, points: 98 }] })], 'm')
  assert.deepEqual(fav.map((x: any) => x.name), ['B', 'A'])
})
