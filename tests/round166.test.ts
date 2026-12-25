import { test } from 'node:test'
import assert from 'node:assert/strict'

const store = new Map<string, string>()
;(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
}

test('resume: kept until too old, null forgets it', async () => {
  const { keep, kept } = await import('../lib/resume.ts')
  keep('meal-1', { name: 'Cookies' })
  assert.deepEqual(kept('meal-1', 1000), { name: 'Cookies' })
  assert.equal(kept('meal-1', 1000, Date.now() + 5000), null)
  assert.equal(store.size, 0)
  keep('meal-1', 'x')
  keep('meal-1', null)
  assert.equal(kept('meal-1', 1000), null)
  store.set('crumbs-resume-bad', 'not json')
  assert.equal(kept('bad', 1000), null)
})

test('restarts: tells the phone stopping Crumbs from ordinary opens', async () => {
  const { howItEnded, SOON, SOON_AWAY } = await import('../lib/restarts.ts')
  const last = { at: 1000, doing: 'Home, editing a recipe', hidden: false, left: false, build: 'a' }
  assert.equal(howItEnded(null, 2000), null)
  assert.equal(howItEnded(last, 5000)?.why, 'screen')
  assert.equal(howItEnded(last, 1000 + SOON + 1), null)
  assert.equal(howItEnded({ ...last, hidden: true }, 1000 + SOON + 1)?.why, 'away')
  assert.equal(howItEnded({ ...last, hidden: true, left: true }, 1000 + SOON_AWAY + 1), null)
  assert.equal(howItEnded({ ...last, left: true, reload: 'update' }, 2000)?.why, 'app')
  assert.equal(howItEnded({ ...last, left: true }, 2000, 'reload')?.why, 'page')
  assert.equal(howItEnded({ ...last, left: true }, 2000, 'back_forward'), null)
})

test('drafts: lists the recipes with something unsaved, skipping old ones', async () => {
  const { keptUnder } = await import('../lib/resume.ts')
  const now = Date.now()
  const real = (globalThis as any).localStorage
  const rows: Record<string, string> = {
    'crumbs-resume-meal-a': JSON.stringify({ at: now, value: { name: 'x' } }),
    'crumbs-resume-meal-b': JSON.stringify({ at: now - 5000, value: { name: 'y' } }),
    'crumbs-resume-note-a': JSON.stringify({ at: now, value: 'hi' }),
  }
  const fake = { getItem: (k: string) => rows[k] ?? null, removeItem: (k: string) => void delete rows[k] }
  ;(globalThis as any).localStorage = Object.assign(Object.create(fake), rows)
  assert.deepEqual(keptUnder('meal-', 1000), ['a'])
  ;(globalThis as any).localStorage = real
})
