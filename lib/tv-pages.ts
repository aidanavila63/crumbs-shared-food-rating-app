// #392 (Round 157): a TV menu's dishes split into pages of three columns, so a long menu turns
// pages on the TV instead of shrinking.
import type { MenuItemView, MenuSectionView } from './menu-design.ts'

export const PER_COLUMN = 15 // rows that fit in a column (a category title counts as two)

export type Column = { section: MenuSectionView; items: MenuItemView[]; more: boolean }[]

/** Sections into columns of about PER_COLUMN rows, three columns to a page. */
export function tvPages(sections: MenuSectionView[]): Column[][] {
  const columns: Column[] = []
  let col: Column = []
  let used = 0
  const flush = () => {
    if (col.length) columns.push(col)
    col = []
    used = 0
  }
  for (const section of sections) {
    let i = 0
    let first = true
    while (i < section.items.length) {
      // a title with no room for at least one dish under it starts the next column
      if (used + 3 > PER_COLUMN) flush()
      used += 2
      const take: MenuItemView[] = []
      while (i < section.items.length) {
        const h = section.items[i].description ? 1.5 : 1
        if (take.length && used + h > PER_COLUMN) break
        take.push(section.items[i])
        used += h
        i++
      }
      col.push({ section, items: take, more: !first })
      first = false
      if (i < section.items.length) flush()
    }
  }
  flush()
  const pages: Column[][] = []
  for (let i = 0; i < columns.length; i += 3) pages.push(columns.slice(i, i + 3))
  return pages
}
