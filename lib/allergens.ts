// #409 (Round 156): a diner's own allergen setting. Off until they turn it on (Settings, or on a
// table menu that has an allergen chart). Kept on this phone only. Menus only show allergens the
// restaurant has checked (#391); a dish it hasn't checked says so instead of looking safe.
import { ALLERGENS } from './menu-design.ts'

export type AllergenSetting = { on: boolean; avoid: string[] }
const KEY = 'crumbs-allergens'
const OFF: AllergenSetting = { on: false, avoid: [] }

export function cleanSetting(raw: unknown): AllergenSetting {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const avoid = Array.isArray(r.avoid) ? ALLERGENS.filter((a) => (r.avoid as unknown[]).includes(a)) : []
  return { on: r.on === true, avoid }
}

/** What a dish means for someone avoiding these: contains one, checked and fine, or not checked. */
export function allergenFit(dish: string[] | null | undefined, avoid: string[]): 'clash' | 'ok' | 'unknown' {
  if (!dish) return 'unknown'
  return dish.some((a) => avoid.includes(a)) ? 'clash' : 'ok'
}

// ---------- the phone's copy ----------
let cached: AllergenSetting | null = null
let cachedRaw: string | null = null
const listeners = new Set<() => void>()

export function readAllergens(): AllergenSetting {
  if (typeof window === 'undefined') return OFF
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(KEY)
  } catch {
    return cached ?? OFF
  }
  if (cached && raw === cachedRaw) return cached
  cachedRaw = raw
  try {
    cached = raw ? cleanSetting(JSON.parse(raw)) : OFF
  } catch {
    cached = OFF
  }
  return cached
}

export function saveAllergens(next: AllergenSetting) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cleanSetting(next)))
  } catch {
    // private browsing: keep it for this visit
    cached = cleanSetting(next)
  }
  listeners.forEach((l) => l())
}

export function subscribeAllergens(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => e.key === KEY && listener()
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export const serverAllergens = () => OFF
