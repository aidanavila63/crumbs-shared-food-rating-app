'use client'
// #374 (Round 144): your birthday, month and day only. Your groups see it and get your
// favourites the day before.
import { useState } from 'react'
import { toast } from 'sonner'
import { MONTHS, birthdayValue } from '@/lib/birthday'

export function BirthdayField({
  userId,
  supabase,
  demo,
  value,
  onProfile,
}: {
  userId?: string
  supabase: any
  demo: boolean
  value: string | null
  onProfile: (changes: { birthday: string | null }) => void
}) {
  const [month, setMonth] = useState(value ? Number(value.slice(0, 2)) : 0)
  const [day, setDay] = useState(value ? Number(value.slice(3, 5)) : 0)
  async function save(m: number, d: number) {
    setMonth(m)
    setDay(d)
    const next = m && d ? birthdayValue(m, d) : null
    if ((m || d) && !next) return
    if (next === value) return
    onProfile({ birthday: next })
    if (demo || !userId) return
    const { error } = await supabase.from('profiles').update({ birthday: next }).eq('id', userId)
    if (error) toast.error(error.message)
    else toast.success(next ? 'Birthday saved' : 'Birthday removed')
  }
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-semibold">Birthday</span>
      <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-2">
        <select className="field min-w-0" aria-label="Birthday month" value={month} onChange={(e) => save(Number(e.target.value), day)}>
          <option value={0}>Month</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        <select className="field min-w-0" aria-label="Birthday day" value={day} onChange={(e) => save(month, Number(e.target.value))}>
          <option value={0}>Day</option>
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>
      </div>
      <span className="text-xs text-muted-foreground">Month and day only. The day before, your groups get a reminder with your favourite places.</span>
    </div>
  )
}
