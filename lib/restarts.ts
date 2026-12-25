// Round 166: why did Crumbs restart? The app notes what it's doing on this phone; when it opens it
// reads the last note and works out how the visit before ended. Settings shows the last few, and one
// that happened on screen goes to the admin error log. Nothing typed is ever noted.
const NOW = 'crumbs-alive'
const LOG = 'crumbs-restarts'
/** A restart straight after the last sign of life. Longer than that is simply opening Crumbs again. */
export const SOON = 60_000
/** …unless you were in another app: phones close apps in the background after a while. */
export const SOON_AWAY = 15 * 60_000

export type Alive = { at: number; doing: string; hidden: boolean; left: boolean; reload?: string; build: string }
export type Restart = { at: number; why: 'app' | 'screen' | 'away' | 'page'; doing: string; build: string }

/**
 * Pure: how the last visit ended, or null when this is just a normal open. `opened` is how this page
 * was opened (performance's navigation type): going to another Crumbs page and back isn't a restart.
 */
export function howItEnded(last: Alive | null, now: number, opened = 'reload'): Restart | null {
  if (!last || now - last.at > (last.hidden ? SOON_AWAY : SOON)) return null
  if (last.left && !last.hidden && !last.reload && opened !== 'reload') return null
  const why = last.reload ? 'app' : last.hidden ? 'away' : last.left ? 'page' : 'screen'
  return { at: now, why, doing: last.reload ? `${last.doing} (${last.reload})` : last.doing, build: last.build }
}

export const WHY: Record<Restart['why'], string> = {
  app: 'Crumbs reloaded for an update',
  screen: 'The phone stopped Crumbs while it was on screen',
  away: 'Crumbs was closed while it was in the background',
  page: 'The page was left or refreshed',
}

const read = <T,>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}

export const restarts = (): Restart[] => read<Restart[]>(LOG) ?? []

let state: Alive | null = null
let current = 'Opening'
const save = (changes: Partial<Alive>) => {
  if (!state) return
  state = { ...state, ...changes, at: Date.now() }
  write(NOW, state)
}
/** What's on screen, in a few words ("Home, editing a recipe"). Never anything typed. */
export function doing(what: string) {
  if (current === what) return
  current = what
  save({ doing: what })
}
/** Crumbs is about to reload itself on purpose. */
export const reloading = (reload: string) => save({ reload })

/** Call once when the app starts. Returns how the last visit ended (if it was a restart). */
export function watchRestarts(build: string): { ended: Restart | null; stop: () => void } {
  const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
  const ended = howItEnded(read<Alive>(NOW), Date.now(), nav?.type)
  if (ended) write(LOG, [ended, ...restarts()].slice(0, 8))
  state = { at: Date.now(), doing: current, hidden: document.hidden, left: false, build }
  write(NOW, state)
  const onShow = () => save({ hidden: document.hidden, left: false })
  const onLeave = () => save({ left: true })
  // a sign of life while on screen, so a stop can be told apart from opening Crumbs again later
  const beat = setInterval(() => !document.hidden && save({}), 15_000)
  document.addEventListener('visibilitychange', onShow)
  window.addEventListener('pageshow', onShow)
  window.addEventListener('pagehide', onLeave)
  return {
    ended,
    stop: () => {
      clearInterval(beat)
      document.removeEventListener('visibilitychange', onShow)
      window.removeEventListener('pageshow', onShow)
      window.removeEventListener('pagehide', onLeave)
    },
  }
}
