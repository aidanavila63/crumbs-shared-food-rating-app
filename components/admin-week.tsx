'use client'
// #345 (Round 131): Admin › This week. The last 7 days next to the 7 before.
import { useEffect, useState } from 'react'

type Week = { people: number; groups: number; places: number; visits: number; errors: number }
const ROWS: [keyof Week, string][] = [
  ['people', 'New people'],
  ['groups', 'Active groups'],
  ['places', 'Places added'],
  ['visits', 'Visits logged'],
  ['errors', 'Errors'],
]
const DEMO = {
  this: { people: 3, groups: 4, places: 17, visits: 22, errors: 1 },
  last: { people: 1, groups: 3, places: 9, visits: 15, errors: 4 },
}

export function AdminWeek({ supabase, demo }: { supabase: any; demo: boolean }) {
  const [week, setWeek] = useState<{ this: Week; last: Week } | null>(demo ? DEMO : null)
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    if (demo) return
    supabase.rpc('admin_week').then(({ data, error }: any) => (error ? setMissing(true) : setWeek(data)))
  }, [demo, supabase])
  if (missing) return null
  return (
    <section className="surface settings-card">
      <h3 className="settings-heading">This week</h3>
      {week ? (
        <div className="flex flex-col">
          {ROWS.map(([key, label]) => {
            const now = week.this[key] ?? 0
            const before = week.last[key] ?? 0
            const diff = now - before
            // more errors is worse; more of everything else is better
            const good = key === 'errors' ? diff < 0 : diff > 0
            return (
              <div key={key} className="flex items-baseline gap-3 border-b border-border/60 py-2 last:border-0">
                <span className="min-w-0 flex-1 text-sm">{label}</span>
                <span className="font-serif text-xl text-primary">{now}</span>
                <span
                  className={`w-24 text-right text-xs ${diff === 0 ? 'text-muted-foreground' : good ? 'text-emerald-700' : 'text-red-700'}`}
                >
                  {diff === 0 ? 'same as last week' : `${diff > 0 ? '+' : ''}${diff} on last week`}
                </span>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="skeleton h-40" />
      )}
    </section>
  )
}
