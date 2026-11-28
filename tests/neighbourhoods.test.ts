import test from 'node:test'
import assert from 'node:assert/strict'
import { hoodPaths, hoodsFor, hoodsFromGeoJson, thin } from '../lib/neighbourhoods.ts'

const square = (x: number, y: number, s: number) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]
const fc = {
  features: [
    { properties: { AREA_NAME: 'Annex (95)', AREA_SHORT_CODE: '95' }, geometry: { type: 'Polygon', coordinates: [square(-79.41, 43.66, 0.02)] } },
    { properties: { AREA_NAME: 'Kensington-Chinatown (78)', AREA_SHORT_CODE: '78' }, geometry: { type: 'MultiPolygon', coordinates: [[square(-79.40, 43.64, 0.01)]] } },
  ],
}

test('hoods from the City GeoJSON, and which one a place is in', () => {
  const hoods = hoodsFromGeoJson(fc)
  assert.deepEqual(hoods.map((h) => h.name), ['Annex', 'Kensington-Chinatown'])
  const where = hoodsFor(
    [
      { id: 'a', lat: 43.67, lng: -79.40 },
      { id: 'k', lat: 43.645, lng: -79.395 },
      { id: 'x', lat: 43.5, lng: -79.0 },
    ],
    hoods,
  )
  assert.deepEqual(where, { a: 'Annex', k: 'Kensington-Chinatown' })
  const { paths, h } = hoodPaths(hoods)
  assert.equal(paths.length, 2)
  assert.ok(h > 0 && paths[0].d.startsWith('M'))
})

test('thin keeps a closed ring', () => {
  const ring = thin([[0, 0], [0.00001, 0], [1, 0], [1, 1], [0, 1], [0, 0]] as any)
  assert.deepEqual(ring[0], ring[ring.length - 1])
  assert.ok(ring.length < 6)
})
