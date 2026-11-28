import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanQuestion, sortQuestions, wishOrder } from '../lib/asks.ts'

test('cleanQuestion trims and rejects tiny ones', () => {
  assert.equal(cleanQuestion('  dog   friendly patio? '), 'dog friendly patio?')
  assert.equal(cleanQuestion('ok'), null)
})

test('sortQuestions puts owner-answered first and owner answer on top', () => {
  const a = (id: string, by_owner: boolean, at: string) => ({ id, body: id, by_owner, user_id: null, created_at: at })
  const list = sortQuestions([
    { id: 'new', body: 'x', user_id: null, created_at: '2026-11-20', restaurant_answers: [] },
    { id: 'old', body: 'y', user_id: null, created_at: '2026-11-01', restaurant_answers: [a('m', false, '1'), a('o', true, '2')] },
  ])
  assert.deepEqual(list.map((q) => q.id), ['old', 'new'])
  assert.equal(list[0].restaurant_answers[0].id, 'o')
})

test('wishOrder sorts biggest first', () => {
  assert.deepEqual(wishOrder({ vegan: 3, kids: 7 }).map(([w]) => w), ['kids', 'vegan'])
})
