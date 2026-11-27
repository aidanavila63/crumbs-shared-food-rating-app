import { test } from 'node:test'
import assert from 'node:assert/strict'
import { standalone } from '../lib/story-card.ts'

test('an inline SVG gets its namespace and size from the viewBox', () => {
  const out = standalone('<svg viewBox="0 0 360 170" aria-hidden="true"><rect/></svg>')
  assert.match(out, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="1440" height="680" viewBox/)
})
