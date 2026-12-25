'use client'
// #77 Home cooking: meals you make yourselves, kept apart from restaurants.
import { PLACE_FOR, TYPED_FOR, keep, kept, keptUnder } from '@/lib/resume'
import { doing } from '@/lib/restarts'
import { MotionList } from './motion-list'
import { Gatherings } from './gatherings'
import { WeekPlan } from './week-plan'
import { EmptyCard, HomeArt } from './empty-art'
import { track } from '@/lib/analytics'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpDown,
  ChefHat,
  ChevronDown,
  ChevronRight,
  Dices,
  Plus,
  ShoppingCart,
  Utensils,
} from 'lucide-react'
import { toast } from 'sonner'
import type { Group, HomeMeal, Place, Profile } from '@/hooks/use-crumbs-data'
import { lastCooked, mealAverage } from '@/lib/meals'
import { MealSheet } from './meal-sheet'
import { RecipeFinder, SavedRecipes } from './public-recipes'
import { Search } from 'lucide-react'
import { haptic } from '@/lib/motion'
import { undoableDelete } from '@/lib/undoable'
import { timeAgo } from './social'
import { UnderlineTabs } from './underline-tabs'
import { Sheet } from './sheet'
import { OutOf, PfHead, PfStrip, PhotoCard, Photo } from './photo-first'
import { ShoppingList } from './recipe-extras'

const today = () => new Date().toISOString().slice(0, 10)
export { mealAverage } from '@/lib/meals'

const HOME_FILTERS = ['All', 'Cooked', 'Want to cook', 'Shared'] as const

type HomeOpen = { group: string; openId: string | null; adding: boolean; name: string; status: HomeMeal['status'] }

export function HomeTab({
  meals,
  setMeals,
  groupId,
  groups = [],
  userId,
  names,
  members,
  supabase,
  demo,
  v4,
  places = [],
}: {
  /** #123 to compare a meal with the restaurant dish it came from */
  places?: Place[]
  meals: HomeMeal[]
  setMeals: (update: (current: HomeMeal[]) => HomeMeal[]) => void
  groupId: string
  /** Round 81: your spaces, for a recipe's "Who can see it" */
  groups?: Group[]
  userId?: string
  names: Record<string, string>
  members: Profile[]
  supabase: any
  demo: boolean
  v4: boolean
}) {
  const [filter, setFilter] = useState<'All' | 'Cooked' | 'Want to cook' | 'Shared'>('All')
  const [shopping, setShopping] = useState(false)
  // Our kitchen (your group's meals and recipes) vs everyone else's recipes on Crumbs
  const [section, setSection] = useState<'ours' | 'everyone' | 'saved'>('ours')
  // What kind of dish (Dessert, Soup…) — only kinds you've used show as filters.
  const [kind, setKind] = useState<string | null>(null)
  const kinds = [...new Set(meals.map((m) => m.kind).filter((k): k is string => !!k))]
  const [everyoneQuery, setEveryoneQuery] = useState('')
  // How your shared recipes are doing on Crumbs (average and count of everyone's ratings)
  const [crumbsScores, setCrumbsScores] = useState<Record<string, { avg: number; n: number }>>({})
  const sharedIds = meals
    .filter((m) => m.recipe_public)
    .map((m) => m.id)
    .sort()
    .join(',')
  useEffect(() => {
    let cancelled = false
    if (demo || !sharedIds) return
    supabase
      .from('recipe_reviews')
      .select('meal_id,score')
      .in('meal_id', sharedIds.split(','))
      .then(({ data }: any) => {
        if (cancelled || !data) return
        const out: Record<string, { avg: number; n: number }> = {}
        for (const r of data) {
          const hit = (out[r.meal_id] ??= { avg: 0, n: 0 })
          hit.avg = (hit.avg * hit.n + r.score) / (hit.n + 1)
          hit.n += 1
        }
        setCrumbsScores(out)
      })
    return () => {
      cancelled = true
    }
  }, [sharedIds, demo, supabase])
  const [sort, setSort] = useState<'Newest' | 'Top rated' | 'Cooked lately'>('Newest')
  const homeCounts = {
    All: meals.length,
    Cooked: meals.filter((m) => m.status === 'Cooked').length,
    'Want to cook': meals.filter((m) => m.status === 'Want to cook').length,
    Shared: meals.filter((m) => m.recipe_public).length,
  }
  // Round 166: what was open and typed, if the phone restarted Crumbs
  const [back] = useState(() => {
    const saved = demo ? null : kept<HomeOpen>('home', PLACE_FOR)
    return saved?.group === groupId ? saved : null
  })
  const [adding, setAdding] = useState(!!back?.adding)
  const [name, setName] = useState(() => back?.name || (demo ? '' : (kept<string>('new-meal', TYPED_FOR) ?? '')))
  const [status, setStatus] = useState<HomeMeal['status']>(back?.status ?? 'Cooked')
  const [busy, setBusy] = useState(false)
  const [openId, setOpenId] = useState<string | null>(back?.openId ?? null)
  // #123 search your meals and recipes shared on Crumbs
  const [query, setQuery] = useState('')
  // Round 168: recipes with changes you haven't saved say so in the list
  const [drafts, setDrafts] = useState<string[]>([])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!demo && !openId) setDrafts(keptUnder('meal-', TYPED_FOR))
  }, [demo, openId])
  useEffect(() => {
    if (!demo) keep('new-meal', name.trim() ? name : null)
  }, [demo, name])
  const listed = meals.find((meal) => meal.id === openId) ?? null
  // An answer that left before the recipe was saved can miss it for a moment: keep it open anyway.
  const [lastOpen, setLastOpen] = useState<HomeMeal | null>(null)
  if (listed && listed !== lastOpen) setLastOpen(listed)
  const open = listed ?? (openId && lastOpen?.id === openId ? lastOpen : null)
  useEffect(() => {
    if (demo) return
    keep('home', openId || adding ? { group: groupId, openId, adding, name, status } : null)
    doing(openId ? 'Home, a recipe is open' : adding ? 'Home, adding a meal' : 'Home')
  }, [demo, groupId, openId, adding, name, status])

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const list = meals.filter(
      (meal) =>
        (filter === 'All' ||
          (filter === 'Shared' ? !!meal.recipe_public : meal.status === filter)) &&
        (!kind || meal.kind === kind) &&
        (!needle ||
          [
            meal.name,
            meal.notes,
            meal.recipe,
            meal.kind,
            meal.cuisine,
            ...(meal.ingredients ?? []).map((i) => i.item),
          ].some((t) => t?.toLowerCase().includes(needle))),
    )
    if (sort === 'Top rated') return [...list].sort((a, b) => mealAverage(b) - mealAverage(a))
    if (sort === 'Cooked lately')
      return [...list].sort((a, b) => (lastCooked(b) ?? '').localeCompare(lastCooked(a) ?? ''))
    return [...list].sort((a, b) => b.created_at.localeCompare(a.created_at))
  }, [meals, filter, sort, query, kind])

  if (!v4 && !demo)
  return (
      <div className="surface flex flex-col items-center gap-2 text-center">
        <ChefHat size={36} className="text-primary" />
        <h3 className="font-serif text-2xl font-bold">Home cooking</h3>
        <p className="text-sm text-muted-foreground">
          Log the meals you cook together, rate them and remember the recipes. This unlocks with the
          next Crumbs update.
        </p>
      </div>
    )

  async function add() {
    if (!name.trim() || !userId) return
    setBusy(true)
    try {
      let meal: HomeMeal = {
        id: crypto.randomUUID(),
        group_id: groupId,
        name: name.trim(),
        status,
        verdict: null,
        recipe_url: null,
        notes: null,
        photo_path: null,
        dietary: [],
        spice: null,
        created_by: userId,
        created_at: new Date().toISOString(),
        home_meal_ratings: [],
        home_meal_cooks: [],
      }
      if (!demo) {
        const { data, error } = await supabase
          .from('home_meals')
          .insert({ group_id: groupId, name: meal.name, status, created_by: userId })
          .select(
            '*,home_meal_ratings(user_id,score,notes),home_meal_cooks(id,meal_id,cooked_on,cooked_by)',
          )
          .single()
        if (error) throw error
        meal = data
      }
      if (status === 'Cooked') {
        const cook = await logCook(meal, true)
        if (cook) meal = { ...meal, home_meal_cooks: [cook] }
      }
      // (the live update may have brought it in already)
      setMeals((current) => [meal, ...current.filter((m) => m.id !== meal.id)])
      track('home_meal_added', { status })
      haptic('success')
      setName('')
      setAdding(false)
      setOpenId(meal.id)
    } catch (error: any) {
      toast.error(error?.message || 'Could not add that meal')
    } finally {
      setBusy(false)
    }
  }

  async function logCook(meal: HomeMeal, quiet = false) {
    const row = {
      id: crypto.randomUUID(),
      meal_id: meal.id,
      cooked_on: today(),
      cooked_by: userId ?? null,
    }
    if (demo) return row
    const { data, error } = await supabase
      .from('home_meal_cooks')
      .insert({ meal_id: meal.id, cooked_on: row.cooked_on, cooked_by: userId, created_by: userId })
      .select('id,meal_id,cooked_on,cooked_by')
      .single()
    if (error) {
      if (!quiet) toast.error(error.message)
      return null
    }
    return data
  }

  function surprise() {
    const pool = meals.filter((meal) => meal.verdict !== 'never')
    const wish = pool.filter((meal) => meal.status === 'Want to cook')
    const pick = (wish.length ? wish : pool)[
      Math.floor(Math.random() * (wish.length ? wish : pool).length)
    ]
    if (!pick) return toast('Add a few meals first')
    haptic('celebrate')
    setOpenId(pick.id)
  }

  return (
    <div className="flex flex-col gap-4">
      {(v4 || demo) && (
        // Round 107: plain words under the Places · Lists · Home switch (not a second switch)
        <UnderlineTabs
          label="Our kitchen, everyone's recipes or saved recipes"
          value={section}
          tabs={[
            { id: 'ours', label: 'Our kitchen' },
            { id: 'everyone', label: 'Everyone’s' },
            { id: 'saved', label: 'Saved' },
          ]}
          onChange={(s) => {
            haptic('tap')
            setSection(s as typeof section)
          }}
        />
      )}
      {section === 'saved' ? (
        <div key="saved" className="tab-pane tab-from-right flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Recipes from other people you saved (tap 🔖 on any shared recipe).
          </p>
          <SavedRecipes supabase={supabase} demo={demo} />
        </div>
      ) : section === 'everyone' ? (
        <div key="everyone" className="tab-pane tab-from-right flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Home recipes other people shared on Crumbs. Rate one and leave a tip to make it better.
          </p>
          <label className="field flex items-center gap-2">
            <Search size={16} className="shrink-0 text-muted-foreground" />
            <input
              className="min-w-0 flex-1 bg-transparent outline-none"
              aria-label="Search recipes on Crumbs"
              placeholder="Search recipes on Crumbs"
              value={everyoneQuery}
              onChange={(event) => setEveryoneQuery(event.target.value)}
            />
          </label>
          <RecipeFinder supabase={supabase} demo={demo} query={everyoneQuery} />
        </div>
      ) : (
        <div key="ours" className="tab-pane tab-from-left flex flex-col gap-4">
          {/* Round 107: search with the + beside it, then Surprise me and the shopping list */}
          <div className="flex gap-2">
            <label className="field flex flex-1 items-center gap-2">
              <Search size={16} className="shrink-0 text-muted-foreground" />
              <input
                className="min-w-0 flex-1 bg-transparent outline-none"
                aria-label="Search our meals"
                placeholder="Search our meals and recipes"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <button className="primary size-12 shrink-0" aria-label="Add a meal" onClick={() => setAdding(true)}>
              <Plus />
            </button>
          </div>
          <div className="flex gap-2">
            <button className="secondary flex-1" onClick={surprise}>
              <Dices size={18} className="text-primary" /> Surprise me
            </button>
            {/* U9 (Round 88): your own shopping list */}
            <button className="secondary flex-1" onClick={() => setShopping(true)}>
              <ShoppingCart size={18} className="text-primary" /> Shopping list
            </button>
          </div>
          {/* #416 (Round 159): potlucks, dinner parties, BBQs */}
          {!query.trim() && groupId && (
            <Gatherings groupId={groupId} userId={userId} names={names} members={members} supabase={supabase} demo={demo} />
          )}
          {/* #327 (Round 128): this week's meals */}
          {!query.trim() && groupId && (
            <WeekPlan meals={meals} groupId={groupId} supabase={supabase} demo={demo} onOpen={(meal) => setOpenId(meal.id)} />
          )}
          {adding && (
            <Sheet label="Add a meal" onClose={() => setAdding(false)}>
              <div className="flex flex-col gap-4">
                <h2 className="font-serif text-2xl">Add a meal</h2>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted-foreground">
                  What did you make?
                  <input
                    autoFocus
                    className="field"
                    placeholder="e.g. Sunday lasagna"
                    maxLength={120}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    onKeyDown={(event) => event.key === 'Enter' && add()}
                  />
                </label>
                <UnderlineTabs
                  seg
                  label="Made it or want to cook it"
                  value={status}
                  tabs={[
                    { id: 'Cooked', label: 'We made it' },
                    { id: 'Want to cook', label: 'Want to cook' },
                  ]}
                  onChange={(item) => setStatus(item as typeof status)}
                />
                <p className="text-sm text-muted-foreground">
                  It opens right after, so you can add a photo, the recipe and your ratings.
                </p>
                <button className="primary" disabled={busy || !name.trim()} onClick={add}>
                  {busy ? 'Adding…' : 'Add it'}
                </button>
              </div>
            </Sheet>
          )}
          {shopping && <ShoppingList supabase={supabase} demo={demo} onClose={() => setShopping(false)} />}
          {/* Round 107: the filters as pills (the picked one plum) */}
          <div className="status-words" role="group" aria-label="Show meals">
            {HOME_FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={filter === item}
                className={filter === item ? 'status-word status-word-on' : 'status-word'}
                onClick={() => {
                  if (item !== filter) haptic('select')
                  setFilter(item)
                }}
              >
                {item}
                {meals.length > 0 && item !== 'All' ? ` ${homeCounts[item]}` : ''}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="pick-pill">
              <ArrowUpDown size={15} aria-hidden="true" />
              <span aria-hidden="true">{sort}</span>
              <select
                aria-label="Sort by"
                value={sort}
                onChange={(event) => {
                  haptic('select')
                  setSort(event.target.value as typeof sort)
                }}
              >
                {(['Newest', 'Top rated', 'Cooked lately'] as const).map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </label>
            {kinds.length > 0 && (
              <label className={`pick-pill ${kind ? 'pick-pill-on' : ''}`}>
                <Utensils size={15} aria-hidden="true" />
                <span aria-hidden="true">{kind ?? 'All kinds'}</span>
                <select
                  aria-label="Kind of dish"
                  value={kind ?? ''}
                  onChange={(event) => {
                    haptic('select')
                    setKind(event.target.value || null)
                  }}
                >
                  <option value="">All kinds</option>
                  {kinds.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </label>
            )}
            {(filter !== 'All' || kind || sort !== 'Newest') && (
              <button
                type="button"
                className="text-sm font-semibold text-primary"
                onClick={() => {
                  haptic('tap')
                  setFilter('All')
                  setKind(null)
                  setSort('Newest')
                }}
              >
                Reset
              </button>
            )}
          </div>
          {shown.length ? (
            // Round 107: Want to cook as photo cards, the rest as rows with a round photo
            (() => {
              const split = filter === 'All' && !kind && sort === 'Newest' && !query.trim()
              const want = split ? shown.filter((m) => m.status === 'Want to cook') : []
              const rest = split ? shown.filter((m) => m.status !== 'Want to cook') : shown
              return (
                <>
                  {want.length > 0 && (
                    <section className="flex flex-col gap-3">
                      <PfHead
                        title="Want to cook"
                        action={`See all ${want.length}`}
                        onAction={() => setFilter('Want to cook')}
                      />
                      <PfStrip>
                        {want.map((meal) => (
                          <PhotoCard
                            key={meal.id}
                            title={meal.name}
                            sub={drafts.includes(meal.id) ? 'Draft not saved' : [meal.kind, meal.cuisine].filter(Boolean).join(' · ') || undefined}
                            path={meal.photo_path}
                            seed={meal.name}
                            onClick={() => setOpenId(meal.id)}
                          />
                        ))}
                      </PfStrip>
                    </section>
                  )}
                  {rest.length > 0 && (
                    <section className="flex flex-col gap-2">
                      {split && <PfHead title="Cooked" />}
                      <MotionList className="pf-group" ids={rest.map((m) => m.id)}>
                        {rest.map((meal) => {
                          const avg = mealAverage(meal)
                          const last = lastCooked(meal)
                          const made = meal.home_meal_cooks.length
                          const extra = [
                            drafts.includes(meal.id) ? 'Draft not saved' : null,
                            meal.verdict === 'again'
                              ? '👍 Make again'
                              : meal.verdict === 'never'
                                ? '👎 Never again'
                                : null,
                            meal.recipe_public
                              ? `Shared${
                                  crumbsScores[meal.id]
                                    ? ` · ${crumbsScores[meal.id].avg.toFixed(1)}★ from ${crumbsScores[meal.id].n} on Crumbs`
                                    : demo
                                      ? ' · 4.3★ from 3 on Crumbs'
                                      : ''
                                }`
                              : null,
                            !split && meal.status === 'Want to cook' ? 'Want to cook' : null,
                          ].filter(Boolean)
                          return (
                            <button
                              key={meal.id}
                              type="button"
                              className="place-row text-left"
                              aria-label={`Open ${meal.name}`}
                              onClick={() => setOpenId(meal.id)}
                            >
                              <Photo path={meal.photo_path} seed={meal.name} alt="" className="place-thumb" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-serif text-lg leading-tight">{meal.name}</span>
                                <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                                  {[
                                    [meal.kind, meal.cuisine].filter(Boolean).join(' · ') || null,
                                    made
                                      ? `made ${made === 1 ? 'once' : `${made}×`} · last ${timeAgo(`${last}T12:00:00`)}`
                                      : 'not made yet',
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                                {extra.length > 0 && (
                                  <span className="mt-0.5 block truncate text-xs font-semibold text-primary">
                                    {extra.join(' · ')}
                                  </span>
                                )}
                              </span>
                              {avg > 0 && <OutOf value={avg.toFixed(1)} />}
                              <ChevronRight size={17} className="place-row-chev" aria-hidden="true" />
                            </button>
                          )
                        })}
                      </MotionList>
                    </section>
                  )}
                </>
              )
            })()
          ) : (
            <EmptyCard
              art={<HomeArt />}
              title={meals.length ? 'Nothing here yet' : 'No home meals yet'}
              action={meals.length ? undefined : { label: 'Add a meal', onClick: () => setAdding(true) }}
            >
              Add what you cook together and what you want to try making.
            </EmptyCard>
          )}
        </div>
      )}
      {open && (
        <MealSheet
          meal={open}
          places={places}
          v4={v4 || demo}
          userId={userId}
          names={names}
          members={members}
          groupId={groupId}
          groups={groups}
          supabase={supabase}
          demo={demo}
          onClose={() => setOpenId(null)}
          onVersion={(made) => {
            if (made.group_id === groupId) {
              setMeals((current) => [made, ...current.filter((m) => m.id !== made.id)])
              setOpenId(made.id)
              toast.success('Your own version. Change anything in Edit')
            } else {
              toast.success('Your own version is in My Crumbs')
            }
          }}
          onRemoved={() => {
            const removed = open.id
            setOpenId(null)
            setMeals((current) => current.filter((m) => m.id !== removed))
          }}
          onUpdate={(next) =>
            setMeals((current) => current.map((m) => (m.id === next.id ? next : m)))
          }
          onCook={async () => {
            const cook = await logCook(open)
            if (!cook) return
            haptic('success')
            toast.success('Logged')
            setMeals((current) =>
              current.map((m) =>
                m.id === open.id
                  ? { ...m, status: 'Cooked', home_meal_cooks: [...m.home_meal_cooks, cook] }
                  : m,
              ),
            )
            if (open.status !== 'Cooked' && !demo)
              await supabase.from('home_meals').update({ status: 'Cooked' }).eq('id', open.id)
          }}
          onRemoveCook={async (cookId) => {
            const before = open.home_meal_cooks
            setMeals((current) =>
              current.map((m) =>
                m.id === open.id
                  ? { ...m, home_meal_cooks: m.home_meal_cooks.filter((c) => c.id !== cookId) }
                  : m,
              ),
            )
            if (demo) return
            const { error } = await supabase.from('home_meal_cooks').delete().eq('id', cookId)
            if (error) {
              toast.error(error.message)
              setMeals((current) =>
                current.map((m) => (m.id === open.id ? { ...m, home_meal_cooks: before } : m)),
              )
            } else toast('Entry removed')
          }}
          onDelete={() => {
            const removed = open
            setOpenId(null)
            undoableDelete({
              id: removed.id,
              message: `Deleted ${removed.name}`,
              hide: () => setMeals((current) => current.filter((m) => m.id !== removed.id)),
              restore: () => setMeals((current) => [removed, ...current]),
              commit: async () => {
                if (demo) return null
                const { error } = await supabase.from('home_meals').delete().eq('id', removed.id)
                return error
              },
            })
          }}
        />
      )}
    </div>
  )
}
