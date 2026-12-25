import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startWorker } from './sw-harness.ts'
import { notInstalled, same, steady } from '../lib/steady.ts'
import { ONCE_PER, OPENING, updateAction } from '../lib/update-policy.ts'
import { savedUser } from '../lib/offline-drafts.ts'

const page = (build: string) =>
  `<script src="/_next/static/chunks/${build}.js"></script><link href="/_next/static/media/font.woff2">${build}`
const online = (build: string) => async (path: string) =>
  path.startsWith('/_next/') ? new Response(`file ${path}`) : new Response(page(build))
const offline = async (): Promise<Response> => {
  throw new TypeError('Failed to fetch')
}
const later = <T>(ms: number, value: () => Promise<T>) => new Promise<T>((r) => setTimeout(() => r(value()), ms))

test('steady: unchanged rows and lists keep their identity', () => {
  const a = [{ id: '1', n: [1, { x: 2 }] }, { id: '2', n: [] }]
  assert.equal(steady(a, structuredClone(a)), a)
  const next = structuredClone(a)
  next[1].n = [5] as any
  const b = steady(a, next)
  assert.notEqual(b, a)
  assert.equal(b[0], a[0])
  assert.deepEqual(b[1], { id: '2', n: [5] })
  assert.equal(steady(a, [a[1], a[0]])[0], a[1])
  assert.equal(steady(a, [structuredClone(a[0])]).length, 1)
  assert.equal(same({ a: undefined }, { b: undefined }), false)
  assert.equal(same({ b: 1, a: null }, { a: null, b: 1 }), true)
  assert.equal(same([], {}), false)
})

test('a failed request is not a missing table', () => {
  assert.equal(notInstalled({ code: '42P01' }), true)
  assert.equal(notInstalled({ code: 'PGRST202' }), true)
  assert.equal(notInstalled({ message: 'relation "x" does not exist' }), true)
  assert.equal(notInstalled({ code: '57014', message: 'canceling statement due to statement timeout' }), false)
  assert.equal(notInstalled({ message: 'TypeError: Load failed' }), false)
  assert.equal(notInstalled(null), false)
})

test('a new version reloads the app only while it is opening', () => {
  const opening = { live: 'b', mine: 'a', sinceOpen: 1000, touched: false, leftSinceOpen: false, sinceAuto: 1e12 }
  assert.equal(updateAction(opening), 'reload')
  assert.equal(updateAction({ ...opening, touched: true }), 'offer')
  assert.equal(updateAction({ ...opening, leftSinceOpen: true }), 'offer')
  assert.equal(updateAction({ ...opening, sinceOpen: OPENING }), 'offer')
  assert.equal(updateAction({ ...opening, sinceAuto: ONCE_PER }), 'offer')
  assert.equal(updateAction({ ...opening, live: 'a' }), 'none')
  assert.equal(updateAction({ ...opening, live: null }), 'none')
  assert.equal(updateAction({ ...opening, mine: 'local' }), 'none')
})

test('savedUser reads the phone, never the network', async () => {
  const from = (kept: any) => ({ auth: { storageKey: 'k', storage: { getItem: async () => kept } } })
  assert.equal((await savedUser(from(JSON.stringify({ user: { id: 'u' } })))).id, 'u')
  assert.equal(await savedUser(from(null)), null)
  assert.equal(await savedUser(from('not json')), null)
  assert.equal(await savedUser({}), null)
})

test('sw: opening saves the page and its files, then opens with no signal', async () => {
  const w = startWorker()
  w.world.network = online('v1')
  const first = await w.open()
  assert.match(await first.response!.text(), /v1/)
  assert.ok(first.kept > 0, 'the save is part of the event')
  await first.settle()
  w.world.network = offline
  assert.match(await (await w.open()).response!.text(), /v1/)
  assert.equal(await (await w.file('/_next/static/chunks/v1.js')).response!.text(), 'file /_next/static/chunks/v1.js')
  assert.ok(await w.saved('/_next/static/media/font.woff2'))
})

test('sw: a slow open shows the saved copy, then saves the new one and says so', async () => {
  const w = startWorker()
  w.world.network = online('v1')
  await (await w.open()).settle()
  w.client()
  w.world.network = (path) => (path === '/' ? later(40, () => online('v2')(path)) : online('v2')(path))
  const slow = await w.open()
  assert.match(await slow.response!.text(), /v1/)
  await slow.settle()
  assert.match((await w.saved())!, /v2/)
  assert.deepEqual(w.messages, [{ type: 'crumbs-fresh' }])
  // asked for the newest version: never the saved copy
  assert.match(await (await w.open('/?update=1')).response!.text(), /v2/)
})

test('sw: the saved copy is only replaced once its files are here; never by the landing page', async () => {
  const w = startWorker()
  w.world.network = online('v1')
  await (await w.open()).settle()
  w.world.network = async (path) => (path.startsWith('/_next/') ? new Response('', { status: 500 }) : new Response(page('v2')))
  await (await w.open()).settle()
  assert.match((await w.saved())!, /v1/)
  w.world.network = async () => new Response('landing', { headers: { 'x-crumbs-page': 'landing' } })
  await (await w.send('message', { data: { type: 'crumbs-save' } })).settle()
  assert.match((await w.saved())!, /v1/)
  w.world.network = online('v3')
  await (await w.send('message', { data: { type: 'crumbs-save' } })).settle()
  assert.match((await w.saved())!, /v3/)
})

test('sw: clearing out old build files keeps the ones the saved copy needs', async () => {
  const w = startWorker()
  w.world.network = online('v1')
  await (await w.open()).settle()
  const store = w.stores.get('crumbs-static-v1')!
  for (let i = 0; i < 320; i++) store.set(`https://crumbs.test/_next/static/old${i}.js`, new Response('x'))
  await (await w.file('/_next/static/chunks/new.js')).settle()
  assert.equal(store.size, 300)
  assert.ok(store.has('https://crumbs.test/_next/static/chunks/v1.js'))
  assert.ok(store.has('https://crumbs.test/_next/static/chunks/new.js'))
  assert.ok(!store.has('https://crumbs.test/_next/static/old0.js'))
})

test('sw: a tapped notification shows its place in the open app without reloading it', async () => {
  const id = '11111111-1111-4111-8111-111111111111'
  const tap = (w: ReturnType<typeof startWorker>, tag: string) =>
    w.send('notificationclick', { action: '', notification: { tag, data: { tag, act: null }, close() {} } })
  const w = startWorker()
  const app = w.client('/')
  await (await tap(w, `crumbs-${id}`)).settle()
  assert.deepEqual([app.focused, app.went.length, w.messages], [1, 0, [{ type: 'crumbs-open', place: id }]])
  const other = startWorker()
  const menu = other.client('/r/toronto/pho')
  await (await tap(other, `crumbs-${id}`)).settle()
  assert.deepEqual(menu.went, [`/?place=${id}`])
  const none = startWorker()
  await (await tap(none, 'x')).settle()
  assert.deepEqual(none.world.opened, ['/'])
})
