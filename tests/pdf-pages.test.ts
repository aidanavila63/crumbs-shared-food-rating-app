import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AREA, pageBreaks } from '../lib/pdf-pages.ts'

test('the printable area is letter paper less the margins', () => {
  assert.equal(AREA.width, 749)
  assert.equal(AREA.height, 989)
})

test('a short menu is one page', () => {
  assert.deepEqual(pageBreaks(500, 1000, []), [500])
})

test('pages end between dishes, not through one', () => {
  // dishes 0-300, 300-600, 600-900, 900-1200
  const dishes: [number, number][] = [[0, 300], [300, 600], [600, 900], [900, 1200]]
  assert.deepEqual(pageBreaks(1200, 1000, dishes), [900, 1200])
})

test('with nowhere to break, the page is cut at its full height', () => {
  assert.deepEqual(pageBreaks(2500, 1000, [[0, 2500]]), [1000, 2000, 2500])
})
