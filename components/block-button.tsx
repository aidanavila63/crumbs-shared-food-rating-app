'use client'
// #349 (Round 132): block or unblock a person, and Settings › Blocked people.
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { askConfirm } from '@/lib/ask'
import { loadBlocked, onBlocksChange, setBlocked } from '@/lib/blocks'

function useBlocked(supabase: any, demo: boolean) {
  const [list, setList] = useState<Set<string> | null>(null)
  useEffect(() => {
    let live = true
    const refresh = () => loadBlocked(supabase, demo).then((set) => live && setList(new Set(set)))
    refresh()
    const stop = onBlocksChange(refresh)
    return () => {
      live = false
      stop()
    }
  }, [supabase, demo])
  return list
}

export function BlockButton({ supabase, demo, person, name }: { supabase: any; demo: boolean; person: string; name: string }) {
  const list = useBlocked(supabase, demo)
  if (!list) return null
  const on = list.has(person)
  return (
    <button
      className="text-xs font-bold text-muted-foreground underline"
      onClick={async () => {
        if (
          !on &&
          !(await askConfirm(`Block ${name}?`, {
            body: 'You won’t see their comments or reactions, and they can’t send you notifications. They aren’t told.',
            confirm: 'Block',
            danger: true,
          }))
        )
          return
        try {
          await setBlocked(supabase, demo, person, !on)
          toast.success(on ? `Unblocked ${name}` : `Blocked ${name}`)
        } catch (error: any) {
          toast.error(/blocks|schema cache/i.test(error.message) ? 'Blocking isn’t switched on yet' : error.message)
        }
      }}
    >
      {on ? 'Unblock' : 'Block'}
    </button>
  )
}

export function BlockedCard({ supabase, demo }: { supabase: any; demo: boolean }) {
  const list = useBlocked(supabase, demo)
  const [names, setNames] = useState<Record<string, string>>({})
  const ids = list ? [...list] : []
  const key = ids.join(',')
  useEffect(() => {
    if (demo || !key) return
    supabase
      .from('profiles')
      .select('id,display_name')
      .in('id', key.split(','))
      .then(({ data }: any) =>
        setNames(Object.fromEntries((data ?? []).map((p: { id: string; display_name: string }) => [p.id, p.display_name]))),
      )
  }, [demo, supabase, key])
  if (!ids.length) return null
  return (
    <section className="surface settings-card">
      <h3 className="settings-heading">Blocked people</h3>
      {ids.map((id) => (
        <div key={id} className="settings-row">
          <span className="font-semibold">{names[id] ?? 'Someone'}</span>
          <BlockButton supabase={supabase} demo={demo} person={id} name={names[id] ?? 'them'} />
        </div>
      ))}
    </section>
  )
}
