import test from 'node:test'
import assert from 'node:assert/strict'
import { birthdayValue, comingBirthdays, daysUntil } from '../lib/birthday.ts'

test('birthdayValue checks the day exists', () => {
  assert.equal(birthdayValue(2, 29), '02-29')
  assert.equal(birthdayValue(4, 31), null)
  assert.equal(birthdayValue(12, 3), '12-03')
})

test('daysUntil and coming birthdays', () => {
  const today = new Date(2026, 10, 28)
  assert.equal(daysUntil('11-28', today), 0)
  assert.equal(daysUntil('11-29', today), 1)
  assert.equal(daysUntil('11-27', today), 364)
  assert.equal(daysUntil('02-29', new Date(2027, 1, 27)), 1)
  const list = comingBirthdays([{ id: 'me', birthday: '11-28' }, { id: 'maya', birthday: '11-30' }, { id: 'sam', birthday: '12-25' }], 'me', today)
  assert.deepEqual(list.map((x) => [x.member.id, x.days]), [['maya', 2]])
})
