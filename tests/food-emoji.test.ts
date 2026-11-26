import { test } from 'node:test'
import assert from 'node:assert/strict'
import { foodEmoji } from '../lib/food-emoji.ts'

test('a dish kind wins over the cuisine', () => {
  assert.equal(foodEmoji('Japanese', 'Hana Ramen'), '🍜')
  assert.equal(foodEmoji('Mexican', 'Taquería Sol'), '🌮')
  assert.equal(foodEmoji(null, 'Pizzeria Libretto margherita pizza'), '🍕')
})

test('cuisines and kinds of place', () => {
  assert.equal(foodEmoji('Thai', 'Baan Thai'), '🍜')
  assert.equal(foodEmoji('Indian', 'Saffron Table'), '🍛')
  assert.equal(foodEmoji('Italian', 'Nonna'), '🍝')
  assert.equal(foodEmoji(null, 'Corner Bakery'), '🥐')
  assert.equal(foodEmoji('Cafe', 'Early Bird'), '☕')
})

test('nothing to go on gives a plate', () => {
  assert.equal(foodEmoji(), '🍽️')
  assert.equal(foodEmoji(null, 'Chez Nous Mystery'), '🍽️')
})
