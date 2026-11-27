import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inPantry, tidyStaple } from '../lib/pantry.ts'

test('pantry staples match whole words, singular or plural', () => {
  const pantry = ['salt', 'olive oil', 'lime']
  assert.equal(inPantry('Extra virgin olive oil', pantry), 'olive oil')
  assert.equal(inPantry('salt', pantry), 'salt')
  assert.equal(inPantry('salted butter', pantry), null)
  assert.equal(inPantry('2 limes', pantry), 'lime')
  assert.equal(inPantry('oil', pantry), null)
  assert.equal(inPantry('Jalapeño', ['jalapeno']), 'jalapeno')
})

test('staples are kept tidy', () => {
  assert.equal(tidyStaple('  Olive Oil! '), 'olive oil')
})
