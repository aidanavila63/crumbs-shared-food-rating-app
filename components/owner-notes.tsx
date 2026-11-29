'use client'
// #399 (Round 158): private notes from diners. The bill-folder card's QR opens the restaurant's
// thanks page, where a member can log the visit or tell the restaurant privately how it went.
// Only the team sees the notes, and never who wrote them. Opening this page marks them read.
import { useEffect, useState } from 'react'
import { Printer, Star } from 'lucide-react'
import { OsGroup, OsRow } from './owner-ui'

export type OwnerNote = { id: string; stars: number | null; body: string; at: string; new: boolean }

const DEMO: OwnerNote[] = [
  { id: 'n1', stars: 5, body: 'Our server Priya was lovely. The brisket was the best we’ve had in the city.', at: new Date(Date.now() - 3 * 3600_000).toISOString(), new: true },
  { id: 'n2', stars: 3, body: 'Food was great but the music was so loud we couldn’t talk.', at: new Date(Date.now() - 2 * 86_400_000).toISOString(), new: false },
]

export function useNewNotes(restaurantId: string, supabase: any, demo: boolean, allowed: boolean) {
  const [count, setCount] = useState(demo ? 1 : 0)
  useEffect(() => {
    if (demo || !allowed) return
    let live = true
    supabase.rpc('owner_notes_new', { target: restaurantId }).then(({ data, error }: any) => live && !error && setCount(Number(data) || 0))
    return () => {
      live = false
    }
  }, [restaurantId, supabase, demo, allowed])
  return [count, setCount] as const
}

export function OwnerNotes({ restaurantId, supabase, demo, onPrint, onRead }: { restaurantId: string; supabase: any; demo: boolean; onPrint?: () => void; onRead?: () => void }) {
  const [notes, setNotes] = useState<OwnerNote[] | null>(demo ? DEMO : null)
  useEffect(() => {
    if (demo) return
    let live = true
    supabase.rpc('owner_notes', { target: restaurantId }).then(({ data, error }: any) => {
      if (!live) return
      setNotes(error ? [] : (data ?? []))
      if (!error && (data ?? []).some((n: OwnerNote) => n.new)) supabase.rpc('owner_notes_read', { target: restaurantId }).then(() => onRead?.())
    })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, supabase, demo])
  return (
    <>
      <p className="os-note !px-0">What diners tell you privately from the card in your bill folders. Only your team sees these, and never who wrote them.</p>
      {onPrint && (
        <OsGroup>
          <OsRow icon={<Printer size={18} />} title="Print bill-folder cards" sub="Four to a page, with the QR" onClick={onPrint} />
        </OsGroup>
      )}
      {notes && !notes.length && <p className="os-note !px-0">No notes yet.</p>}
      {!!notes?.length && (
        <div className="flex flex-col gap-3">
          {notes.map((n) => (
            <div key={n.id} className="surface-soft flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                {n.stars !== null && (
                  <span className="flex gap-0.5" aria-label={`${n.stars} out of 5`}>
                    {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={14} className={i <= n.stars! ? 'fill-[#E9A23B] text-[#E9A23B]' : 'text-[var(--os-line)]'} aria-hidden="true" />)}
                  </span>
                )}
                <span className="text-xs text-muted-foreground">{new Date(n.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
                {n.new && <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">New</span>}
              </div>
              <p className="m-0 text-[15px] leading-snug">{n.body}</p>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
