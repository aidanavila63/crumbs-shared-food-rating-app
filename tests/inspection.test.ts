import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  inToronto,
  inspectionLine,
  latestInspection,
  normName,
  sameEstablishment,
  streetKey,
} from '../lib/inspection.ts'

// Rows shaped like the City of Toronto's DineSafe dataset (one row per infraction).
const rows = [
  { 'Establishment ID': '101', 'Establishment Name': 'HANA RAMEN', 'Establishment Address': '1000 QUEEN ST W', 'Establishment Status': 'Pass', 'Inspection Date': '2026-03-02', Severity: 'M - Minor' },
  { 'Establishment ID': '101', 'Establishment Name': 'HANA RAMEN', 'Establishment Address': '1000 QUEEN ST W', 'Establishment Status': 'Conditional Pass', 'Inspection Date': '2026-09-20', Severity: 'S - Significant' },
  { 'Establishment ID': '101', 'Establishment Name': 'HANA RAMEN', 'Establishment Address': '1000 QUEEN ST W', 'Establishment Status': 'Conditional Pass', 'Inspection Date': '2026-09-20', Severity: 'M - Minor' },
  { 'Establishment ID': '101', 'Establishment Name': 'HANA RAMEN', 'Establishment Address': '1000 QUEEN ST W', 'Establishment Status': 'Pass', 'Inspection Date': '2026-10-14', Severity: '' },
  { 'Establishment ID': '202', 'Establishment Name': 'HANA RAMEN', 'Establishment Address': '55 DUNDAS ST E', 'Establishment Status': 'Closed', 'Inspection Date': '2026-11-01', Severity: 'C - Crucial' },
]

test('names and streets are compared loosely', () => {
  assert.equal(normName('The Hana Ramen Restaurant'), 'hana ramen')
  assert.equal(normName('Café Crêpe & Co.'), 'crepe')
  assert.deepEqual(streetKey('1000 Queen St W, Toronto, ON M6J 1H1'), { number: '1000', street: 'queen' })
  assert.deepEqual(streetKey('Unit 4 55 Dundas St E'), { number: '55', street: 'dundas' })
  assert.equal(streetKey('Queen St W'), null)
})

test('a place matches only at its own street number and street', () => {
  assert.equal(sameEstablishment(rows[0], 'Hana Ramen', '1000 Queen St W, Toronto'), true)
  assert.equal(sameEstablishment(rows[4], 'Hana Ramen', '1000 Queen St W, Toronto'), false)
  assert.equal(sameEstablishment(rows[0], 'Hana', '1000 Queen St W, Toronto'), true)
  assert.equal(sameEstablishment(rows[0], 'Sushi Place', '1000 Queen St W, Toronto'), false)
})

test('the latest inspection wins, with its infractions counted', () => {
  assert.deepEqual(latestInspection(rows, 'Hana Ramen', '1000 Queen St W, Toronto'), {
    status: 'Pass',
    date: '2026-10-14',
    infractions: 0,
  })
  const older = rows.slice(0, 3)
  assert.deepEqual(latestInspection(older, 'Hana Ramen', '1000 Queen St W'), {
    status: 'Conditional Pass',
    date: '2026-09-20',
    infractions: 2,
  })
  assert.equal(latestInspection(rows, 'Hana Ramen', '9 Nowhere Rd'), null)
})

test('field names in other spellings still work', () => {
  const snake = [{ establishment_id: 1, establishment_name: 'Baan Thai', establishment_address: '12 Main St', establishment_status: 'PASS', inspection_date: '2026-05-05T00:00:00' }]
  assert.deepEqual(latestInspection(snake, 'Baan Thai', '12 Main Street, Toronto'), {
    status: 'Pass',
    date: '2026-05-05',
    infractions: 0,
  })
})

test('Toronto only, and a readable line', () => {
  assert.equal(inToronto(43.65, -79.38), true)
  assert.equal(inToronto(45.42, -75.69), false)
  assert.equal(inToronto(null, -79.38), false)
  assert.match(inspectionLine({ status: 'Pass', date: '2026-10-14', infractions: 0 }), /^Passed · Oct 14, 2026$/)
})
