import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blockedInTry, isDemo, memoryStorage } from '../lib/demo.ts'

const origin = 'https://crumbs.example'

test('the sample group blocks Crumbs’ own API and nothing else', () => {
  assert.equal(blockedInTry('/api/notify', origin), true)
  assert.equal(blockedInTry(new URL('/api/osm/search?q=x', origin), origin), true)
  assert.equal(blockedInTry({ url: `${origin}/api/photos` }, origin), true)
  assert.equal(blockedInTry('/apis', origin), false)
  assert.equal(blockedInTry('/r/toronto/hana', origin), false)
  assert.equal(blockedInTry('https://tile.openstreetmap.org/1/1/1.png', origin), false)
  assert.equal(blockedInTry('https://other.example/api/x', origin), false)
  assert.equal(blockedInTry(undefined, origin), false)
})

test('the sample group’s storage starts as a copy and never writes back', () => {
  const real = memoryStorage()
  real.setItem('crumbs:theme', 'dark')
  const copy = memoryStorage(real)
  assert.equal(copy.getItem('crumbs:theme'), 'dark')
  copy.setItem('crumbs:theme', 'light')
  copy.setItem('crumbs:group', 'demo-group')
  assert.equal(real.getItem('crumbs:theme'), 'dark')
  assert.equal(real.getItem('crumbs:group'), null)
  assert.equal(copy.length, 2)
  copy.removeItem('crumbs:group')
  assert.equal(copy.key(1), null)
})

test('outside a browser it is demo only in a demo build', () => {
  assert.equal(isDemo(), process.env.NEXT_PUBLIC_DEMO_MODE === 'true')
})
