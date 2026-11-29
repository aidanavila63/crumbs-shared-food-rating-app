import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanLink, orderLabel, readNow, waitlistLabel } from '../lib/restaurant-now.ts'

test('links are https web addresses, with https added when left off', () => {
  assert.equal(cleanLink('ubereats.com/store/x'), 'https://ubereats.com/store/x')
  assert.equal(cleanLink(' https://yelp.ca/waitlist/abc '), 'https://yelp.ca/waitlist/abc')
  assert.equal(cleanLink('http://example.com'), null)
  assert.equal(cleanLink('javascript:alert(1)'), null)
  assert.equal(cleanLink('not a link'), null)
  assert.equal(cleanLink(''), null)
})

test('what the database sends is read safely', () => {
  const now = readNow({
    wait: { status: '15', until: '2026-11-29T20:00:00Z' },
    patio: true,
    links: { order: [{ kind: 'ubereats', url: 'https://u.example' }, { kind: 'doordash', url: 'javascript:x' }], waitlist: { kind: 'yelp', url: 'https://y.example' } },
    gallery: ['r/1.jpg', 3, 'r/2.jpg'],
  })
  assert.equal(now.patio, true)
  assert.deepEqual(now.links?.order, [{ kind: 'ubereats', url: 'https://u.example' }])
  assert.equal(now.links?.waitlist?.kind, 'yelp')
  assert.deepEqual(now.gallery, ['r/1.jpg', 'r/2.jpg'])
  assert.deepEqual(readNow(null), { wait: null, patio: false, links: null, gallery: [] })
})

test('button names', () => {
  assert.equal(orderLabel('skip'), 'SkipTheDishes')
  assert.equal(orderLabel('own'), 'Order online')
  assert.equal(waitlistLabel('opentable'), 'OpenTable')
  assert.equal(waitlistLabel('other'), '')
})
