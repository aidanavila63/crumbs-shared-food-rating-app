// Round 158: team permissions.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AREA_IDS, areasText, canDo, cleanAreas, PAGE_AREA } from '../lib/team.ts'

test('areas are cleaned like the database does', () => {
  assert.equal(cleanAreas(null), null)
  assert.deepEqual(cleanAreas(['wait', 'menu', 'nope', 'menu']), ['menu', 'wait'])
  assert.equal(cleanAreas([...AREA_IDS]), null)
  assert.deepEqual(cleanAreas([]), [])
})

test('what someone can open', () => {
  assert.equal(canDo(null, 'team'), true)
  assert.equal(canDo(['menu'], 'menu'), true)
  assert.equal(canDo(['menu'], 'wait'), false)
  assert.equal(canDo(['menu'], undefined), true)
  assert.equal(areasText(null), 'Everything')
  assert.equal(areasText(['wait', 'menu']), 'Menu · Live wait')
})

test('every page area is a real area', () => {
  for (const area of Object.values(PAGE_AREA)) assert.ok(AREA_IDS.includes(area))
})
