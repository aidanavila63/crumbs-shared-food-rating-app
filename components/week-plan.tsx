'use client'
// #327 (Round 128): Home › This week. Put a recipe on a day; "Shopping list for the week" adds
// every planned recipe's ingredients at once (skipping your pantry staples). Shared by the group.
import { useEffect, useMemo, useState } from 'react'
import { Plus, ShoppingCart, X } from 'lucide-react'
import { toast } from 'sonner'
import type { HomeMeal } from '@/hooks/use-crumbs-data'
import { nextDays } from '@/lib/week-plan'
import { haptic } from '@/lib/motion'
import { Sheet } from './sheet'
import { DnCard, DnRow } from './diner-ui'
import { addMealsToShoppingList } from './recipe-extras'

type Row = { id: string; day: string; meal_id: string }

export function WeekPlan({
  meals,
  groupId,
  supabase,
  demo,
  onOpen,
}: {
  meals: HomeMeal[]
  groupId: string
  supabase: any
  demo: boolean
  onOpen: (meal: HomeMeal) => void
}) {
  const days = useMemo(() => nextDays(), [])
  const [rows, setRows] = useState<Row[] | null>(demo ? [] : null)
  const [picking, setPicking] = useState<string | null>(null)
  useEffect(() => {
    if (demo) return
    let live = true
    supabase
      .from('home_week')
      .select('id,day,meal_id')
      .eq('group_id', groupId)
      .gte('day', days[0].day)
      .lte('day', days[6].day)
      .then(({ data, error }: any) => live && setRows(error ? [] : (data ?? [])))
    return () => {
      live = false
    }
  }, [demo, supabase, groupId, days])
  const byId = useMemo(() => new Map(meals.map((meal) => [meal.id, meal])), [meals])
  if (rows === null || !meals.length) return null

  async function put(day: string, meal: HomeMeal) {
    setPicking(null)
    if (rows!.some((row) => row.day === day && row.meal_id === meal.id)) return
    haptic('select')
    const row = { id: crypto.randomUUID(), day, meal_id: meal.id }
    setRows((current) => [...(current ?? []), row])
    if (demo) return
    const { data, error } = await supabase
      .from('home_week')
      .insert({ group_id: groupId, day, meal_id: meal.id })
      .select('id,day,meal_id')
      .single()
    if (error) {
      setRows((current) => current?.filter((x) => x.id !== row.id) ?? null)
      return toast.error(/home_week|schema cache/i.test(error.message ?? '') ? 'The week plan isn’t switched on yet' : error.message)
    }
    setRows((current) => current?.map((x) => (x.id === row.id ? data : x)) ?? null)
  }
  async function take(row: Row) {
    setRows((current) => current?.filter((x) => x.id !== row.id) ?? null)
    if (!demo) await supabase.from('home_week').delete().eq('id', row.id)
  }
  const planned = rows.map((row) => byId.get(row.meal_id)).filter((meal): meal is HomeMeal => !!meal)
  const withIngredients = [...new Set(planned)].filter((meal) => meal.ingredients?.length)
  const order = [...meals].sort(
    (a, b) => Number(b.status === 'Want to cook') - Number(a.status === 'Want to cook') || a.name.localeCompare(b.name),
  )
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="card-heading">This week</h3>
        {withIngredients.length > 0 && (
          <button
            className="flex items-center gap-1 text-sm font-bold text-primary"
            onClick={() =>
              addMealsToShoppingList(
                supabase,
                demo,
                withIngredients.map((meal) => ({ mealId: meal.id, ingredients: meal.ingredients! })),
              )
            }
          >
            <ShoppingCart size={15} aria-hidden="true" /> Shopping list for the week
          </button>
        )}
      </div>
      <div className="week-strip">
        {days.map(({ day, label, date }) => {
          const here = rows.filter((row) => row.day === day && byId.has(row.meal_id))
          return (
            <div key={day} className={`week-day ${here.length ? 'week-day-on' : ''}`}>
              <span className="week-day-label">
                {label} <b>{date}</b>
              </span>
              {here.map((row) => (
                <span key={row.id} className="week-meal">
                  <button className="min-w-0 flex-1 truncate text-left" onClick={() => onOpen(byId.get(row.meal_id)!)}>
                    {byId.get(row.meal_id)!.name}
                  </button>
                  <button aria-label={`Take ${byId.get(row.meal_id)!.name} off ${label}`} onClick={() => take(row)}>
                    <X size={12} />
                  </button>
                </span>
              ))}
              <button className="week-add" aria-label={`Put a recipe on ${label}`} onClick={() => setPicking(day)}>
                <Plus size={16} />
              </button>
            </div>
          )
        })}
      </div>
      {picking && (
        <Sheet label="Pick a recipe" onClose={() => setPicking(null)}>
          <h2 className="mb-3 font-serif text-2xl font-bold">
            {days.find((d) => d.day === picking)?.label === 'Today' ? 'Today' : `${days.find((d) => d.day === picking)?.label} ${days.find((d) => d.day === picking)?.date}`}
          </h2>
          <DnCard>
            {order.map((meal) => (
              <DnRow
                key={meal.id}
                title={meal.name}
                sub={meal.status === 'Want to cook' ? 'Want to cook' : undefined}
                onClick={() => put(picking, meal)}
              />
            ))}
          </DnCard>
        </Sheet>
      )}
    </section>
  )
}
