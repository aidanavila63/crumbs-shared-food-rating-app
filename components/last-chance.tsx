'use client'
// #379 (Round 144): places on your list that closed for good, say they're closing, or that 2+
// groups said looked closed. In For you; the group also gets one notification for each.
import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { Place } from '@/hooks/use-crumbs-data'

type Flag = { place_id: string; kind: 'closed' | 'closing' | 'maybe'; until: string | null }

const LINE = {
  closed: 'Closed for good',
  closing: 'Closing soon. Last chance',
  maybe: 'Might be closed. Check before you go',
}

export function LastChance({ groupId, places, supabase, demo, onSelect }: { groupId: string; places: Place[]; supabase: any; demo: boolean; onSelect: (p: Place) => void }) {
  const [flags, setFlags] = useState<Flag[]>([])
  useEffect(() => {
    if (demo || !supabase) return
    let live = true
    supabase.rpc('last_chance', { target_group: groupId }).then(({ data }: any) => live && setFlags(data ?? []))
    return () => {
      live = false
    }
  }, [demo, supabase, groupId])
  const rows = flags.map((f) => ({ ...f, place: places.find((p) => p.id === f.place_id) })).filter((f) => f.place)
  if (!rows.length) return null
  return (
    <section className="surface flex flex-col gap-3">
      <h3 className="card-heading flex items-center gap-2">
        <AlertTriangle size={16} className="text-destructive" aria-hidden="true" /> Last chance
      </h3>
      {rows.map((f) => (
        <button key={f.place_id} className="surface-soft flex items-center justify-between gap-2 text-left" onClick={() => onSelect(f.place!)}>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{f.place!.name}</span>
            <span className="block text-xs text-muted-foreground">
              {LINE[f.kind]}
              {f.until ? ` · ${new Date(`${f.until.slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : ''}
            </span>
          </span>
        </button>
      ))}
    </section>
  )
}
