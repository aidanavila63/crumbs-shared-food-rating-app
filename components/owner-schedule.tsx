'use client'
// #390 (Round 157): changes an owner sets for a day ahead: a dish's new price, a dish leaving the
// menu, a coming-soon dish going on (whoever asked is told), or every price up or down by a
// percent. They happen on the morning of that day (or as soon as the owner opens their tools).
// ScheduleDish sits on a dish's page; OwnerScheduled on Prices & menu PDF lists them all.
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { CalendarClock, Plus, X } from 'lucide-react'
import { haptic } from '@/lib/motion'
import { torontoToday } from '@/lib/holidays'
import { daysBefore } from '@/lib/table-menu-data'
import type { MenuDish } from '@/lib/restaurants'
import { OsField, OsGroup, OsRow, OsSegmented } from './owner-ui'

export type Change = { id: string; dish_id: string | null; kind: 'price' | 'leave' | 'launch' | 'percent'; amount: number | null; on_date: string }

const tomorrow = () => daysBefore(torontoToday(), -1)
const dayLabel = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const money = (n: number | null) => (n === null ? '' : `$${Number(n).toFixed(Number(n) % 1 ? 2 : 0)}`)
export function changeText(c: Change, dishName?: string) {
  const what =
    c.kind === 'price' ? `New price ${money(c.amount)}`
      : c.kind === 'leave' ? 'Leaves the menu'
        : c.kind === 'launch' ? 'Goes on the menu'
          : `All prices ${Number(c.amount) > 0 ? 'up' : 'down'} ${Math.abs(Number(c.amount))}%`
  return dishName ? `${dishName}: ${what.charAt(0).toLowerCase()}${what.slice(1)}` : what
}
const notOn = (message: string) => (/restaurant_changes|owner_schedule_change|schema cache|PGRST20/i.test(message) ? 'Scheduled changes aren’t switched on yet' : message)

function useChanges(restaurantId: string, supabase: any, demo: boolean) {
  const [changes, setChanges] = useState<Change[]>([])
  useEffect(() => {
    if (demo) return
    let live = true
    supabase
      .from('restaurant_changes')
      .select('id,dish_id,kind,amount,on_date')
      .eq('restaurant_id', restaurantId)
      .is('done_at', null)
      .order('on_date')
      .then(({ data }: { data: Change[] | null }) => live && data && setChanges(data))
    return () => {
      live = false
    }
  }, [restaurantId, supabase, demo])
  async function add(kind: Change['kind'], dishId: string | null, amount: number | null, day: string) {
    try {
      let id = `demo-change-${Date.now()}`
      if (!demo) {
        const { data, error } = await supabase.rpc('owner_schedule_change', { target: restaurantId, change_kind: kind, dish: dishId, change_amount: amount, day })
        if (error) throw new Error(notOn(error.message ?? ''))
        id = data
      }
      setChanges((cur) => [...cur, { id, dish_id: dishId, kind, amount, on_date: day }].sort((a, b) => a.on_date.localeCompare(b.on_date)))
      haptic('success')
      toast.success(`Set for ${dayLabel(day)}`)
      return true
    } catch (error: any) {
      toast.error(error?.message || 'Could not schedule that')
      return false
    }
  }
  async function cancel(c: Change) {
    try {
      if (!demo) {
        const { error } = await supabase.rpc('owner_unschedule_change', { change: c.id })
        if (error) throw new Error(notOn(error.message ?? ''))
      }
      setChanges((cur) => cur.filter((x) => x.id !== c.id))
      toast.success('Cancelled')
    } catch (error: any) {
      toast.error(error?.message || 'Could not cancel that')
    }
  }
  return { changes, add, cancel }
}

function ChangeRow({ c, name, onCancel }: { c: Change; name?: string; onCancel: () => void }) {
  return (
    <OsRow icon={<CalendarClock size={18} />} title={changeText(c, name)} sub={dayLabel(c.on_date)}
      right={<button type="button" className="icon-btn !h-9 !w-9" aria-label="Cancel this change" onClick={onCancel}><X size={16} /></button>} />
  )
}

export function ScheduleDish({ dish, restaurantId, supabase, demo }: { dish: MenuDish; restaurantId: string; supabase: any; demo: boolean }) {
  const { changes, add, cancel } = useChanges(restaurantId, supabase, demo)
  const mine = changes.filter((c) => c.dish_id === dish.id)
  const [open, setOpen] = useState(false)
  const kinds: [Change['kind'], string][] = [
    ...(dish.prices?.length ? [] : [['price', 'New price'] as [Change['kind'], string]]),
    ['leave', 'Leaves'],
    ...(dish.coming_soon ? [['launch', 'Goes on'] as [Change['kind'], string]] : []),
  ]
  const [kind, setKind] = useState<Change['kind']>(kinds[0][0])
  const [day, setDay] = useState(tomorrow())
  const [price, setPrice] = useState('')
  async function save() {
    const amount = kind === 'price' ? Number(price.replace(/[^0-9.]/g, '')) : null
    if (kind === 'price' && (!price.trim() || !Number.isFinite(amount))) return toast.error('Add the new price')
    if (await add(kind, dish.id, amount, day)) {
      setOpen(false)
      setPrice('')
    }
  }
  return (
    <OsGroup label="Scheduled" note={open ? 'It happens on the morning of that day.' : undefined}>
      {mine.map((c) => <ChangeRow key={c.id} c={c} onCancel={() => cancel(c)} />)}
      {open ? (
        <div className="flex flex-col gap-3 py-3">
          <OsSegmented label="What changes" options={kinds} value={kind} onChange={setKind} />
          <div className="grid grid-cols-2 gap-3">
            <OsField label="On"><input className="field" type="date" min={tomorrow()} value={day} onChange={(e) => setDay(e.target.value)} /></OsField>
            {kind === 'price' && <OsField label="New price"><input className="field" inputMode="decimal" placeholder="$" value={price} onChange={(e) => setPrice(e.target.value)} /></OsField>}
          </div>
          <div className="flex gap-2">
            <button type="button" className="os-pill-btn" onClick={save}>Schedule</button>
            <button type="button" className="os-link !min-h-9" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" className="os-link" onClick={() => setOpen(true)}><Plus size={17} />Schedule a change</button>
      )}
    </OsGroup>
  )
}

export function OwnerScheduled({ restaurantId, menu, supabase, demo }: { restaurantId: string; menu: MenuDish[]; supabase: any; demo: boolean }) {
  const { changes, add, cancel } = useChanges(restaurantId, supabase, demo)
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState<'up' | 'down'>('up')
  const [percent, setPercent] = useState('5')
  const [day, setDay] = useState(tomorrow())
  const nameOf = (id: string | null) => (id ? menu.find((d) => d.id === id)?.name ?? 'A dish' : undefined)
  async function save() {
    const n = Number(percent)
    if (!Number.isFinite(n) || n <= 0 || n > (up === 'up' ? 100 : 50)) return toast.error(up === 'up' ? 'Between 1 and 100%' : 'Between 1 and 50%')
    if (await add('percent', null, up === 'up' ? n : -n, day)) setOpen(false)
  }
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-serif text-xl font-bold">Scheduled changes</h3>
      <p className="os-note !px-0">New prices, a dish leaving or going on: set them on a dish’s page. They happen on the morning of that day.</p>
      <OsGroup>
        {changes.map((c) => <ChangeRow key={c.id} c={c} name={nameOf(c.dish_id)} onCancel={() => cancel(c)} />)}
        {!changes.length && !open && <p className="os-note !px-0 py-2">Nothing scheduled.</p>}
        {open ? (
          <div className="flex flex-col gap-3 py-3">
            <OsSegmented label="Up or down" options={[['up', 'Raise'], ['down', 'Lower']]} value={up} onChange={setUp} />
            <div className="grid grid-cols-2 gap-3">
              <OsField label="By (%)"><input className="field" inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value)} /></OsField>
              <OsField label="On"><input className="field" type="date" min={tomorrow()} value={day} onChange={(e) => setDay(e.target.value)} /></OsField>
            </div>
            <div className="flex gap-2">
              <button type="button" className="os-pill-btn" onClick={save}>Schedule</button>
              <button type="button" className="os-link !min-h-9" onClick={() => setOpen(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button type="button" className="os-link" onClick={() => setOpen(true)}><Plus size={17} />Change all prices on a day</button>
        )}
      </OsGroup>
    </section>
  )
}
