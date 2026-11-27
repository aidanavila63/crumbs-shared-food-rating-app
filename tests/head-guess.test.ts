import { test } from 'node:test'
import assert from 'node:assert/strict'
import { headGuess } from '../lib/value.ts'

const visit = (spend: number, people?: number) => ({ id: 'v', place_id: 'p', visited_on: '2026-11-01', spend, people })
const place = (id: string, price_level: number | null, visits: ReturnType<typeof visit>[] = []) =>
  ({ id, price_level, place_visits: visits }) as any

test('a place you have been to uses its own visits', () => {
  assert.equal(headGuess(place('a', 2, [visit(60, 2), visit(90, 3)]), []), 30)
})

test('a new place uses what you paid at places with the same $ level', () => {
  const all = [place('b', 2, [visit(40)]), place('c', 2, [visit(50)]), place('d', 3, [visit(200)]), place('e', 2, [visit(70)])]
  assert.equal(headGuess(place('new', 2), all), 25)
  assert.equal(headGuess(place('new', 3), all), null) // only one $$$ place
  assert.equal(headGuess(place('new', null), all), null)
})
