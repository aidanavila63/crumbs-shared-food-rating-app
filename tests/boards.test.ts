import test from 'node:test'
import assert from 'node:assert/strict'
import { groupBoards, rankMoves } from '../lib/boards.ts'

const dish = (id: string, name: string, points: number) => ({ id, name, dish_ratings: [{ user_id: 'a', score: 4, points }] })
const place = (id: string, cuisine: string, score: number, dishes: any[] = []): any => ({
  id,
  name: id,
  cuisine,
  place_ratings: [{ user_id: 'a', score, points: score * 20 }],
  dishes,
})

test('groupBoards makes food and cuisine boards, best first', () => {
  const boards = groupBoards([
    place('Hana', 'Japanese', 5, [dish('1', 'Tonkotsu ramen', 90)]),
    place('Kinton', 'Japanese', 4, [dish('2', 'Spicy ramen', 95)]),
    place('Burger Bar', 'American', 3, [dish('3', 'Smash burger', 80)]),
  ])
  const ramen = boards.find((b) => b.id === 'food:ramen')!
  assert.deepEqual(ramen.rows.map((r) => r.title), ['Spicy ramen', 'Tonkotsu ramen'])
  assert.equal(ramen.rows[0].score, 4.75)
  const japanese = boards.find((b) => b.id === 'cuisine:japanese')!
  assert.deepEqual(japanese.rows.map((r) => r.title), ['Hana', 'Kinton'])
  assert.equal(boards.some((b) => b.id === 'food:burger'), false)
})

test('rankMoves reports climbs, drops and new entries', () => {
  assert.deepEqual(rankMoves(['a', 'b', 'c'], ['b', 'a', 'd']), { b: 1, a: -1, d: 'new' })
  assert.deepEqual(rankMoves(null, ['a']), {})
})
