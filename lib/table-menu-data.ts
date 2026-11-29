// O15 v2 (Round 99): the table menu's content, built only from what the restaurant keeps in
// Crumbs — the owner's categories in their order (each with its own display), dishes with their
// size prices, sold out today, badges, diets, colour, local name, spice, "pairs with" and photo,
// the owner's posts as today's specials, and "Loved by N groups" from groups' own dish ratings.
// Dishes the owner hasn't put in a category are grouped by course, as before. Pure functions.
import {
  DIET_FILTERS, normalizeDesign, normalizeDisplay, type MenuItemView, type MenuSectionView, type MenuViewData, type SectionDisplay,
} from './menu-design.ts'

/** 'YYYY-MM-DD' n days earlier. */
export function daysBefore(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - n)
  return d.toISOString().slice(0, 10)
}

export type MealTime = 'breakfast' | 'lunch' | 'dinner' | 'late'

/** Round 103: a menu besides the main one, with its own days, hours and season. */
export type MenuDef = {
  id: string
  name: string
  /** 0 = Sunday … 6 = Saturday; null = every day */
  days: number[] | null
  /** 'HH:MM' (both or neither; end before start runs past midnight) */
  start: string | null
  end: string | null
  season: 'always' | 'yearly' | 'once'
  /** 'YYYY-MM-DD'; for 'yearly' only the month and day count */
  from: string | null
  to: string | null
  /** #392 (Round 157): 'tv' = shown on a TV from its own link, not in the list diners pick from */
  format?: 'table' | 'tv'
}

/** The table menu's extra data on an owner-verified page (Round 99, restaurant_menu_bits). */
export type MenuBits = {
  menu_design?: unknown
  menus?: MenuDef[] | null
  menu_sections?: { id: string; name: string; name_local: string | null; menu_name: string | null; menu_id?: string | null; display: unknown }[] | null
  menu_items?: {
    id: string
    name: string
    section: string | null
    position: number | null
    prices: number[] | null
    sold_out_on: string | null
    badges: string[] | null
    swatch: string | null
    name_local: string | null
    spice: number | null
    pairs_with: string | null
    photo_path: string | null
    dietary?: string[] | null
    menu_ids?: string[] | null
    /** Round 156 */
    daily_on?: string | null
    coming_soon?: boolean | null
    allergens?: string[] | null
    /** 'YYYY-MM-DD' the dish was added */
    added?: string | null
  }[] | null
}

type Dish = {
  name: string
  price: number | null
  course: string | null
  dietary: string[] | null
  description: string | null
  served?: string[] | null
  menu_name?: string | null
}

export type MenuSource = MenuBits & {
  name: string
  name_local?: string | null
  cuisine?: string | null
  menu: Dish[]
  posts?: { title: string; body: string | null }[]
  top_dishes?: { name: string; groups: number }[]
}

const COURSES: [string, string][] = [['starter', 'Starters'], ['main', 'Mains'], ['side', 'Sides'], ['dessert', 'Desserts'], ['drink', 'Drinks'], ['', 'More']]
const key = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9à-ÿ]+/g, ' ').trim()

/** Breakfast until 11, lunch until 4, dinner until 10, then late (Toronto clock minutes). */
export function mealAt(minutes: number): MealTime {
  if (minutes >= 300 && minutes < 660) return 'breakfast'
  if (minutes >= 660 && minutes < 960) return 'lunch'
  if (minutes >= 960 && minutes < 1320) return 'dinner'
  return 'late'
}
export const MEAL_LABEL: Record<MealTime, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', late: 'Late night' }

// ---------- menus (Round 103) ----------
/** The main menu has no row of its own; a dish put on it carries this id. */
export const MAIN_MENU_ID = '00000000-0000-0000-0000-000000000000'
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))

/** "9:00" → "9 am", "14:30" → "2:30 pm". */
export function clockLabel(t: string): string {
  const h = Number(t.slice(0, 2)), m = t.slice(3, 5)
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}${m === '00' ? '' : ':' + m} ${h < 12 ? 'am' : 'pm'}`
}
const dateLabel = (d: string, withYear: boolean) => `${MONTH[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}${withYear ? ', ' + d.slice(0, 4) : ''}`

/** "Sat & Sun", "Mon – Fri", "Every day", "Mon, Wed, Fri". */
export function daysLabel(days: number[] | null | undefined): string {
  const set = [...new Set(days ?? [])].filter((d) => d >= 0 && d <= 6).sort()
  if (!days || set.length === 0 || set.length === 7) return 'Every day'
  const key = set.join(',')
  if (key === '0,6') return 'Sat & Sun'
  if (key === '1,2,3,4,5') return 'Mon – Fri'
  if (set.length === 1) return DAY[set[0]] + 's'
  return set.map((d) => DAY[d]).join(', ')
}

/** When a menu is on, in words: "Sat & Sun · 9 am – 2 pm", "Every year · Jun 1 – Sep 15". */
export function menuWhen(m: Pick<MenuDef, 'days' | 'start' | 'end' | 'season' | 'from' | 'to'>): string {
  const parts: string[] = []
  if (m.season === 'yearly' && m.from && m.to) parts.push(`Every year · ${dateLabel(m.from, false)} – ${dateLabel(m.to, false)}`)
  if (m.season === 'once' && m.from && m.to) parts.push(`${dateLabel(m.from, m.from.slice(0, 4) !== m.to.slice(0, 4))} – ${dateLabel(m.to, true)}`)
  if (m.days && m.days.length && m.days.length < 7) parts.push(daysLabel(m.days))
  if (m.start && m.end) parts.push(`${clockLabel(m.start)} – ${clockLabel(m.end)}`)
  return parts.join(' · ') || 'Always'
}

/** Is the menu in its season on this day ('YYYY-MM-DD')? Every-year seasons can wrap past New Year. */
export function menuInSeason(m: Pick<MenuDef, 'season' | 'from' | 'to'>, day: string): boolean {
  if (m.season === 'once') return !!m.from && !!m.to && day >= m.from && day <= m.to
  if (m.season === 'yearly' && m.from && m.to) {
    const md = day.slice(5), a = m.from.slice(5), b = m.to.slice(5)
    return a <= b ? md >= a && md <= b : md >= a || md <= b
  }
  return true
}

/** Is the menu being served right now (season, day of the week and hours)? weekday: 0 = Sunday. */
export function menuOpenNow(m: MenuDef, day: string, weekday: number, minutes: number): boolean {
  if (!menuInSeason(m, day)) return false
  if (!m.start || !m.end) return !m.days?.length || m.days.includes(weekday)
  const a = toMin(m.start), b = toMin(m.end)
  if (a < b) return (!m.days?.length || m.days.includes(weekday)) && minutes >= a && minutes < b
  // past midnight: the part after midnight belongs to the day before
  if (minutes >= a) return !m.days?.length || m.days.includes(weekday)
  return minutes < b && (!m.days?.length || m.days.includes((weekday + 6) % 7))
}

/** 0 = Sunday … 6 = Saturday, on the Toronto clock. */
export function torontoWeekday(at: Date): number {
  return DAY.indexOf(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', weekday: 'short' }).format(at))
}

export type TableMenuTab = { key: string; name: string; def: MenuDef | null }

/** The restaurant's menus: the main one (key '') first, then the owner's menus in their order.
 * Without Round 103's menus (older data), Round 97's menu names still make menus. */
export function tableMenus(src: Pick<MenuSource, 'menu' | 'menus' | 'menu_sections'>): TableMenuTab[] {
  const tabs: TableMenuTab[] = [{ key: '', name: 'Menu', def: null }]
  for (const m of src.menus ?? []) tabs.push({ key: m.id, name: m.name, def: m })
  const known = new Set(tabs.map((t) => t.name.toLowerCase()))
  const legacy = [...src.menu.map((d) => d.menu_name?.trim() || ''), ...(src.menu_sections ?? []).map((s) => s.menu_name?.trim() || '')]
  for (const n of [...new Set(legacy)].filter(Boolean).sort()) {
    if (!known.has(n.toLowerCase())) {
      tabs.push({ key: `name:${n}`, name: n, def: null })
      known.add(n.toLowerCase())
    }
  }
  return tabs
}

/** Kept for older callers: the menus' names, main ('') first. */
export function menuNames(src: Pick<MenuSource, 'menu' | 'menus' | 'menu_sections'>) {
  return tableMenus(src).map((t) => (t.key === '' ? '' : t.name))
}

export type BuiltMenu = {
  data: MenuViewData
  /** dishes left out because they aren't served right now */
  notNow: number
  /** diet labels used on this menu (for the diner's filter) */
  diets: string[]
  /** some names are written in the restaurant's own language */
  hasLocal: boolean
  /** #391: the restaurant keeps an allergen chart (some dishes are checked) */
  allergens: boolean
}

export function buildTableMenu(
  src: MenuSource,
  opts: { today: string; meal?: MealTime | null; menu?: string | null; logo?: string | null },
): BuiltMenu {
  const extra = new Map((src.menu_items ?? []).map((m) => [m.name, m]))
  const loved = new Map((src.top_dishes ?? []).map((d) => [key(d.name), d.groups]))
  const tabs = tableMenus(src)
  // opts.menu is a tab key (Round 103) or, from older callers, a menu name
  const tab = tabs.find((t) => t.key === opts.menu) ?? tabs.find((t) => opts.menu && t.name.toLowerCase() === opts.menu.toLowerCase()) ?? tabs[0]
  const which = tab.key
  const byName = new Map(tabs.map((t) => [t.name.toLowerCase(), t.key]))
  const sectionMenu = new Map((src.menu_sections ?? []).map((sec) => [sec.id, sec.menu_id ?? (sec.menu_name?.trim() ? byName.get(sec.menu_name.trim().toLowerCase()) ?? '' : '')]))
  /** the menus a dish is on: the owner's pick, else its category's menu, else its Round 97 menu name, else main */
  const menusOf = (d: Dish): string[] => {
    const x = extra.get(d.name)
    if (x?.menu_ids?.length) return x.menu_ids.map((m) => (m === MAIN_MENU_ID ? '' : m))
    if (x?.section && sectionMenu.has(x.section)) return [sectionMenu.get(x.section) ?? '']
    const n = d.menu_name?.trim()
    return [n ? byName.get(n.toLowerCase()) ?? '' : '']
  }
  let notNow = 0
  const dishes = src.menu.filter((d) => {
    if (!menusOf(d).includes(which)) return false
    if (opts.meal && d.served?.length && !d.served.includes(opts.meal)) {
      notNow++
      return false
    }
    return true
  })

  // Round 156: the owner's menu options
  const options = normalizeDesign(src.menu_design)
  const newSince = opts.today ? daysBefore(opts.today, 30) : ''
  const item = (d: Dish): MenuItemView & { _pos: number; _section: string | null; _course: string; _daily: string | null } => {
    const x = extra.get(d.name)
    const badges = x?.badges ?? []
    const isNew = options.auto_new && !!x?.added && !!newSince && x.added > newSince && !badges.includes('New')
    return {
      id: x?.id ?? `${d.name}`,
      name: d.name,
      local: x?.name_local ?? null,
      description: d.description,
      prices: x?.prices?.length ? x.prices.map((p) => (p === null ? null : Number(p))) : d.price === null ? [] : [Number(d.price)],
      badges: isNew ? ['New', ...badges] : badges,
      diet: (x?.dietary ?? d.dietary ?? []).filter((t) => (DIET_FILTERS as readonly string[]).includes(t)),
      swatch: x?.swatch ?? null,
      spice: x?.spice ?? 0,
      pairs: x?.pairs_with ?? null,
      photo: x?.photo_path ?? null,
      soldOut: !!x?.sold_out_on && x.sold_out_on === opts.today,
      loved: loved.get(key(d.name)) ?? 0,
      allergens: options.allergens && x?.allergens ? [...x.allergens] : null,
      comingSoon: options.coming && !!x?.coming_soon,
      course: d.course ?? null,
      _daily: x?.daily_on ?? null,
      _pos: x?.position ?? 10_000,
      _section: x?.section ?? null,
      _course: d.course ?? '',
    }
  }
  const items = dishes.map(item)
  const strip = ({ _pos, _section, _course, _daily, ...rest }: ReturnType<typeof item>): MenuItemView => (void _pos, void _section, void _course, void _daily, rest)
  const byPos = (a: ReturnType<typeof item>, b: ReturnType<typeof item>) => a._pos - b._pos || a.name.localeCompare(b.name)

  const sections: MenuSectionView[] = []
  const ownSections = new Set<string>()
  for (const s of src.menu_sections ?? []) {
    ownSections.add(s.id)
    const display = normalizeDisplay(s.display)
    // #389: an "of the day" category shows only what's switched on (today, or until switched off)
    const inIt = items.filter((i) => i._section === s.id && (display.effect !== 'daily' || (!!i._daily && (display.keep || i._daily === opts.today)))).sort(byPos)
    if (!inIt.length) continue
    sections.push({ id: s.id, name: s.name, local: s.name_local, display, items: inIt.map(strip) })
  }
  const plain: SectionDisplay = normalizeDisplay(null)
  for (const [course, label] of COURSES) {
    const inIt = items.filter((i) => !i._section && (COURSES.some(([c]) => c === i._course) ? i._course : '') === course)
    if (inIt.length) sections.push({ id: `course-${course || 'more'}`, name: label, local: null, display: plain, items: inIt.sort(byPos).map(strip) })
  }
  // dishes in a category that no longer exists
  const orphans = items.filter((i) => i._section && !ownSections.has(i._section))
  if (orphans.length) sections.push({ id: 'course-other', name: 'More', local: null, display: plain, items: orphans.sort(byPos).map(strip) })

  const all = sections.flatMap((s) => s.items)
  return {
    data: {
      name: src.name,
      local: src.name_local ?? null,
      tag: [src.cuisine, which ? tab.name : null].filter(Boolean).join(' · ') || null,
      logo: opts.logo ? { img: opts.logo } : null,
      sections,
      specials: (src.posts ?? []).map((p) => ({ title: p.title, body: p.body })),
    },
    notNow,
    diets: DIET_FILTERS.filter((t) => all.some((i) => i.diet?.includes(t))),
    hasLocal: all.some((i) => !!i.local) || sections.some((s) => !!s.local) || !!src.name_local,
    allergens: options.allergens && all.some((i) => !!i.allergens),
  }
}

/** Round 101: an owner's unsaved look rides in the "Preview this look" link (?preview=…), so they can
 * see it on the real menu before saving. Only changes what that one phone shows. */
export function encodePreview(design: unknown): string {
  return btoa(JSON.stringify(design)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function decodePreview(raw: string | null | undefined): unknown {
  if (!raw || raw.length > 8000) return null
  try {
    const value = JSON.parse(atob(raw.replace(/-/g, '+').replace(/_/g, '/')))
    return value && typeof value === 'object' ? value : null
  } catch {
    return null
  }
}
