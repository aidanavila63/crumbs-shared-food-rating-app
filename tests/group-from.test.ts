import test from 'node:test'
import assert from 'node:assert/strict'

const store = new Map<string, string>()
;(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
}

test('the bring-a-group link is kept a week', async () => {
  const { bringGroupLink, groupFrom, rememberGroupFrom } = await import('../lib/group-from.ts')
  const id = '6f1e2d3c-1234-4abc-9def-0123456789ab'
  assert.equal(bringGroupLink('https://x.app', id), `https://x.app/welcome?from=${id}`)
  rememberGroupFrom('not-an-id', 0)
  assert.equal(groupFrom(1), null)
  rememberGroupFrom(id, 0)
  assert.equal(groupFrom(1000), id)
  assert.equal(groupFrom(8 * 864e5), null)
})
