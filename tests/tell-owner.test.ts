import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ownerMessage } from '../lib/tell-owner.ts'

test('the owner message shows numbers only with 3+ groups', () => {
  const base = { name: 'Hana Ramen', city: 'toronto', slug: 'hana-ramen' }
  const many = ownerMessage({ ...base, rating: { avg: 4.46, groups: 7 } as any }, 'https://c.app')
  assert.match(many, /7 groups have rated it, 4\.5 out of 5/)
  assert.match(many, /https:\/\/c\.app\/r\/toronto\/hana-ramen$/)
  const few = ownerMessage({ ...base, rating: { avg: 5, groups: 2 } as any }, 'https://c.app')
  assert.doesNotMatch(few, /groups have rated/)
})
