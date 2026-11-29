// #404 (Round 158): what each person on a restaurant's team can do. null = everything (the owner,
// and everyone added before Round 158). The database checks the same areas (team_can).
export const AREAS = [
  ['menu', 'Menu', 'Dishes, categories, menus, prices and the table menu'],
  ['specials', 'Specials & news', 'Posts, events and asking for photos'],
  ['hours', 'Hours', 'Regular and special hours, patio, closed today'],
  ['wait', 'Live wait', 'No wait, 15 min, 30 min or full'],
  ['questions', 'Questions & tips', 'Answers, replies and private notes'],
  ['numbers', 'Numbers', 'How you’re doing, year in review'],
  ['team', 'Team', 'Invite people and change what they can do'],
  ['page', 'Page details', 'Address, phone, names, photos, booking and ordering links'],
] as const
export type Area = (typeof AREAS)[number][0]
export const AREA_IDS = AREAS.map((a) => a[0]) as Area[]

/** Only known areas, in order; all of them = null (everything). */
export function cleanAreas(areas: readonly string[] | null | undefined): Area[] | null {
  if (!areas) return null
  const set = new Set(areas)
  const kept = AREA_IDS.filter((a) => set.has(a))
  return kept.length === AREA_IDS.length ? null : kept
}

export const canDo = (mine: readonly string[] | null | undefined, area: Area | null | undefined) =>
  !area || !mine || mine.includes(area)

export function areasText(can: readonly string[] | null | undefined) {
  const clean = cleanAreas(can)
  if (!clean) return 'Everything'
  if (!clean.length) return 'Nothing yet'
  return clean.map((a) => AREAS.find((x) => x[0] === a)![1]).join(' · ')
}

/** Which area each owner page needs (pages not listed are open to the whole team). */
export const PAGE_AREA: Record<string, Area> = {
  menu: 'menu', options: 'menu', menus: 'menu', table: 'menu', prices: 'menu', wishes: 'menu',
  specials: 'specials', photos: 'specials',
  hours: 'hours',
  wait: 'wait',
  tips: 'questions', questions: 'questions', notes: 'questions',
  year: 'numbers', doing: 'numbers', coming: 'numbers',
  team: 'team',
  details: 'page', names: 'page', booking: 'page', gallery: 'page', change: 'page', suggest: 'page', licious: 'page',
}
