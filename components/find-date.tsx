'use client'
// #412 (Round 159): Find a date. Tick the nights you could do in the next two weeks; it becomes a
// plan where everyone ticks the nights they're free (the pick-a-day poll), and the best night
// shows at the top for whoever made it to go with.
import { useState } from 'react'
import { toast } from 'sonner'
import type { DecideStore } from '@/hooks/use-decide'
import { torontoToday } from '@/lib/holidays'
import { nextDays, nightAt } from '@/lib/day-poll'
import { haptic } from '@/lib/motion'
import { Sheet } from './sheet'
import { demoOptions } from './day-poll'

const label = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  const at = new Date(y, m - 1, d)
  return { weekday: at.toLocaleDateString(undefined, { weekday: 'short' }), date: at.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), dow: at.getDay() }
}

export function FindDate({ store, onDone, onClose }: { store: DecideStore; onDone: () => void; onClose: () => void }) {
  const [title, setTitle] = useState('Dinner')
  const [time, setTime] = useState('19:00')
  const [days] = useState(() => nextDays(torontoToday()))
  const [picked, setPicked] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const toggle = (d: string) => {
    haptic('select')
    setPicked((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d].sort()))
  }
  async function create() {
    if (!title.trim()) return toast.error('Give it a name')
    if (picked.length < 2) return toast.error('Tick at least 2 nights')
    setBusy(true)
    try {
      const id = await store.savePlan({ title: title.trim(), starts_at: null })
      if (!id) return
      const rows = picked.map((d) => ({ plan_id: id, starts_at: nightAt(d, time) }))
      if (store.demo) demoOptions.set(id, rows.map((r, i) => ({ id: `demo-opt-${i}`, starts_at: r.starts_at, votes: [] })))
      else {
        const { error } = await store.supabase.from('plan_options').insert(rows)
        if (error) throw new Error(error.code === '42501' ? 'Up to 14 nights' : error.message)
      }
      haptic('success')
      toast.success('Sent. Everyone ticks the nights they’re free')
      onDone()
    } catch (error: any) {
      toast.error(error?.message || 'Could not start that')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet label="Find a date" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="font-serif text-2xl">Find a date</h2>
          <p className="text-sm text-muted-foreground">Tick the nights you could do. Everyone ticks the ones they’re free, and the best night wins.</p>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted-foreground">
            What
            <input className="field" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted-foreground">
            At
            <input className="field" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-muted-foreground">Next two weeks</span>
          <span className="flex gap-3 text-sm font-semibold text-primary">
            <button type="button" onClick={() => setPicked(days.filter((d) => [5, 6].includes(label(d).dow)))}>Fri &amp; Sat</button>
            {picked.length > 0 && <button type="button" onClick={() => setPicked([])}>Clear</button>}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Nights to offer">
          {days.map((d) => {
            const l = label(d)
            const on = picked.includes(d)
            return (
              <button key={d} type="button" aria-pressed={on} onClick={() => toggle(d)}
                className={`flex flex-col items-center rounded-2xl border px-1 py-2 ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-[var(--border)] bg-[var(--card)]'}`}>
                <span className="text-xs font-semibold opacity-80">{l.weekday}</span>
                <span className="text-sm font-bold">{l.date}</span>
              </button>
            )
          })}
        </div>
        <button type="button" className="primary" disabled={busy || picked.length < 2} onClick={create}>
          {picked.length < 2 ? 'Tick at least 2 nights' : `Ask about ${picked.length} nights`}
        </button>
      </div>
    </Sheet>
  )
}
