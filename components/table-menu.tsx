'use client'
// O1 (Round 89): what a diner sees after scanning the QR on the table — the menu, big and plain,
// with the restaurant's own posts (today's specials) on top. Counted as a "table QR scan" for the
// owner (totals only).
// O15 v2 (Round 99): drawn in the owner's chosen look (MenuView) from what they keep in Crumbs:
// their categories, sold out today, badges, size prices… Diners get a small bar on top: their
// diet (other dishes dim), the restaurant's own language, bigger text, which menu, and dishes
// that aren't served right now tucked away (Round 97's served-at times). Night mode, holiday
// decorations and "today" are worked out on the phone, so the hour-long cached page stays right.
import { logLink, rememberPendingAdd } from '@/lib/pending-add'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { goBack as back, isEmbedded } from '@/lib/back'
import Link from 'next/link'
import { Wordmark } from './wordmark'
import { MenuView } from './menu-view'
import { countTap } from '@/lib/taps'
import { restaurantPath, type PublicRestaurant } from '@/lib/public-page'
import { isNight, normalizeDesign, resolveLook, seasonFor, torontoMinutes } from '@/lib/menu-design'
import { buildTableMenu, decodePreview, mealAt, MEAL_LABEL, menuInSeason, menuOpenNow, menuWhen, tableMenus, torontoWeekday } from '@/lib/table-menu-data'
import { torontoToday } from '@/lib/holidays'
import { photoUrl } from '@/lib/photos'
import { ALLERGENS } from '@/lib/menu-design'
import { saveAllergens } from '@/lib/allergens'
import { useAllergens } from './use-allergens'
import { createClient } from '@/lib/supabase'
import { isDemo } from '@/lib/demo'
import { enablePush, pushIsOn, pushSupported } from '@/lib/push'
import { changeOrder, loadOrder, orderCount, orderLines, rememberOrderForLog, saveOrder, type Order } from '@/lib/my-order'
import { MyOrder } from './my-order'

function Pill({ on, onClick, children, label, t }: { on: boolean; onClick: () => void; children: React.ReactNode; label?: string; t: { ink: string; bg: string; line: string } }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} onClick={onClick}
      style={{ flex: 'none', minHeight: 36, padding: '6px 12px', borderRadius: 999, border: `1.5px solid ${on ? t.ink : t.line}`, background: on ? t.ink : 'transparent', color: on ? t.bg : t.ink, fontSize: 13.5, fontWeight: 700 }}>
      {children}
    </button>
  )
}

const noop = () => () => {}

function readPreview(): unknown {
  try {
    return decodePreview(new URLSearchParams(window.location.search).get('preview'))
  } catch {
    return null
  }
}

export function TableMenu({ data }: { data: PublicRestaurant }) {
  // an owner trying a look before saving it: shown only to them, and not counted as a scan
  const [preview, setPreview] = useState<unknown>(null)
  useEffect(() => {
    const p = readPreview()
    if (p) setTimeout(() => setPreview(p), 0)
    // the owner looking at it inside their tools isn't a diner scanning a table
    else if (!isEmbedded()) countTap(data.id, 'table_menu', data.claimed)
  }, [data.id, data.claimed])
  const design = useMemo(() => normalizeDesign(preview ?? data.menu_design, data.menu_theme), [preview, data.menu_design, data.menu_theme])
  // Round 101: a way back. Round 152: to the Crumbs screen you came from (a scan from the camera
  // has none, so it goes to the restaurant's Crumbs page); inside the owner tools, they have their own.
  const embedded = useSyncExternalStore(noop, isEmbedded, () => false)
  const goBack = () => back(data.city && data.slug ? restaurantPath(data.city, data.slug) : '/')
  // the phone's clock (not the server's: the page is kept for up to an hour)
  const [clock, setClock] = useState<Date | null>(null)
  useEffect(() => {
    const tick = () => setClock(new Date())
    const first = setTimeout(tick, 0)
    const every = setInterval(tick, 60_000)
    return () => { clearTimeout(first); clearInterval(every) }
  }, [])
  const [diet, setDiet] = useState<string | null>(null)
  const [local, setLocal] = useState(false)
  const [big, setBig] = useState(false)
  const [menuName, setMenuName] = useState<string | null>(null)
  const [wholeMenu, setWholeMenu] = useState(false)

  const today = clock ? torontoToday(clock) : null
  const meal = clock && !wholeMenu ? mealAt(torontoMinutes(clock)) : null
  const night = !!clock && isNight(design.night, clock)
  const look = useMemo(() => resolveLook(design, { night }), [design, night])
  // Round 103: the owner's menus that are in season (a summer menu appears by itself); the one
  // chosen, else the main menu
  // #392: TV menus aren't listed to diners (they open on the TV from their own link)
  const tabs = useMemo(() => tableMenus(data).filter((m) => m.def?.format !== 'tv' && (!m.def || !today || menuInSeason(m.def, today))), [data, today])
  const tab = tabs.find((m) => m.key === menuName) ?? tabs[0]
  const weekday = clock ? torontoWeekday(clock) : 0
  const servedNow = !tab?.def || !clock || !today || menuOpenNow(tab.def, today, weekday, torontoMinutes(clock))
  const built = useMemo(
    () => buildTableMenu(data, { today: today ?? '', meal, menu: tab?.key ?? '', logo: photoUrl(data.logo_path) }),
    [data, today, meal, tab?.key],
  )
  const season = today ? seasonFor(today, design) : null
  // #409 (Round 156): the diner's own allergen setting (off until they turn it on)
  const allergy = useAllergens()
  const [allergyOpen, setAllergyOpen] = useState(false)
  const avoid = built.allergens && allergy.on ? allergy.avoid : null
  // #408 (Round 159): My order, kept on this phone for today
  const [order, setOrder] = useState<Order>({ day: '', items: {} })
  const [orderOpen, setOrderOpen] = useState(false)
  useEffect(() => {
    if (!today || preview) return
    const t = setTimeout(() => setOrder(loadOrder(data.id, today)), 0)
    return () => clearTimeout(t)
  }, [data.id, today, preview])
  const changeMine = (id: string, by: number) =>
    setOrder((o) => {
      const next = changeOrder(o.day ? o : { day: today ?? '', items: {} }, id, by)
      saveOrder(data.id, next)
      return next
    })
  // every dish on every menu (an order can mix the lunch and drinks menus)
  const allDishes = useMemo(() => {
    const seen = new Map<string, { id: string; name: string; price: number | null; sized: boolean }>()
    for (const m of tableMenus(data))
      for (const sec of buildTableMenu(data, { today: today ?? '', meal: null, menu: m.key }).data.sections)
        for (const it of sec.items) if (!seen.has(it.id)) seen.set(it.id, { id: it.id, name: it.name, price: it.prices.find((p) => p !== null) ?? null, sized: it.prices.filter((p) => p !== null).length > 1 })
    return [...seen.values()]
  }, [data, today])
  const ordered = orderLines(order, allDishes)
  // #393: "Tell me when it's on" for coming-soon dishes, for people signed in to Crumbs
  const [uid, setUid] = useState<string | null>(null)
  const [watching, setWatching] = useState<Set<string>>(() => new Set())
  const hasComing = built.data.sections.some((sec) => sec.items.some((i) => i.comingSoon))
  useEffect(() => {
    if (!hasComing || preview) return
    if (isDemo()) {
      setTimeout(() => setUid('demo'), 0)
      return
    }
    let live = true
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data: auth }) => {
      if (!live || !auth.user) return
      setUid(auth.user.id)
      const { data: rows } = await supabase.from('dish_watches').select('dish_id')
      if (live && rows) setWatching(new Set(rows.map((r: { dish_id: string }) => r.dish_id)))
    })
    return () => { live = false }
  }, [hasComing, preview])
  async function watch(id: string) {
    const on = !watching.has(id)
    setWatching((cur) => { const n = new Set(cur); if (on) n.add(id); else n.delete(id); return n })
    if (uid === 'demo') return
    const supabase = createClient()
    const { error } = await supabase.rpc('watch_dish', { dish: id, on_: on })
    if (error) {
      setWatching((cur) => { const n = new Set(cur); if (on) n.delete(id); else n.add(id); return n })
      return
    }
    if (on && uid && pushSupported() && !(await pushIsOn())) enablePush(supabase, uid).catch(() => {})
  }
  const t = look.theme
  const bar = { ink: t.ink, bg: t.bg, line: t.line }

  return (
    <div className="table-menu min-h-dvh" style={{ background: look.style?.frame || look.layout === 'board' ? '#1C1C1E' : t.bg, color: t.ink }}>
      <div className="mx-auto flex max-w-[520px] flex-col">
        <nav aria-label="Menu options" className="sticky top-0 z-10 flex flex-col gap-2 px-3 py-2"
          style={{ background: `${t.bg}F2`, borderBottom: `1px solid ${t.line}`, backdropFilter: 'blur(6px)' }}>
          {tabs.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto" role="group" aria-label="Which menu">
              {tabs.map((m) => (
                <Pill key={m.key || 'main'} t={bar} on={tab?.key === m.key} onClick={() => setMenuName(m.key)}>{m.name}</Pill>
              ))}
            </div>
          )}
          {tab?.def && !servedNow && (
            <p className="m-0 text-xs font-semibold" style={{ color: t.muted }}>{tab.name} is served {menuWhen(tab.def)}.</p>
          )}
          {!!preview && (
            <p className="m-0 rounded-lg px-2 py-1 text-xs font-semibold" style={{ background: t.ink, color: t.bg }}>
              Preview of your unsaved look. Diners still see the saved one until you tap Save look.
            </p>
          )}
          <div className="flex gap-1.5 overflow-x-auto">
            {!embedded && <Pill t={bar} on={false} onClick={goBack} label="Back">‹ Back</Pill>}
            {/* #385 (Round 146): eating here? log it in Crumbs (adds the place if your group doesn't have it) */}
            {!preview && !embedded && (
              <Pill t={bar} on={false} onClick={() => { rememberPendingAdd(data.id, true); window.location.href = logLink(data.id) }} label="Log this visit on Crumbs">✓ Log visit</Pill>
            )}
            {built.diets.map((d) => (
              <Pill key={d} t={bar} on={diet === d} onClick={() => setDiet(diet === d ? null : d)}>{d}</Pill>
            ))}
            {built.hasLocal && <Pill t={bar} on={local} onClick={() => setLocal(!local)} label="Show names in the restaurant’s own language">{local ? 'English names' : 'Original names'}</Pill>}
            {built.allergens && (
              <Pill t={bar} on={!!avoid} onClick={() => setAllergyOpen(!allergyOpen)} label="Allergens">
                {avoid ? (avoid.length ? `Avoiding ${avoid.length}` : 'Allergens on') : 'Allergens'}
              </Pill>
            )}
            <Pill t={bar} on={big} onClick={() => setBig(!big)} label="Bigger text">A+</Pill>
          </div>
          {allergyOpen && built.allergens && (
            <div className="flex flex-col gap-2 rounded-2xl p-3" style={{ border: `1.5px solid ${t.line}` }}>
              <label className="flex items-center justify-between gap-3 text-sm font-bold">
                Show allergens on menus
                <input type="checkbox" className="size-5" checked={allergy.on} onChange={(e) => saveAllergens({ ...allergy, on: e.target.checked })} />
              </label>
              {allergy.on && (
                <>
                  <p className="m-0 text-xs" style={{ color: t.muted }}>Dishes with what you avoid fade out. Kept on this phone.</p>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="What you avoid">
                    {ALLERGENS.map((a) => {
                      const on = allergy.avoid.includes(a)
                      return (
                        <Pill key={a} t={bar} on={on} onClick={() => saveAllergens({ ...allergy, avoid: on ? allergy.avoid.filter((x) => x !== a) : [...allergy.avoid, a] })}>{a}</Pill>
                      )
                    })}
                  </div>
                </>
              )}
              <p className="m-0 text-xs" style={{ color: t.muted }}>From the restaurant. Always tell your server about allergies.</p>
            </div>
          )}
          {(built.notNow > 0 || wholeMenu) && (
            <p className="m-0 text-xs" style={{ color: t.muted }}>
              {wholeMenu ? 'Showing the whole menu. ' : `${MEAL_LABEL[mealAt(torontoMinutes(clock ?? new Date()))]} menu: ${built.notNow} dish${built.notNow === 1 ? '' : 'es'} served at other times. `}
              <button type="button" className="font-semibold underline" style={{ color: t.ink }} onClick={() => setWholeMenu(!wholeMenu)}>
                {wholeMenu ? 'Show what’s served now' : 'Show the whole menu'}
              </button>
            </p>
          )}
          {diet && <p className="m-0 text-xs" style={{ color: t.muted }}>Labels come from the restaurant. Always check with your server about allergies.</p>}
        </nav>
        <div style={{ zoom: big ? 1.18 : 1 }}>
          <MenuView data={built.data} design={design} look={look} season={season} diner={{ diet, local, avoid, watching, onWatch: uid ? watch : undefined, order: preview ? undefined : order.items, onOrder: preview ? undefined : (id) => (order.items[id] ? setOrderOpen(true) : changeMine(id, 1)) }} photoUrl={photoUrl} />
        </div>
        {orderCount(order) > 0 && !preview && (
          <div className="sticky bottom-0 z-10 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
            <button type="button" onClick={() => setOrderOpen(true)} className="flex w-full items-center justify-between rounded-full px-5 py-3 text-base font-bold shadow-lg"
              style={{ background: t.ink, color: t.bg }}>
              <span>My order · {orderCount(order)}</span>
              <span>{ordered.total > 0 ? `$${ordered.total.toFixed(2)}${ordered.unpriced ? '+' : ''}` : 'Open'}</span>
            </button>
          </div>
        )}
        {orderOpen && (
          <MyOrder name={data.name} lines={ordered.lines} total={ordered.total} unpriced={ordered.unpriced} onChange={changeMine} onClose={() => setOrderOpen(false)}
            onClear={() => { setOrder({ day: today ?? '', items: {} }); saveOrder(data.id, { day: today ?? '', items: {} }); setOrderOpen(false) }}
            onLog={embedded ? undefined : () => {
              rememberOrderForLog(ordered.lines)
              rememberPendingAdd(data.id, true)
              window.location.href = logLink(data.id)
            }} />
        )}
        <footer className="m-3 flex flex-col items-center gap-2 rounded-3xl bg-muted p-4 text-center text-sm text-foreground">
          <Wordmark height={22} />
          <p className="text-muted-foreground">
            Save {data.name}, rate your dishes and see what your friends loved.
          </p>
          {data.city && data.slug && (
            <Link className="primary w-full" href={restaurantPath(data.city, data.slug)}>
              See {data.name} on Crumbs
            </Link>
          )}
        </footer>
      </div>
    </div>
  )
}
