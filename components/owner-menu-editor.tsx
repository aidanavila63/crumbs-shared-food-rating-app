'use client'
// The owner's menu. Round 99 brought categories and the table-menu details; Round 103 makes it
// calmer: categories open when you tap them, each dish has a sold-out switch, and a dish or a
// category opens its own page (beside the list on a computer). Categories are what sort the menu
// (Starters, Pizza, Flavours of the day…), so the old Starter/Main buttons are gone; a dish shows
// only the extras its category's view uses (a colour for swatches and chips, a photo for photo
// cards). Menus with their own days, hours and seasons are in OwnerMenus at the bottom.
import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Copy, Link2, Plus, Search, Trash2, Tv, X } from 'lucide-react'
import { askText } from '@/lib/ask'
import { toast } from 'sonner'
import {
  dishKey, menuDef, ownerEditDish, shareDishes, sortMenu, type MenuDish, type MenuSection, type OwnerMenuRow,
} from '@/lib/restaurants'
import { ALLERGENS, BADGES, DEFAULT_DESIGN, DIET_FILTERS, EFFECTS, normalizeDisplay, normHex, type EffectId, type MenuDesign, type SectionDisplay } from '@/lib/menu-design'
import { ScheduleDish } from './owner-schedule'
import { MAIN_MENU_ID, menuWhen } from '@/lib/table-menu-data'
import { torontoToday } from '@/lib/holidays'
import { refreshPublicPages } from '@/lib/refresh-public'
import { menuDishes } from '@/lib/ocr-parse'
import { haptic } from '@/lib/motion'
import { ReadPhotoButton } from './photo-reader'
import { PhotoButton } from './photo-button'
import { Sheet } from './sheet'
import { OsCheck, OsField, OsGroup, OsPageHead, OsRow, OsSegmented, OsSwitch, OsToggleRow, OsValue, useWide } from './owner-ui'

const effectLabel = (id: string) => EFFECTS.find((e) => e[0] === id)?.[1] ?? 'Standard list'
const money = (n: number | null | undefined) => (n === null || n === undefined ? '' : `$${Number(n).toFixed(Number(n) % 1 ? 2 : 0)}`)
const readPrice = (text: string) => {
  const n = Number(text.replace(/[^0-9.]/g, ''))
  return text.trim() && Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}
const notOnYet = (message: string, what = 'Menu categories') =>
  /owner_dish_look|owner_menu|owner_dish_sold_out|owner_dish_daily|owner_dish_more|owner_ask_menu_photo|restaurant_menu|schema cache|PGRST202|PGRST205/i.test(message) ? `${what} aren’t switched on yet` : message
/** #389 (Round 156): is this dish on today in an "of the day" category? */
export const dailyOn = (d: MenuDish, display: SectionDisplay, today: string) => !!d.daily_on && (display.keep || d.daily_on === today)
const SPICE: [number, string][] = [[0, 'None'], [1, 'Mild'], [2, 'Medium'], [3, 'Hot']]
const MAIN_FEW: EffectId[] = ['list', 'sizes', 'swatches', 'chips', 'ladder', 'addons', 'photos', 'daily']
/** views that need a colour per dish, a photo per dish, size names */
const USES_COLOUR: EffectId[] = ['swatches', 'chips']
const USES_SIZES: EffectId[] = ['sizes', 'ladder']

type View = { kind: 'list' } | { kind: 'dish'; id: string } | { kind: 'cat'; id: string | null }

export function OwnerMenu({
  restaurantId,
  menu,
  sections,
  menus,
  supabase,
  demo,
  onMenu,
  onSections,
  onChanged,
  openPage,
  selected = MAIN_MENU_ID,
  onSelect,
  options = DEFAULT_DESIGN,
}: {
  /** Round 156: the owner's menu options (allergen chart, coming soon) */
  options?: MenuDesign
  /** Round 153: the menu being built (Main or one from Menus & times); each has its own categories */
  selected?: string
  onSelect?: (menuId: string) => void
  restaurantId: string
  menu: MenuDish[]
  sections: MenuSection[]
  menus: OwnerMenuRow[]
  supabase: any
  demo: boolean
  onMenu: (menu: MenuDish[]) => void
  onSections: (sections: MenuSection[]) => void
  onChanged: () => Promise<void>
  openPage?: (page: string) => void
}) {
  const wide = useWide()
  const [view, setView] = useState<View>({ kind: 'list' })
  const [open, setOpen] = useState<Set<string>>(() => new Set(sections.length === 1 ? [sections[0].id] : []))
  const [reorder, setReorder] = useState(false)
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState<{ section: string | null; name: string; price: string } | null>(null)
  const today = torontoToday()
  const allOrdered = useMemo(() => [...sections].sort((a, b) => a.position - b.position), [sections])
  // Round 153: only the chosen menu's categories (Main = categories not on another menu)
  const isMain = selected === MAIN_MENU_ID || !menus.some((m) => m.id === selected)
  const onThisMenu = (s: MenuSection) => (isMain ? !s.menu_id || s.menu_id === MAIN_MENU_ID : s.menu_id === selected)
  const ordered = allOrdered.filter(onThisMenu)
  const thisMenuName = isMain ? 'Main menu' : menus.find((m) => m.id === selected)?.name ?? 'This menu'
  const byPos = (a: MenuDish, b: MenuDish) => (a.position ?? 1e4) - (b.position ?? 1e4) || a.name.localeCompare(b.name)
  const dishMenus = (d: MenuDish) => (d.menu_ids?.length ? d.menu_ids : null)
  const inSection = (sid: string | null) =>
    (sid
      ? menu.filter((d) => d.section_id === sid)
      : menu.filter((d) => (!d.section_id || !sections.some((s) => s.id === d.section_id)) && (dishMenus(d) ? dishMenus(d)!.includes(isMain ? MAIN_MENU_ID : selected) : isMain))
    ).sort(byPos)
  // dishes in another menu's category that were also put on this one from the dish
  const borrowed = menu
    .filter((d) => d.section_id && sections.some((s) => s.id === d.section_id) && !ordered.some((s) => s.id === d.section_id) && dishMenus(d)?.includes(isMain ? MAIN_MENU_ID : selected))
    .sort(byPos)

  async function rpc(name: string, args: Record<string, unknown>, what?: string) {
    const { data, error } = await supabase.rpc(name, args)
    if (error) throw new Error(notOnYet(error.message ?? '', what))
    return data
  }
  const done = async (message?: string) => {
    if (!demo) {
      await onChanged()
      refreshPublicPages('restaurant')
    }
    haptic('success')
    if (message) toast.success(message)
  }

  async function soldOut(dish: MenuDish) {
    const now = dish.sold_out_on === today
    try {
      if (!demo) await rpc('owner_dish_sold_out', { target_dish: dish.id, sold: !now }, '“Sold out today”')
      onMenu(menu.map((d) => (d.id === dish.id ? { ...d, sold_out_on: now ? null : today } : d)))
      if (!demo) refreshPublicPages('restaurant')
      toast.success(now ? `${dish.name} is back on` : `${dish.name}: sold out for today`)
    } catch (error: any) {
      toast.error(error?.message || 'Could not do that')
    }
  }
  // #389: switch a dish on or off for today in an "of the day" category
  async function daily(dish: MenuDish, display: SectionDisplay) {
    const on = dailyOn(dish, display, today)
    try {
      if (!demo) await rpc('owner_dish_daily', { target_dish: dish.id, on_: !on }, '“Of the day”')
      onMenu(menu.map((d) => (d.id === dish.id ? { ...d, daily_on: on ? null : today } : d)))
      if (!demo) refreshPublicPages('restaurant')
      haptic('tap')
    } catch (error: any) {
      toast.error(error?.message || 'Could not do that')
    }
  }
  async function move(kind: 'cat' | 'dish', list: { id: string }[], i: number, by: -1 | 1) {
    const next = [...list]
    const j = i + by
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    const pos = new Map(next.map((d, k) => [d.id, k]))
    if (kind === 'cat') onSections(sections.map((s) => (pos.has(s.id) ? { ...s, position: pos.get(s.id)! } : s)))
    else onMenu(menu.map((d) => (pos.has(d.id) ? { ...d, position: pos.get(d.id)! } : d)))
    try {
      if (!demo) {
        await rpc('owner_menu_order', { target: restaurantId, section_ids: kind === 'cat' ? next.map((x) => x.id) : null, dish_ids: kind === 'dish' ? next.map((x) => x.id) : null })
        refreshPublicPages('restaurant')
      }
    } catch (error: any) {
      toast.error(error?.message || 'Could not move that')
    }
  }
  async function add(dishes: { name: string; price?: number | null }[], how: 'photo' | 'manual', section: string | null = null) {
    if (!dishes.length) return
    try {
      if (demo) {
        onMenu(sortMenu([...menu, ...dishes.map((d, i) => ({
          id: `demo-owned-new-${Date.now()}-${i}`, restaurant_id: restaurantId, name: d.name, name_key: dishKey(d.name), price: d.price ?? null,
          description: null, course: null, dietary: [], source: how, owner_ok: true, confirms: 0, flags: 0,
          price_checked_at: new Date().toISOString(), section_id: section, position: 1e4,
          menu_ids: section || isMain ? null : [selected],
        }))]))
      } else {
        await shareDishes(supabase, restaurantId, dishes, how)
        if ((section || !isMain) && dishes.length === 1) {
          const { data } = await supabase.from('restaurant_dishes').select('id').eq('restaurant_id', restaurantId).eq('name_key', dishKey(dishes[0].name)).maybeSingle()
          if (data?.id) await rpc('owner_dish_look', { target_dish: data.id, section, size_prices: null, dish_badges: null, dish_diet: null, dish_swatch: null, local: null, dish_spice: null, pairs: null, photo: null, dish_menus: section || isMain ? null : [selected] })
        }
      }
      await done(`Added ${dishes.length === 1 ? dishes[0].name : `${dishes.length} dishes`}`)
      setAdding(null)
    } catch (error: any) {
      toast.error(error?.message || 'Could not add that')
    }
  }

  // ---------- the list ----------
  const dishRow = (d: MenuDish, list: MenuDish[], i: number, display?: SectionDisplay) => {
    const sold = d.sold_out_on === today
    const isDaily = display?.effect === 'daily'
    const onToday = isDaily && dailyOn(d, display!, today)
    const price = d.prices?.length ? d.prices.map(money).join(' / ') : money(d.price)
    const quiet = [...(d.badges ?? []), ...(d.dietary ?? []), d.spice ? ['', 'Mild', 'Medium', 'Hot'][d.spice] : ''].filter(Boolean).join(' · ')
    const selected = view.kind === 'dish' && view.id === d.id
    return (
      <div key={d.id} className={`os-dish ${selected ? 'os-selected' : ''}`}>
        {reorder && (
          <span className="flex flex-col">
            <button type="button" className="icon-btn !h-6 !w-7" aria-label={`Move ${d.name} up`} disabled={i === 0} onClick={() => move('dish', list, i, -1)}><ArrowUp size={13} /></button>
            <button type="button" className="icon-btn !h-6 !w-7" aria-label={`Move ${d.name} down`} disabled={i === list.length - 1} onClick={() => move('dish', list, i, 1)}><ArrowDown size={13} /></button>
          </span>
        )}
        <button type="button" className="os-dish-main" onClick={() => setView({ kind: 'dish', id: d.id })} aria-label={`Edit ${d.name}`}>
          <span className="flex items-baseline gap-2">
            {d.swatch && <span aria-hidden="true" className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: d.swatch }} />}
            <span className={`font-medium ${sold ? 'text-muted-foreground line-through' : ''}`}>{d.name}</span>
            {price && <span className="text-sm text-muted-foreground">{price}</span>}
          </span>
          {d.hidden ? (
            <span className="os-sub font-semibold text-primary">Members say this isn’t on the menu any more</span>
          ) : quiet ? (
            <span className="os-sub">{quiet}</span>
          ) : null}
        </button>
        {isDaily ? (
          <span className="flex flex-col items-center gap-0.5">
            <span className={`text-[10px] font-bold uppercase tracking-wide ${onToday ? 'text-[#1E6B3C]' : 'text-muted-foreground'}`}>{display!.keep ? 'On' : 'Today'}</span>
            <OsSwitch on={onToday} onChange={() => daily(d, display!)} label={`${d.name} on ${display!.keep ? 'the menu' : 'today'}`} />
          </span>
        ) : (
          <span className="flex flex-col items-center gap-0.5">
            <span className={`text-[10px] font-bold uppercase tracking-wide ${sold ? 'text-[#B3261E]' : 'text-muted-foreground'}`}>Sold out</span>
            <OsSwitch on={sold} onChange={() => soldOut(d)} label={`${d.name} sold out today`} />
          </span>
        )}
      </div>
    )
  }
  const addRow = (sid: string | null) =>
    adding && adding.section === sid ? (
      <form className="os-add" onSubmit={(e) => { e.preventDefault(); if (adding.name.trim()) add([{ name: adding.name.trim(), price: readPrice(adding.price) }], 'manual', sid) }}>
        <input className="field min-w-0 flex-1" autoFocus aria-label="Dish name" placeholder="Dish name" maxLength={120} value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} />
        <input className="field !w-20" aria-label="Price" inputMode="decimal" placeholder="$" value={adding.price} onChange={(e) => setAdding({ ...adding, price: e.target.value })} />
        <button className="os-pill-btn" disabled={!adding.name.trim()}>Add</button>
        <button type="button" className="icon-btn !h-9 !w-9" aria-label="Cancel" onClick={() => setAdding(null)}><X size={16} /></button>
      </form>
    ) : (
      <button type="button" className="os-link" onClick={() => setAdding({ section: sid, name: '', price: '' })}><Plus size={17} />Add a dish</button>
    )

  const q = query.trim().toLowerCase()
  const found = q ? menu.filter((d) => d.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name)) : []
  const loose = inSection(null)
  const picker = menus.length > 0 && onSelect && (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Which menu">
      {[{ id: MAIN_MENU_ID, name: 'Main menu' }, ...menus].map((m) => {
        const on = m.id === MAIN_MENU_ID ? isMain : m.id === selected
        return (
          <button key={m.id} type="button" aria-pressed={on} className={`chip ${on ? 'chip-active' : ''}`}
            onClick={() => { onSelect(m.id); setQuery(''); setAdding(null) }}>
            {m.name}
          </button>
        )
      })}
      {openPage && <button type="button" className="chip" onClick={() => openPage('menus')}><Plus size={15} /> New menu</button>}
    </div>
  )
  const list = (
    <div className="flex min-w-0 flex-col gap-4">
      {picker}
      <div className="flex items-center gap-2">
        <label className="os-search">
          <Search size={17} aria-hidden="true" />
          <input aria-label="Find a dish" placeholder="Find a dish" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <ReadPhotoButton iconOnly label="Read a photo of your menu" className="os-icon-btn" onText={(text) => {
          const got = menuDishes(text)
          if (!got.length) return toast('Couldn’t read dishes there. Try a closer photo')
          add(got, 'photo')
        }} />
        {ordered.length > 1 && (
          <button type="button" className="os-link !min-h-10 px-1" aria-pressed={reorder} onClick={() => setReorder(!reorder)}>{reorder ? 'Done' : 'Reorder'}</button>
        )}
      </div>
      {q ? (
        <OsGroup label={found.length ? `${found.length} found` : 'Nothing found'}>{found.map((d, i) => dishRow(d, found, i))}</OsGroup>
      ) : (
        <>
          <div className="os-list">
            {ordered.map((s, i) => {
              const display = normalizeDisplay(s.display)
              const dishes = inSection(s.id)
              const isOpen = open.has(s.id)
              const toggle = () => setOpen((cur) => { const n = new Set(cur); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n })
              return (
                <div key={s.id} className="os-cat">
                  <div className="flex items-center gap-2">
                    {reorder && (
                      <span className="flex flex-col">
                        <button type="button" className="icon-btn !h-6 !w-7" aria-label={`Move ${s.name} up`} disabled={i === 0} onClick={() => move('cat', ordered, i, -1)}><ArrowUp size={13} /></button>
                        <button type="button" className="icon-btn !h-6 !w-7" aria-label={`Move ${s.name} down`} disabled={i === ordered.length - 1} onClick={() => move('cat', ordered, i, 1)}><ArrowDown size={13} /></button>
                      </span>
                    )}
                    <button type="button" className="os-cat-head" aria-expanded={isOpen} onClick={toggle}>
                      <span className="os-text">
                        <span className="text-[1.03rem] font-semibold">{s.name}{s.name_local ? <span className="ml-1.5 font-normal text-muted-foreground">{s.name_local}</span> : null}</span>
                        <span className="os-sub">
                          {[effectLabel(display.effect), display.sizes.length ? display.sizes.join(', ') : '', `${dishes.length} dish${dishes.length === 1 ? '' : 'es'}`,
                            display.effect === 'daily' ? `${dishes.filter((x) => dailyOn(x, display, today)).length} on${display.keep ? '' : ' today'}` : ''].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      {isOpen ? <ChevronUp size={19} className="text-muted-foreground" /> : <ChevronDown size={19} className="text-muted-foreground" />}
                    </button>
                  </div>
                  {isOpen && (
                    <div className="os-cat-body">
                      {display.effect === 'daily' && (
                        <p className="os-note !px-0 pb-1">
                          {display.keep ? 'Switch on what’s being served. It stays on until you switch it off.' : 'Switch on today’s picks. They clear by themselves tonight.'}
                        </p>
                      )}
                      {dishes.map((d, k) => dishRow(d, dishes, k, display))}
                      <div className="flex flex-wrap items-center gap-x-5">
                        {addRow(s.id)}
                        {!(adding && adding.section === s.id) && (
                          <button type="button" className="os-link !text-muted-foreground" onClick={() => setView({ kind: 'cat', id: s.id })}>Category settings</button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <button type="button" className="os-link" onClick={() => setView({ kind: 'cat', id: null })}><Plus size={17} />New category</button>
          {/* Round 155: dishes shared from another menu (a copy, or one put on here), by their category */}
          {[...new Set(borrowed.map((d) => d.section_id))].map((sid) => {
            const list = borrowed.filter((d) => d.section_id === sid)
            const name = allOrdered.find((x) => x.id === sid)?.name ?? 'Other'
            return (
              <OsGroup key={sid ?? 'none'} label={name} note={`Shared with another menu. A dish's own settings take it off ${thisMenuName}.`}>
                {list.map((d, i) => dishRow(d, list, i))}
              </OsGroup>
            )
          })}
          {(loose.length > 0 || (!ordered.length && !borrowed.length)) && (
            <OsGroup label={ordered.length ? 'Not in a category' : 'Your dishes'} note={ordered.length ? 'These show under their course (or “More”) until you put them in a category.' : isMain ? 'Make categories (Starters, Pizza, Drinks…) to sort your menu your way.' : `Build ${thisMenuName} with its own categories (New category) and dishes.`}>
              {loose.map((d, i) => dishRow(d, loose, i))}
              <div className="py-1">{addRow(null)}</div>
            </OsGroup>
          )}
          {openPage && (
            <OsGroup label="More for your menu">
              <OsRow title="Menus & times" sub={menus.length ? ['Main', ...menus.map((m) => m.name)].join(' · ') : 'Brunch, a summer menu…'} onClick={() => openPage('menus')} />
              <OsRow title="Prices & menu PDF" sub="Change all prices, paste a list, upload a PDF" onClick={() => openPage('prices')} />
            </OsGroup>
          )}
        </>
      )}
    </div>
  )

  const dish = view.kind === 'dish' ? menu.find((d) => d.id === view.id) ?? null : null
  const cat = view.kind === 'cat' ? (view.id ? sections.find((s) => s.id === view.id) ?? null : null) : undefined
  const close = () => setView({ kind: 'list' })
  const panel = dish ? (
    <DishEditor key={dish.id} dish={dish} sections={ordered} menus={menus} options={options} restaurantId={restaurantId} supabase={supabase} demo={demo} today={today}
      onClose={close} onSaved={async (next, msg) => { if (demo) onMenu(sortMenu(menu.map((x) => (x.id === next.id ? next : x)))); await done(msg); close() }}
      onRemoved={async () => { if (demo) onMenu(menu.filter((x) => x.id !== dish.id)); await done(`Removed ${dish.name}`); close() }}
      onSoldOut={() => soldOut(dish)} />
  ) : cat !== undefined ? (
    <CategoryEditor key={cat?.id ?? 'new'} section={cat} count={cat ? inSection(cat.id).length : 0} menus={menus} restaurantId={restaurantId} supabase={supabase} demo={demo}
      defaultMenu={isMain ? null : selected}
      onCopied={async () => { if (!demo) await onChanged() }}
      onClose={close}
      onSaved={async (next, msg) => {
        if (demo) onSections(cat ? sections.map((s) => (s.id === next.id ? next : s)) : [...sections, { ...next, position: sections.length }])
        await done(msg)
        if (!cat) setOpen((cur) => new Set(cur).add(next.id))
        close()
      }}
      onRemoved={async () => {
        if (demo && cat) { onSections(sections.filter((x) => x.id !== cat.id)); onMenu(menu.map((d) => (d.section_id === cat.id ? { ...d, section_id: null } : d))) }
        await done(`Removed ${cat?.name}. Its dishes are under “Not in a category”.`)
        close()
      }} />
  ) : null

  if (wide)
    return (
      <div className={`grid items-start gap-6 ${panel ? 'grid-cols-[minmax(0,1fr)_400px]' : ''}`}>
        {list}
        {panel && <aside className="os-side-panel">{panel}</aside>}
      </div>
    )
  // a phone: a dish or category opens as its own page (its header replaces the Menu header)
  return panel ? <div className="os-inner">{panel}</div> : list
}

// ---------- one dish ----------
function DishEditor({
  dish,
  sections,
  menus,
  options,
  restaurantId,
  supabase,
  demo,
  today,
  onClose,
  onSaved,
  onRemoved,
  onSoldOut,
}: {
  dish: MenuDish
  sections: MenuSection[]
  menus: OwnerMenuRow[]
  options: MenuDesign
  restaurantId: string
  supabase: any
  demo: boolean
  today: string
  onClose: () => void
  onSaved: (dish: MenuDish, message: string) => Promise<void>
  onRemoved: () => Promise<void>
  onSoldOut: () => void
}) {
  const [name, setName] = useState(dish.name)
  const [section, setSection] = useState<string | null>(dish.section_id ?? null)
  const display = normalizeDisplay(sections.find((s) => s.id === section)?.display)
  const sizes = USES_SIZES.includes(display.effect) || display.sizes.length >= 2 ? display.sizes : []
  const [price, setPrice] = useState(dish.price === null ? '' : String(dish.price))
  const [sizePrices, setSizePrices] = useState<string[]>(() => [0, 1, 2, 3].map((i) => (dish.prices?.[i] ?? (i === 0 ? dish.price : null))?.toString() ?? ''))
  const [diet, setDiet] = useState<string[]>(dish.dietary ?? [])
  const [label, setLabel] = useState<string | null>(dish.badges?.[0] ?? null)
  const [spice, setSpice] = useState(dish.spice ?? 0)
  const [swatch, setSwatch] = useState<string | null>(dish.swatch ?? null)
  const [hasLocal, setHasLocal] = useState(!!dish.name_local)
  const [local, setLocal] = useState(dish.name_local ?? '')
  const [showPairs, setShowPairs] = useState(!!dish.pairs_with)
  const [pairs, setPairs] = useState(dish.pairs_with ?? '')
  const [photo, setPhoto] = useState<string | null>(dish.photo_path ?? null)
  const [menuIds, setMenuIds] = useState<string[] | null>(dish.menu_ids?.length ? dish.menu_ids : null)
  const [sheet, setSheet] = useState<null | 'category' | 'label' | 'menus'>(null)
  const [busy, setBusy] = useState(false)
  // Round 156: #393 coming soon, #391 allergens (null = not checked by you)
  const [coming, setComing] = useState(!!dish.coming_soon)
  // #388 (Round 157): in a set menu, which course it's a choice for
  const [course, setCourse] = useState<MenuDish['course']>(dish.course ?? 'main')
  const [allergens, setAllergens] = useState<string[] | null>(dish.allergens ? [...dish.allergens] : null)
  const [asked, setAsked] = useState<string | null>(null)
  async function askPhoto() {
    try {
      let people = 2
      if (!demo) {
        const { data, error } = await supabase.rpc('owner_ask_menu_photo', { target_dish: dish.id })
        if (error) throw new Error(notOnYet(error.message ?? '', 'Asking for members’ photos'))
        people = Number(data?.people ?? 0)
        if (people && data?.id) fetch('/api/notify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'menu_photo_ask', ask: data.id }) }).catch(() => {})
      }
      haptic('success')
      setAsked(people
        ? `Asked ${people} member${people === 1 ? '' : 's'} who logged it with a photo. If one says yes, it goes on this dish.`
        : 'No one has logged it with a photo yet. Anyone who does in the next 30 days will be asked.')
    } catch (error: any) {
      toast.error(error?.message || 'Could not ask')
    }
  }
  const old97 = [dish.served?.length ? `Only at ${dish.served.join(', ')}` : '', dish.season_from || dish.season_to ? `Seasonal ${dish.season_from ?? '…'} – ${dish.season_to ?? '…'}` : ''].filter(Boolean).join(' · ')
  const sectionName = sections.find((s) => s.id === section)?.name ?? 'None'
  const catMenu = sections.find((s) => s.id === section)?.menu_id ?? null
  const menuNameOf = (id: string) => (id === MAIN_MENU_ID ? 'Main menu' : menus.find((m) => m.id === id)?.name ?? 'A removed menu')
  const menusText = menuIds ? menuIds.map(menuNameOf).join(', ') : `Same as its category (${catMenu ? menuNameOf(catMenu) : 'Main menu'})`

  async function save() {
    const multi = sizes.length >= 2 ? sizePrices.slice(0, sizes.length).map(readPrice) : []
    const isMulti = multi.length >= 2 && multi.every((p) => p !== null)
    if (sizes.length >= 2 && multi.some((p) => p !== null) && !isMulti) return toast.error('Add a price for every size (or none)')
    const base = isMulti ? (multi[0] as number) : readPrice(price)
    const next: MenuDish = {
      ...dish, name: name.trim(), price: base, section_id: section, course: display.effect === 'set' ? course : dish.course, prices: isMulti ? (multi as number[]) : null, dietary: diet,
      badges: label ? [label] : null, spice: spice || null, swatch: USES_COLOUR.includes(display.effect) ? swatch : dish.swatch ?? null,
      name_local: hasLocal ? local.trim() || null : null, pairs_with: showPairs ? pairs.trim() || null : null,
      photo_path: display.effect === 'photos' ? photo : dish.photo_path ?? null, menu_ids: menuIds, owner_ok: true, hidden: false,
      coming_soon: options.coming ? coming : dish.coming_soon ?? false, allergens: options.allergens ? allergens : dish.allergens ?? null,
    }
    const moreChanged = !!next.coming_soon !== !!dish.coming_soon || JSON.stringify(next.allergens ?? null) !== JSON.stringify(dish.allergens ?? null)
    setBusy(true)
    try {
      if (!demo) {
        await ownerEditDish(supabase, dish.id, { name: next.name, price: base, course: display.effect === 'set' ? course : dish.course })
        const { error } = await supabase.rpc('owner_dish_look', {
          target_dish: dish.id, section, size_prices: next.prices, dish_badges: next.badges, dish_diet: diet, dish_swatch: next.swatch,
          local: next.name_local, dish_spice: next.spice, pairs: next.pairs_with, photo: next.photo_path, dish_menus: menuIds,
        })
        if (error) throw new Error(notOnYet(error.message ?? '', 'Table menu details'))
        if (moreChanged) {
          const { data: launched, error: more } = await supabase.rpc('owner_dish_more', { target_dish: dish.id, coming: !!next.coming_soon, dish_allergens: next.allergens })
          if (more) throw new Error(notOnYet(more.message ?? '', 'Coming soon and allergens'))
          // #393: it's on now: tell whoever asked
          if (launched) fetch('/api/notify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'dish_launched', dish: dish.id }) }).catch(() => {})
        }
      }
      await onSaved(next, dish.coming_soon && !next.coming_soon ? 'Saved. People who asked are being told.' : 'Saved')
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that')
    } finally {
      setBusy(false)
    }
  }
  async function clearOld() {
    try {
      if (!demo) {
        const { error } = await supabase.rpc('owner_dish_extras', { target_dish: dish.id, served_at: null, menu: null, from_day: null, to_day: null })
        if (error) throw new Error(error.message)
      }
      await onSaved({ ...dish, served: null, season_from: null, season_to: null, menu_name: null }, 'Cleared')
    } catch (error: any) {
      toast.error(error?.message || 'Could not clear that')
    }
  }
  async function remove() {
    try {
      if (!demo) await ownerEditDish(supabase, dish.id, 'remove')
      await onRemoved()
    } catch (error: any) {
      toast.error(error?.message || 'Could not remove that')
    }
  }
  const sold = dish.sold_out_on === today

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <OsPageHead back="Cancel" onBack={onClose} title={dish.name} action={<button type="button" className="os-pill-btn" disabled={!name.trim() || busy} onClick={save}>Save</button>} />
      <div className="flex flex-col gap-3">
        <OsField label="Name"><input className="field" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></OsField>
        <button type="button" className="os-select" onClick={() => setSheet('category')}>
          <span className="os-text"><span className="os-field-label">Category</span><span className="os-title">{sectionName}</span></span>
          <OsValue>{section ? effectLabel(display.effect) : ''}</OsValue>
        </button>
        {sizes.length >= 2 ? (
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${sizes.length}, minmax(0, 1fr))` }}>
            {sizes.map((s, i) => (
              <OsField key={s + i} label={s}>
                <input className="field" inputMode="decimal" placeholder="$" value={sizePrices[i]} onChange={(e) => setSizePrices(sizePrices.map((v, k) => (k === i ? e.target.value : v)))} />
              </OsField>
            ))}
          </div>
        ) : (
          <OsField label={display.effect === 'addons' ? 'Extra cost' : display.effect === 'set' ? 'Extra cost (optional)' : 'Price'}>
            <input className="field" inputMode="decimal" placeholder="$" value={price} onChange={(e) => setPrice(e.target.value)} />
          </OsField>
        )}
      </div>

      {display.effect === 'set' && (
        <OsGroup label="Course in the set" note="Diners pick one from each course.">
          <div className="py-2">
            <OsSegmented label="Course in the set" options={[['starter', 'Start'], ['main', 'Main'], ['side', 'Side'], ['dessert', 'Dessert']] as [NonNullable<MenuDish['course']>, string][]} value={(course ?? 'main') as NonNullable<MenuDish['course']>} onChange={setCourse} />
          </div>
        </OsGroup>
      )}

      <OsGroup label="Dietary">
        <div className="os-grid2">
          {DIET_FILTERS.map((t) => <OsCheck key={t} label={t} checked={diet.includes(t)} onChange={(v) => setDiet(v ? [...diet, t] : diet.filter((x) => x !== t))} />)}
        </div>
      </OsGroup>

      <OsGroup label="On the menu" note={display.effect === 'photos' || USES_COLOUR.includes(display.effect) ? undefined : 'A colour or photo shows up here when the category is shown as swatches, chips or photo cards.'}>
        <OsRow title="Label" sub="Makes it stand out" right={<OsValue>{label ?? 'None'}</OsValue>} onClick={() => setSheet('label')} />
        <div className="flex flex-col gap-2 border-b border-[var(--os-line)] py-3">
          <span className="os-title">Spice</span>
          <OsSegmented label="Spice" options={SPICE} value={spice} onChange={setSpice} />
        </div>
        {USES_COLOUR.includes(display.effect) && (
          <div className="os-row">
            <span className="os-text"><span className="os-title">Colour</span><span className="os-sub">The dot on its tile</span></span>
            {swatch && <button type="button" className="text-sm font-semibold text-muted-foreground" onClick={() => setSwatch(null)}>None</button>}
            <input type="color" aria-label="Colour" value={swatch ?? '#E8B27A'} onChange={(e) => setSwatch(normHex(e.target.value))} className="h-9 w-11 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
          </div>
        )}
        {display.effect === 'photos' && (
          <div className="os-row">
            <PhotoButton path={photo} folder={restaurantId} supabase={supabase} demo={demo} label="Photo for its card" aspect={4 / 3} compact onChange={(p) => { setPhoto(p); return true }} />
          </div>
        )}
        {/* #395 (Round 156) */}
        {display.effect === 'photos' && !photo && (
          asked ? <p className="os-note !px-0 py-3">{asked}</p>
            : <OsRow title="Ask to use a member’s photo" sub="Members who logged it with a photo say yes or no" onClick={askPhoto} />
        )}
        <OsCheck label="Has a name in another language" sub="Diners can switch between the two names" checked={hasLocal} onChange={setHasLocal} />
        {hasLocal && <div className="pb-3"><input className="field" aria-label="Name in the other language" maxLength={120} placeholder="e.g. 唐揚げ" value={local} onChange={(e) => setLocal(e.target.value)} /></div>}
        {showPairs ? (
          <div className="py-3"><OsField label="Pairs with"><input className="field" maxLength={80} placeholder="e.g. our house red" value={pairs} onChange={(e) => setPairs(e.target.value)} /></OsField></div>
        ) : (
          <button type="button" className="os-link" onClick={() => setShowPairs(true)}><Plus size={17} />Add “pairs with”</button>
        )}
      </OsGroup>

      {options.allergens && (
        <OsGroup label="Allergens" note="Diners only see these if they turn on allergens for themselves. Not checked shows as “Ask your server”.">
          <OsToggleRow title="Checked by us" sub={allergens ? (allergens.length ? allergens.join(', ') : 'None of the 12') : 'Not checked yet'} on={!!allergens} onChange={(v) => setAllergens(v ? [] : null)} />
          {allergens && (
            <div className="os-grid2">
              {ALLERGENS.map((a) => <OsCheck key={a} label={a} checked={allergens.includes(a)} onChange={(v) => setAllergens(v ? [...allergens, a] : allergens.filter((x) => x !== a))} />)}
            </div>
          )}
        </OsGroup>
      )}

      <OsGroup label="Where it shows" note={menus.length ? 'Days, hours and seasons belong to each menu (Menus & times).' : undefined}>
        {menus.length > 0 ? <OsRow title="Menus" sub={menusText} onClick={() => setSheet('menus')} /> : <OsRow title="Menus" sub="Your main menu" right={null} />}
        {old97 && <OsRow title="Older setting" sub={old97} right={<button type="button" className="text-sm font-semibold text-primary" onClick={clearOld}>Clear</button>} />}
      </OsGroup>

      {/* #390 (Round 157): a new price, leaving, or going on, set for a day ahead */}
      <ScheduleDish dish={dish} restaurantId={restaurantId} supabase={supabase} demo={demo} />

      <OsGroup>
        {options.coming && <OsToggleRow title="Coming soon" sub={coming ? 'Diners can tap “Tell me when it’s on”. Switch off when it launches.' : 'Show it before it’s on the menu'} on={coming} onChange={setComing} />}
        <OsToggleRow title="Sold out today" sub="Comes back by itself tomorrow" on={sold} onChange={onSoldOut} />
        <OsRow icon={<Trash2 size={18} className="text-[#B3261E]" />} title="Remove dish" danger onClick={remove} right={null} />
      </OsGroup>


      {sheet === 'category' && (
        <Sheet label="Category" onClose={() => setSheet(null)}>
          <h3 className="mb-2 text-lg font-bold">Category</h3>
          <div className="os-list">
            {[{ id: null as string | null, name: 'None', sub: 'Shown under its course' }, ...sections.map((s) => ({ id: s.id as string | null, name: s.name, sub: effectLabel(normalizeDisplay(s.display).effect) }))].map((s) => (
              <OsCheck key={s.id ?? 'none'} round label={s.name} sub={s.sub} checked={section === s.id} onChange={() => { setSection(s.id); setSheet(null) }} />
            ))}
          </div>
        </Sheet>
      )}
      {sheet === 'label' && (
        <Sheet label="Label" onClose={() => setSheet(null)}>
          <h3 className="mb-2 text-lg font-bold">Label</h3>
          <div className="os-list">
            {[null, ...BADGES].map((b) => (
              <OsCheck key={b ?? 'none'} round label={b ?? 'None'} checked={label === b} onChange={() => { setLabel(b); setSheet(null) }} />
            ))}
          </div>
        </Sheet>
      )}
      {sheet === 'menus' && (
        <Sheet label="Menus" onClose={() => setSheet(null)}>
          <h3 className="mb-2 text-lg font-bold">Which menus</h3>
          <div className="os-list">
            <OsCheck round label="Same as its category" sub={catMenu ? menuNameOf(catMenu) : 'Main menu'} checked={!menuIds} onChange={() => setMenuIds(null)} />
            {[{ id: MAIN_MENU_ID, name: 'Main menu', when: 'Always' }, ...menus.map((m) => ({ id: m.id, name: m.name, when: menuWhen(menuDef(m)) }))].map((m) => (
              <OsCheck key={m.id} label={m.name} sub={m.when} checked={!!menuIds?.includes(m.id)}
                onChange={(v) => {
                  const base = menuIds ?? [catMenu ?? MAIN_MENU_ID]
                  const next = v ? [...new Set([...base, m.id])] : base.filter((x) => x !== m.id)
                  setMenuIds(next.length ? next : null)
                }} />
            ))}
          </div>
          <button type="button" className="primary mt-3 w-full" onClick={() => setSheet(null)}>Done</button>
        </Sheet>
      )}
    </div>
  )
}

// ---------- one category ----------
function EffectThumb({ id }: { id: EffectId }) {
  const g = 'var(--os-thumb-line, #C5CDC4)', p = 'var(--primary)'
  const bar = (x: number, y: number, w: number, c = g) => <rect x={x} y={y} width={w} height={3} rx={1.5} fill={c} />
  const shapes: Record<EffectId, React.ReactNode> = {
    list: <>{bar(6, 9, 22)}{bar(40, 9, 10, p)}{bar(6, 19, 26)}{bar(40, 19, 10, p)}{bar(6, 29, 18)}{bar(40, 29, 10, p)}</>,
    sizes: <>{bar(30, 6, 8)}{bar(42, 6, 8)}{bar(6, 16, 20)}{bar(30, 16, 8, p)}{bar(42, 16, 8, p)}{bar(6, 27, 16)}{bar(30, 27, 8, p)}{bar(42, 27, 8, p)}</>,
    swatches: <><circle cx={14} cy={16} r={7} fill="#E8B4C8" /><circle cx={28} cy={16} r={7} fill="#9BC9A0" /><circle cx={42} cy={16} r={7} fill="#E9A23B" />{bar(8, 28, 12)}{bar(22, 28, 12)}{bar(36, 28, 12)}</>,
    chips: <>{[[5, 8, 20], [28, 8, 23], [5, 22, 25], [33, 22, 16]].map(([x, y, w], i) => <rect key={i} x={x} y={y} width={w} height={9} rx={4.5} fill="none" stroke={p} strokeWidth={1.4} />)}</>,
    ladder: <>{[5, 22, 39].map((x, i) => <rect key={i} x={x} y={12} width={12} height={14} rx={3} fill={i === 2 ? p : 'none'} stroke={p} strokeWidth={1.2} />)}</>,
    addons: <>{bar(6, 8, 26)}<rect x={6} y={20} width={18} height={8} rx={4} fill="none" stroke={p} strokeWidth={1.2} /><rect x={27} y={20} width={22} height={8} rx={4} fill="none" stroke={p} strokeWidth={1.2} /></>,
    numbered: <>{[9, 19, 29].map((y, i) => <g key={i}><circle cx={9} cy={y + 1} r={3} fill={p} />{bar(16, y, 24)}</g>)}</>,
    featured: <><rect x={6} y={5} width={44} height={14} rx={3} fill="none" stroke={p} strokeWidth={1.3} />{bar(6, 24, 30)}{bar(6, 31, 24)}</>,
    compact: <>{bar(6, 9, 16)}{bar(32, 9, 16)}{bar(6, 19, 14)}{bar(32, 19, 18)}{bar(6, 29, 18)}{bar(32, 29, 12)}</>,
    build: <>{[8, 20, 32].map((y, i) => <g key={i}><rect x={6} y={y - 3} width={7} height={7} rx={2} fill="none" stroke={p} strokeWidth={1.2} />{bar(17, y - 1, 26)}</g>)}</>,
    courses: <>{bar(16, 7, 24)}{bar(12, 15, 32)}{bar(16, 23, 24)}{bar(22, 31, 12, p)}</>,
    combo: <><rect x={6} y={6} width={44} height={26} rx={4} fill="none" stroke={g} strokeWidth={1.2} />{bar(11, 12, 20)}{bar(11, 19, 16)}<rect x={36} y={20} width={10} height={7} rx={2} fill={p} /></>,
    set: <><rect x={18} y={4} width={20} height={6} rx={3} fill={p} />{bar(20, 15, 16)}{bar(16, 22, 24)}{bar(20, 29, 16)}</>,
    daily: <><circle cx={10} cy={11} r={4} fill="#E9A23B" />{bar(18, 10, 20)}<rect x={42} y={7} width={9} height={6} rx={3} fill={p} />{bar(6, 21, 26)}<rect x={42} y={19} width={9} height={6} rx={3} fill={g} />{bar(6, 30, 22)}<rect x={42} y={28} width={9} height={6} rx={3} fill={p} /></>,
    photos: <><rect x={5} y={6} width={21} height={18} rx={3} fill="#D9C4A8" /><rect x={30} y={6} width={21} height={18} rx={3} fill="#B9CFB2" />{bar(5, 28, 15)}{bar(30, 28, 15)}</>,
  }
  return (
    <svg aria-hidden="true" width={56} height={38} viewBox="0 0 56 38" className="shrink-0 rounded-lg" style={{ background: 'var(--os-fill)' }}>{shapes[id]}</svg>
  )
}

function CategoryEditor({
  section,
  defaultMenu = null,
  onCopied,
  count,
  menus,
  restaurantId,
  supabase,
  demo,
  onClose,
  onSaved,
  onRemoved,
}: {
  section: MenuSection | null
  /** a new category starts on the menu being built */
  defaultMenu?: string | null
  /** after copying it to another menu (reload the dishes) */
  onCopied?: () => Promise<void>
  count: number
  menus: OwnerMenuRow[]
  restaurantId: string
  supabase: any
  demo: boolean
  onClose: () => void
  onSaved: (section: MenuSection, message: string) => Promise<void>
  onRemoved: () => Promise<void>
}) {
  const start = normalizeDisplay(section?.display)
  const [name, setName] = useState(section?.name ?? '')
  const [hasLocal, setHasLocal] = useState(!!section?.name_local)
  const [local, setLocal] = useState(section?.name_local ?? '')
  const [menuId, setMenuId] = useState<string | null>(section ? section.menu_id ?? null : defaultMenu)
  // #387 (Round 155): copy this category onto another menu
  const [copying, setCopying] = useState(false)
  async function copyTo(toMenu: string, toName: string) {
    if (!section) return
    try {
      if (!demo) {
        const { error } = await supabase.rpc('owner_category_copy', { section: section.id, to_menu: toMenu })
        if (error) throw new Error(/owner_category_copy|schema cache/i.test(error.message ?? '') ? 'Copying isn’t switched on yet' : error.message)
      }
      haptic('success')
      toast.success(`${section.name} is on ${toName} too`)
      setCopying(false)
      await onCopied?.()
    } catch (error: any) {
      toast.error(error?.message || 'Could not copy that')
    }
  }
  const [d, setD] = useState<SectionDisplay>(start)
  const [allWays, setAllWays] = useState(!MAIN_FEW.includes(start.effect))
  const [newSize, setNewSize] = useState('')
  const [showNote, setShowNote] = useState(!!start.note)
  const [setPrice, setSetPrice] = useState(start.price === null ? '' : String(start.price))
  const [sheet, setSheet] = useState(false)
  const [busy, setBusy] = useState(false)
  const ways = allWays ? EFFECTS.map((e) => e[0]) : MAIN_FEW
  const menuLabel = menuId ? menus.find((m) => m.id === menuId)?.name ?? 'Main menu' : 'Main menu'

  async function save() {
    if (!name.trim()) return
    const shown: SectionDisplay = { ...d, price: d.effect === 'set' ? readPrice(setPrice) : d.price }
    setBusy(true)
    try {
      let id = section?.id ?? `demo-cat-${Date.now()}`
      if (!demo) {
        const { data, error } = await supabase.rpc('owner_menu_section_save', {
          target: restaurantId, section: section?.id ?? null, sec_name: name.trim(), sec_local: hasLocal ? local.trim() || null : null, sec_menu: menuId, disp: shown,
        })
        if (error) throw new Error(notOnYet(error.message ?? ''))
        id = data
      }
      await onSaved({ id, restaurant_id: restaurantId, name: name.trim(), name_local: hasLocal ? local.trim() || null : null, menu_name: null, menu_id: menuId, position: section?.position ?? 0, display: shown }, section ? 'Category saved' : `Added ${name.trim()}`)
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that')
    } finally {
      setBusy(false)
    }
  }
  async function remove() {
    if (!section) return onClose()
    try {
      if (!demo) {
        const { error } = await supabase.rpc('owner_menu_section_remove', { section: section.id })
        if (error) throw new Error(notOnYet(error.message ?? ''))
      }
      await onRemoved()
    } catch (error: any) {
      toast.error(error?.message || 'Could not remove that')
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <OsPageHead back="Cancel" onBack={onClose} title={section ? section.name : 'New category'} action={<button type="button" className="os-pill-btn" disabled={!name.trim() || busy} onClick={save}>Save</button>} />
      <div className="flex flex-col gap-3">
        <OsField label="Category name"><input className="field" maxLength={40} autoFocus={!section} placeholder="e.g. Starters, Pizza, Flavours of the day" value={name} onChange={(e) => setName(e.target.value)} /></OsField>
        {menus.length > 0 && (
          <button type="button" className="os-select" onClick={() => setSheet(true)}>
            <span className="os-text"><span className="os-field-label">On which menu</span><span className="os-title">{menuLabel}</span></span>
            <OsValue>{''}</OsValue>
          </button>
        )}
      </div>
      <OsGroup label="Show it as">
        <div className="os-list" role="radiogroup" aria-label="Show it as">
          {ways.map((id) => {
            const e = EFFECTS.find((x) => x[0] === id)!
            return (
              <label key={id} className={`os-check ${d.effect === id ? 'on' : ''}`}>
                <input type="radio" name="show-as" checked={d.effect === id} onChange={() => { haptic('tap'); setD({ ...d, effect: id }) }} />
                <EffectThumb id={id} />
                <span className="os-text"><span className="os-title">{e[1]}</span><span className="os-sub">{e[2]}</span></span>
                <span className="os-box os-round" aria-hidden="true">{d.effect === id && <span className="size-2.5 rounded-full bg-white" />}</span>
              </label>
            )
          })}
        </div>
        {!allWays && <button type="button" className="os-link" onClick={() => setAllWays(true)}>{EFFECTS.length - MAIN_FEW.length} more ways<ChevronDown size={17} /></button>}
      </OsGroup>
      {(USES_SIZES.includes(d.effect) || d.sizes.length > 0) && (
        <OsGroup label={d.effect === 'ladder' ? 'Steps' : 'Sizes'} note={`Each dish gets one price per ${d.effect === 'ladder' ? 'step' : 'size'} (up to 4).`}>
          <div className="flex flex-wrap gap-2 py-2">
            {d.sizes.map((s) => (
              <span key={s} className="inline-flex h-9 items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--primary)_10%,var(--card))] pl-3 pr-1 text-sm font-semibold text-primary">
                {s}
                <button type="button" aria-label={`Remove ${s}`} className="flex p-1" onClick={() => setD({ ...d, sizes: d.sizes.filter((x) => x !== s) })}><X size={14} /></button>
              </span>
            ))}
            {d.sizes.length < 4 && (
              <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); const v = newSize.trim().slice(0, 16); if (v && !d.sizes.includes(v)) setD({ ...d, sizes: [...d.sizes, v] }); setNewSize('') }}>
                <input className="field !h-9 !min-h-9 !w-28 !rounded-full !px-3 text-sm" aria-label="Add a size" placeholder={d.effect === 'ladder' ? 'e.g. 2 scoops' : 'e.g. Large'} value={newSize} onChange={(e) => setNewSize(e.target.value)} />
                <button className="os-link !min-h-9" disabled={!newSize.trim()}><Plus size={16} />Add</button>
              </form>
            )}
          </div>
        </OsGroup>
      )}
      <OsGroup label="More">
        <OsCheck label="Has a name in another language" sub="e.g. Pizze under Pizza" checked={hasLocal} onChange={setHasLocal} />
        {hasLocal && <div className="pb-3"><input className="field" aria-label="Name in the other language" maxLength={40} value={local} onChange={(e) => setLocal(e.target.value)} /></div>}
        {showNote ? (
          <div className="py-3"><OsField label="Note under the name"><input className="field" maxLength={120} placeholder="e.g. All pizzas 12-hour dough" value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} /></OsField></div>
        ) : (
          <OsRow title="Note under the name" sub="e.g. “Changes every day”" right={<OsValue>Add</OsValue>} onClick={() => setShowNote(true)} />
        )}
        {(d.effect === 'swatches' || d.effect === 'photos' || d.effect === 'chips') && <OsToggleRow title="Show prices" on={d.show_prices} onChange={(v) => setD({ ...d, show_prices: v })} />}
        {d.effect === 'set' && (
          <div className="py-3">
            <OsField label="Price for the set (per person)"><input className="field" inputMode="decimal" placeholder="$" value={setPrice} onChange={(e) => setSetPrice(e.target.value)} /></OsField>
            <p className="os-note !px-0 pt-2">Each dish in it is a choice for its course (set it on the dish). A dish’s own price shows as an extra cost.</p>
          </div>
        )}
        {d.effect === 'daily' && <OsToggleRow title="Keep picks until I switch them off" sub={d.keep ? 'For a rotating list that changes now and then' : 'Off: picks clear every night'} on={d.keep} onChange={(v) => setD({ ...d, keep: v })} />}
        {d.effect === 'featured' && <div className="py-3"><OsField label="Label on the highlight card"><input className="field" maxLength={40} placeholder="Chef’s pick" value={d.label} onChange={(e) => setD({ ...d, label: e.target.value })} /></OsField></div>}
      </OsGroup>
      {section && menus.length > 0 && count > 0 && (
        <OsGroup note="Its dishes go on that menu too, in this same category. A dish's own settings can take it off a menu.">
          <OsRow icon={<Copy size={18} />} title="Copy to another menu" onClick={() => setCopying(true)} />
        </OsGroup>
      )}
      {section && (
        <OsGroup note={count ? `Its ${count} dish${count === 1 ? '' : 'es'} stay on your menu, under “Not in a category”.` : undefined}>
          <OsRow icon={<Trash2 size={18} className="text-[#B3261E]" />} title="Remove category" danger onClick={remove} right={null} />
        </OsGroup>
      )}
      {copying && section && (
        <Sheet label="Copy to which menu" onClose={() => setCopying(false)}>
          <h3 className="mb-2 text-lg font-bold">Copy {section.name} to</h3>
          <div className="os-list">
            {[{ id: MAIN_MENU_ID, name: 'Main menu', when: 'Always' }, ...menus.map((m) => ({ id: m.id, name: m.name, when: menuWhen(menuDef(m)) }))]
              .filter((m) => m.id !== (section.menu_id ?? MAIN_MENU_ID))
              .map((m) => (
                <OsRow key={m.id} title={m.name} sub={m.when} onClick={() => copyTo(m.id, m.name)} />
              ))}
          </div>
        </Sheet>
      )}
      {sheet && (
        <Sheet label="Which menu" onClose={() => setSheet(false)}>
          <h3 className="mb-2 text-lg font-bold">On which menu</h3>
          <div className="os-list">
            {[{ id: null as string | null, name: 'Main menu', when: 'Always' }, ...menus.map((m) => ({ id: m.id as string | null, name: m.name, when: menuWhen(menuDef(m)) }))].map((m) => (
              <OsCheck key={m.id ?? 'main'} round label={m.name} sub={m.when} checked={menuId === m.id} onChange={() => { setMenuId(m.id); setSheet(false) }} />
            ))}
          </div>
        </Sheet>
      )}
    </div>
  )
}

// ---------- Menus & times ----------
const DAYS: [number, string][] = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']]
const SEASONS: ['always' | 'yearly' | 'once', string][] = [['always', 'All year'], ['yearly', 'Every year'], ['once', 'Just once']]
type MenuDraft = { id: string | null; name: string; days: number[]; hours: boolean; start: string; end: string; season: 'always' | 'yearly' | 'once'; from: string; to: string; format: 'table' | 'tv' }

export function OwnerMenus({
  restaurantId,
  menus,
  supabase,
  demo,
  onMenus,
  onChanged,
  onBuild,
  tvLink,
  onPreview,
}: {
  restaurantId: string
  menus: OwnerMenuRow[]
  supabase: any
  demo: boolean
  onMenus: (menus: OwnerMenuRow[]) => void
  onChanged: () => Promise<void>
  /** #392 (Round 157): a TV menu's own link, and opening it as a preview */
  tvLink?: (menuId: string) => string | null
  onPreview?: (src: string) => void
  /** Round 153: open Menu on this menu, to build its categories and dishes */
  onBuild?: (menuId: string) => void
}) {
  const [draft, setDraft] = useState<MenuDraft | null>(null)
  const [busy, setBusy] = useState(false)
  const today = torontoToday()
  const year = today.slice(0, 4)
  const edit = (m: OwnerMenuRow | null) =>
    setDraft(m ? {
      id: m.id, name: m.name, days: m.days ?? [0, 1, 2, 3, 4, 5, 6], hours: !!m.start_time, start: m.start_time?.slice(0, 5) ?? '11:00', end: m.end_time?.slice(0, 5) ?? '15:00',
      season: m.season, from: m.from_date ?? '', to: m.to_date ?? '', format: m.format ?? 'table',
    } : { id: null, name: '', days: [0, 1, 2, 3, 4, 5, 6], hours: false, start: '11:00', end: '15:00', season: 'always', from: `${year}-06-01`, to: `${year}-09-15`, format: 'table' })

  async function save(d: MenuDraft) {
    if (!d.name.trim()) return toast.error('Give the menu a name')
    if (!d.days.length) return toast.error('Pick at least one day')
    if (d.season !== 'always' && (!d.from || !d.to)) return toast.error('Pick when the season starts and ends')
    if (d.season === 'once' && d.from > d.to) return toast.error('The season ends before it starts')
    const days = d.days.length === 7 ? null : [...d.days].sort()
    setBusy(true)
    try {
      const row: OwnerMenuRow = {
        id: d.id ?? `demo-menu-${Date.now()}`, restaurant_id: restaurantId, name: d.name.trim(), position: d.id ? menus.find((m) => m.id === d.id)?.position ?? 0 : menus.length + 1,
        days, start_time: d.hours ? d.start : null, end_time: d.hours ? d.end : null, season: d.season,
        from_date: d.season === 'always' ? null : d.from, to_date: d.season === 'always' ? null : d.to, format: d.format,
      }
      if (!demo) {
        const { data, error } = await supabase.rpc('owner_menu_save', {
          target: restaurantId, menu: d.id, m_name: row.name, m_days: days, m_start: row.start_time, m_end: row.end_time, m_season: d.season, m_from: row.from_date, m_to: row.to_date,
        })
        if (error) throw new Error(notOnYet(error.message ?? '', 'Menus with their own times'))
        row.id = data
        if (d.format !== (menus.find((m) => m.id === d.id)?.format ?? 'table')) {
          const { error: fmt } = await supabase.rpc('owner_set_menu_format', { menu: row.id, fmt: d.format })
          if (fmt) throw new Error(/owner_set_menu_format|schema cache|PGRST20/i.test(fmt.message ?? '') ? 'TV menus aren’t switched on yet' : fmt.message)
        }
        await onChanged()
        refreshPublicPages('restaurant')
      } else onMenus(d.id ? menus.map((m) => (m.id === d.id ? row : m)) : [...menus, row])
      haptic('success')
      // a TV menu that was already built stays open, ready to preview and put up
      const tvReady = !!d.id && d.format === 'tv'
      toast.success(tvReady ? 'Saved. Preview it, then put it up.' : d.id ? 'Menu saved' : `Added ${row.name}. Now add its categories and dishes.`)
      setDraft(tvReady ? { ...d, id: row.id } : null)
      // a new menu goes straight to building it
      if (!d.id && onBuild) onBuild(row.id)
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that')
    } finally {
      setBusy(false)
    }
  }
  // #387 (Round 155): a copy of a menu (the main one too) with the same times and the same dishes
  async function copy(fromId: string, fromName: string) {
    const name = (await askText(`Copy ${fromName}`, `${fromName} copy`.slice(0, 30), 'Copy'))?.trim()
    if (!name) return
    setBusy(true)
    try {
      let id = `demo-menu-${Date.now()}`
      if (!demo) {
        const { data, error } = await supabase.rpc('owner_menu_copy', { target: restaurantId, from_menu: fromId, new_name: name })
        if (error) throw new Error(notOnYet(error.message ?? '', 'Copying a menu'))
        id = data
        await onChanged()
        refreshPublicPages('restaurant')
      } else {
        const src = menus.find((m) => m.id === fromId)
        onMenus([...menus, { ...(src ?? { days: null, start_time: null, end_time: null, season: 'always' as const, from_date: null, to_date: null }), id, restaurant_id: restaurantId, name, position: menus.length + 1 } as OwnerMenuRow])
      }
      haptic('success')
      toast.success(`Made ${name} with the same dishes`)
      setDraft(null)
      onBuild?.(id)
    } catch (error: any) {
      toast.error(error?.message || 'Could not copy that')
    } finally {
      setBusy(false)
    }
  }
  async function remove(id: string) {
    try {
      if (!demo) {
        const { error } = await supabase.rpc('owner_menu_remove', { menu: id })
        if (error) throw new Error(notOnYet(error.message ?? '', 'Menus with their own times'))
        await onChanged()
        refreshPublicPages('restaurant')
      } else onMenus(menus.filter((m) => m.id !== id))
      toast.success('Menu removed. Its categories are back on your main menu.')
      setDraft(null)
    } catch (error: any) {
      toast.error(error?.message || 'Could not remove that')
    }
  }
  const status = (m: OwnerMenuRow) => {
    const def = menuDef(m)
    if (def.season === 'once' && def.to && today > def.to) return 'Ended'
    if (def.season !== 'always' && def.from && def.to) {
      const inNow = def.season === 'once' ? today >= def.from && today <= def.to : (() => { const md = today.slice(5), a = def.from!.slice(5), b = def.to!.slice(5); return a <= b ? md >= a && md <= b : md >= a || md <= b })()
      if (!inNow) return `From ${new Date(`${def.season === 'once' ? def.from : year + def.from.slice(4)}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}`
    }
    return 'In season'
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="os-note">Each menu has its own categories and dishes, and its own days, hours and season. Diners see the menus that are in season.</p>
      <OsGroup>
        <OsRow title="Main menu" sub="Always · uses your opening hours" onClick={onBuild ? () => onBuild(MAIN_MENU_ID) : undefined} right={<span className="flex items-center gap-1.5 text-sm font-semibold text-[#1E6B3C]"><span className="size-2 rounded-full bg-[#1E6B3C]" />On</span>} />
        {menus.map((m) => {
          const st = status(m)
          return <OsRow key={m.id} title={m.name} sub={m.format === 'tv' ? 'Not listed to diners' : menuWhen(menuDef(m))} right={m.format === 'tv' ? <span className="flex items-center gap-1 text-sm font-semibold text-muted-foreground"><Tv size={15} />TV</span> : <span className="flex items-center gap-1 text-sm font-semibold text-muted-foreground">{st === 'In season' ? <span className="size-2 rounded-full bg-[#1E6B3C]" /> : null}{st}</span>} onClick={() => edit(m)} />
        })}
      </OsGroup>
      <div className="flex flex-wrap gap-x-5">
        <button type="button" className="os-link" onClick={() => edit(null)}><Plus size={17} />New menu</button>
        <button type="button" className="os-link" disabled={busy} onClick={() => copy(MAIN_MENU_ID, 'Main menu')}><Copy size={16} />Copy the main menu</button>
      </div>
      <p className="os-note">Tap a menu to change its times or build its dishes. A dish can also go on several menus from the dish.</p>

      {draft && (
        <Sheet label={draft.id ? `Edit ${draft.name}` : 'New menu'} onClose={() => setDraft(null)}>
          <div className="os-shell !gap-5 !pb-4">
            <OsPageHead title={draft.id ? draft.name || 'Menu' : 'New menu'} action={<button type="button" className="os-pill-btn" disabled={busy} onClick={() => save(draft)}>Save</button>} />
            <OsField label="Name diners see"><input className="field" maxLength={30} autoFocus={!draft.id} placeholder="e.g. Brunch, Summer patio" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></OsField>
            {/* #392 (Round 157) */}
            <div className="flex flex-col gap-2">
              <span className="os-title font-semibold">Format</span>
              <OsSegmented label="Format" options={[['table', 'Table menu'], ['tv', 'TV wide']]} value={draft.format} onChange={(format) => setDraft({ ...draft, format })} />
              {draft.format === 'tv' && <p className="os-note">For a TV in your restaurant. Diners don’t see it in their list of menus, and it’s always on.</p>}
            </div>
            {draft.id && draft.format === 'tv' && (menus.find((m) => m.id === draft.id)?.format === 'tv') && (() => {
              const link = tvLink?.(draft.id!)
              if (!link) return null
              return (
                <OsGroup>
                  {onPreview && <OsRow icon={<Tv size={18} />} title="Preview" sub="See it as the TV will" onClick={() => onPreview(link)} />}
                  <OsRow icon={<Link2 size={18} />} title="Put it up" sub="Copy the link, then open it in the TV’s browser"
                    onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}${link}`).then(() => toast.success('Link copied. Open it on the TV.'), () => toast(link)) }} />
                </OsGroup>
              )
            })()}
            {draft.format !== 'tv' && <>
            <div className="flex flex-col gap-3">
              <span className="os-title font-semibold">Season</span>
              <OsSegmented label="Season" options={SEASONS} value={draft.season} onChange={(season) => setDraft({ ...draft, season })} />
              {draft.season !== 'always' && (
                <div className="grid grid-cols-2 gap-3">
                  <OsField label="From"><input className="field" type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></OsField>
                  <OsField label="Until"><input className="field" type="date" min={draft.season === 'once' ? draft.from : undefined} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></OsField>
                </div>
              )}
              {draft.season === 'yearly' && <p className="os-note">Only the month and day count: it comes back every year (it can run past New Year).</p>}
            </div>
            <div className="flex flex-col gap-3 border-t border-[var(--os-line)] pt-4">
              <span className="os-title font-semibold">Days</span>
              <div className="flex justify-between gap-1" role="group" aria-label="Days">
                {DAYS.map(([n, label]) => {
                  const on = draft.days.includes(n)
                  return (
                    <button key={n} type="button" aria-pressed={on} aria-label={label}
                      className={`flex size-10 items-center justify-center rounded-full text-sm font-bold ${on ? 'bg-primary text-primary-foreground' : 'bg-[var(--os-fill)] text-muted-foreground'}`}
                      onClick={() => setDraft({ ...draft, days: on ? draft.days.filter((x) => x !== n) : [...draft.days, n] })}>
                      {label.slice(0, 1)}
                    </button>
                  )
                })}
              </div>
              <OsToggleRow title="Only some hours" sub={draft.hours ? undefined : 'Off: whenever you’re open'} on={draft.hours} onChange={(hours) => setDraft({ ...draft, hours })} />
              {draft.hours && (
                <div className="grid grid-cols-2 gap-3">
                  <OsField label="From"><input className="field" type="time" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} /></OsField>
                  <OsField label="Until"><input className="field" type="time" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} /></OsField>
                </div>
              )}
            </div>
            </>}
            {draft.id && onBuild && <OsRow title="Categories and dishes" sub="Build what’s on this menu" onClick={() => { const mid = draft.id!; setDraft(null); onBuild(mid) }} />}
            {draft.id && <OsRow icon={<Copy size={18} />} title="Copy this menu" sub="Same times and dishes, under a new name" onClick={() => copy(draft.id!, draft.name || 'Menu')} right={null} />}
            {draft.id && <OsRow icon={<Trash2 size={18} className="text-[#B3261E]" />} title="Remove menu" danger onClick={() => remove(draft.id!)} right={null} />}
          </div>
        </Sheet>
      )}
    </div>
  )
}
