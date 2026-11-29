// Round 157: set menus, TV menus and their pages.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeDisplay, type MenuSectionView } from '../lib/menu-design.ts'
import { buildTableMenu, tableMenus, type MenuSource } from '../lib/table-menu-data.ts'
import { PER_COLUMN, tvPages } from '../lib/tv-pages.ts'

test('a set menu keeps one price for the set', () => {
  assert.equal(normalizeDisplay({ effect: 'set', price: 45.555 }).price, 45.56)
  assert.equal(normalizeDisplay({ effect: 'set', price: -1 }).price, null)
  assert.equal(normalizeDisplay({ effect: 'set', price: '45' }).price, null)
})

test('a set menu’s dishes carry their course', () => {
  const src: MenuSource = {
    name: 'R',
    menu: [
      { name: 'Salad', price: null, course: 'starter', dietary: null, description: null },
      { name: 'Steak', price: 6, course: 'main', dietary: null, description: null },
    ],
    menu_sections: [{ id: 's', name: 'Prix fixe', name_local: null, menu_name: null, display: { effect: 'set', price: 45 } }],
    menu_items: [
      { id: 'a', name: 'Salad', section: 's', position: 0, prices: null, sold_out_on: null, badges: null, swatch: null, name_local: null, spice: null, pairs_with: null, photo_path: null },
      { id: 'b', name: 'Steak', section: 's', position: 1, prices: null, sold_out_on: null, badges: null, swatch: null, name_local: null, spice: null, pairs_with: null, photo_path: null },
    ],
  }
  const sec = buildTableMenu(src, { today: '2026-11-29' }).data.sections[0]
  assert.equal(sec.display.price, 45)
  assert.deepEqual(sec.items.map((i) => i.course), ['starter', 'main'])
})

test('a TV menu is marked so diners’ lists can leave it out', () => {
  const tabs = tableMenus({
    menu: [],
    menus: [
      { id: 'b', name: 'Brunch', days: null, start: null, end: null, season: 'always', from: null, to: null },
      { id: 't', name: 'TV menu', days: null, start: null, end: null, season: 'always', from: null, to: null, format: 'tv' },
    ],
  })
  assert.deepEqual(tabs.filter((t) => t.def?.format !== 'tv').map((t) => t.name), ['Menu', 'Brunch'])
})

test('TV pages: columns never overflow, long categories carry on', () => {
  const item = (n: number, description: string | null = null) => ({ id: String(n), name: `Dish ${n}`, description, prices: [10] }) as unknown as MenuSectionView['items'][number]
  const section = (id: string, n: number, desc = false): MenuSectionView =>
    ({ id, name: id, display: normalizeDisplay(null), items: Array.from({ length: n }, (_, i) => item(i, desc ? 'with a line' : null)) })
  const pages = tvPages([section('A', 30), section('B', 9, true), section('C', 2)])
  const columns = pages.flat()
  for (const col of columns) {
    const rows = col.reduce((n, c) => n + 2 + c.items.reduce((m, i) => m + (i.description ? 1.5 : 1), 0), 0)
    assert.ok(rows <= PER_COLUMN, `column has ${rows} rows`)
  }
  assert.equal(columns.flat().reduce((n, c) => n + c.items.length, 0), 41)
  assert.ok(columns.flat().some((c) => c.section.id === 'A' && c.more))
  assert.ok(pages.every((p) => p.length <= 3))
  assert.deepEqual(tvPages([]), [])
})
