import test from 'node:test'
import assert from 'node:assert/strict'
import { nearbyFood, newOnes, niceName, notSaved } from '../lib/new-nearby.ts'

const row = (id: string, name: string, type: string, lat: number, lng: number, date: string) => ({
  'Establishment ID': id,
  'Establishment Name': name,
  'Establishment Type': type,
  'Establishment Address': '1 Queen St W',
  Latitude: String(lat),
  Longitude: String(lng),
  'Inspection Date': date,
})

test('nearby food places from recent inspections, nearest first', () => {
  const rows = [
    row('1', 'NEW RAMEN', 'Restaurant', 43.6505, -79.3805, '2026-11-01'),
    row('2', 'FAR PIZZA', 'Restaurant', 43.75, -79.2, '2026-11-01'),
    row('3', 'CORNER STORE', 'Convenience Store', 43.6501, -79.3801, '2026-11-01'),
    row('4', 'OLD DINER', 'Restaurant', 43.6502, -79.3802, '2026-11-02'),
  ]
  const near = nearbyFood(rows, [{ lat: 43.65, lng: -79.38 }], 2)
  assert.deepEqual(near.map((n) => n.id), ['4', '1'])
  const history = [...rows, row('4', 'OLD DINER', 'Restaurant', 43.6502, -79.3802, '2025-03-10')]
  const fresh = newOnes(near, history, '2026-11-28')
  assert.deepEqual(fresh.map((n) => n.id), ['1'])
  assert.equal(fresh[0].firstSeen, '2026-11-01')
  assert.equal(notSaved(fresh, [{ name: 'New Ramen' }]).length, 0)
  assert.equal(niceName('NEW RAMEN'), 'New Ramen')
})
