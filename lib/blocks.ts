'use client'
// #349 (Round 132): people you've blocked. Their comments, reactions and feed items are hidden from
// you, and they can't send you notifications (checked on the server). They aren't told.
const listeners = new Set<() => void>()
let cache: Set<string> | null = null

export const onBlocksChange = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
const changed = () => listeners.forEach((fn) => fn())

export async function loadBlocked(supabase: any, demo: boolean): Promise<Set<string>> {
  if (demo) return (cache ??= new Set())
  if (cache) return cache
  const { data, error } = await supabase.from('blocks').select('blocked')
  cache = new Set(error ? [] : (data ?? []).map((row: { blocked: string }) => row.blocked))
  return cache
}

export async function setBlocked(supabase: any, demo: boolean, person: string, on: boolean) {
  const list = await loadBlocked(supabase, demo)
  if (!demo) {
    const { error } = on
      ? await supabase.from('blocks').insert({ blocked: person })
      : await supabase.from('blocks').delete().eq('blocked', person)
    if (error && !/duplicate/i.test(error.message)) throw new Error(error.message)
  }
  if (on) list.add(person)
  else list.delete(person)
  changed()
}

/** Leaves out things by people you blocked (`who` gives the person behind each item). */
export const withoutBlocked = <T>(items: T[], blocked: Set<string>, who: (item: T) => string | null) =>
  blocked.size ? items.filter((item) => !blocked.has(who(item) ?? '')) : items
