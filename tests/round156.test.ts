// Round 156: "of the day", the New label, coming soon and allergens on the table menu.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildTableMenu, daysBefore, type MenuSource } from '../lib/table-menu-data.ts'
import { allergenFit, cleanSetting } from '../lib/allergens.ts'

const base = (design: Record<string, unknown>, keep = false): MenuSource => ({
  name: 'R',
  menu: [
    { name: 'Soup A', price: 8, course: 'starter', dietary: null, description: null },
    { name: 'Soup B', price: 8, course: 'starter', dietary: null, description: null },
    { name: 'Waffle', price: 9, course: 'dessert', dietary: null, description: null },
  ],
  menu_design: { v: 2, ...design },
  menu_sections: [{ id: 's', name: 'Soup of the day', name_local: null, menu_name: null, display: { effect: 'daily', keep } }],
  menu_items: [
    { id: 'a', name: 'Soup A', section: 's', position: 0, prices: null, sold_out_on: null, badges: null, swatch: null, name_local: null, spice: null, pairs_with: null, photo_path: null, daily_on: '2026-11-29', allergens: ['Milk'], added: '2026-11-20' },
    { id: 'b', name: 'Soup B', section: 's', position: 1, prices: null, sold_out_on: null, badges: null, swatch: null, name_local: null, spice: null, pairs_with: null, photo_path: null, daily_on: '2026-11-28', allergens: null, added: '2026-01-01' },
    { id: 'c', name: 'Waffle', section: null, position: null, prices: null, sold_out_on: null, badges: null, swatch: null, name_local: null, spice: null, pairs_with: null, photo_path: null, coming_soon: true, allergens: [], added: '2026-11-01' },
  ],
})
const names = (src: MenuSource) => buildTableMenu(src, { today: '2026-11-29' }).data.sections.flatMap((s) => s.items.map((i) => i.name))

test('of the day: only today\'s picks, or every pick when the category keeps them', () => {
  assert.deepEqual(names(base({})).filter((n) => n.startsWith('Soup')), ['Soup A'])
  assert.deepEqual(names(base({}, true)).filter((n) => n.startsWith('Soup')), ['Soup A', 'Soup B'])
})

test('menu options are off until the owner turns them on', () => {
  const off = buildTableMenu(base({}), { today: '2026-11-29' })
  const all = off.data.sections.flatMap((s) => s.items)
  assert.ok(all.every((i) => !i.comingSoon && i.allergens === null && !i.badges?.includes('New')))
  assert.equal(off.allergens, false)
  const on = buildTableMenu(base({ allergens: true, coming: true, auto_new: true }), { today: '2026-11-29' })
  const items = on.data.sections.flatMap((s) => s.items)
  const by = (n: string) => items.find((i) => i.name === n)!
  assert.deepEqual(by('Soup A').badges, ['New'])
  assert.equal(by('Waffle').badges?.includes('New'), true)
  assert.equal(by('Waffle').comingSoon, true)
  assert.deepEqual(by('Waffle').allergens, [])
  assert.equal(on.allergens, true)
})

test('allergens for a diner', () => {
  assert.equal(allergenFit(['Milk'], ['Milk', 'Eggs']), 'clash')
  assert.equal(allergenFit([], ['Milk']), 'ok')
  assert.equal(allergenFit(null, ['Milk']), 'unknown')
  assert.deepEqual(cleanSetting({ on: true, avoid: ['Milk', 'Pollen', 'Eggs'] }), { on: true, avoid: ['Milk', 'Eggs'] })
  assert.deepEqual(cleanSetting('nope'), { on: false, avoid: [] })
  assert.equal(daysBefore('2026-03-01', 1), '2026-02-28')
})
