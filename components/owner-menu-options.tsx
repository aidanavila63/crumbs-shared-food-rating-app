'use client'
// Round 156 owner tools:
// - OwnerMenuOptions (Your menu › Menu options): the menu extras an owner turns on. #391 the
//   allergen chart, #394 New on a dish for its first 30 days, #393 coming soon dishes. Each one is
//   off until switched on; switching it on adds its setting to every dish.
// - OwnerDailyCard, on the overview: #389 this morning's "of the day" picks, one tap each.
import { useState } from 'react'
import { toast } from 'sonner'
import { CalendarClock, Printer, ShieldAlert, Sparkles } from 'lucide-react'
import { haptic } from '@/lib/motion'
import { normalizeDesign, normalizeDisplay, type MenuDesign } from '@/lib/menu-design'
import { torontoToday } from '@/lib/holidays'
import { refreshPublicPages } from '@/lib/refresh-public'
import type { MenuDish, MenuSection } from '@/lib/restaurants'
import { OsGroup, OsRow, OsToggleRow } from './owner-ui'
import { dailyOn } from './owner-menu-editor'

export function OwnerMenuOptions({
  restaurant,
  supabase,
  demo,
  onSaved,
  onPrint,
}: {
  restaurant: { id: string; menu_design?: unknown; menu_theme?: string | null }
  supabase: any
  demo: boolean
  onSaved: () => Promise<void> | void
  /** opens the printable allergen chart */
  onPrint?: () => void
}) {
  const [design, setDesign] = useState<MenuDesign>(() => normalizeDesign(restaurant.menu_design, restaurant.menu_theme))
  async function set(key: 'allergens' | 'auto_new' | 'coming', on: boolean) {
    const before = design
    const next = { ...design, [key]: on }
    haptic('select')
    setDesign(next)
    if (demo) return
    const { error } = await supabase.rpc('owner_set_menu_design', { target: restaurant.id, design: next })
    if (error) {
      setDesign(before)
      return toast.error(error.message || 'Could not save that')
    }
    refreshPublicPages('restaurant')
    await onSaved()
  }
  return (
    <>
      <p className="os-note">Extras for your menu. Each one is off until you turn it on.</p>
      <OsGroup>
        <OsToggleRow icon={<ShieldAlert size={19} />} title="Allergen chart"
          sub="Tick the allergens on each dish. Diners who turn on allergens for themselves see them, and it prints as a chart."
          on={design.allergens} onChange={(v) => set('allergens', v)} />
        {design.allergens && onPrint && <OsRow icon={<Printer size={19} />} title="Print the allergen chart" sub="Every dish and its allergens, as a PDF" onClick={onPrint} />}
        <OsToggleRow icon={<Sparkles size={19} />} title="New label" sub="New shows on a dish for 30 days after you add it"
          on={design.auto_new} onChange={(v) => set('auto_new', v)} />
        <OsToggleRow icon={<CalendarClock size={19} />} title="Coming soon dishes"
          sub="Show a dish before it launches. Diners can tap “Tell me when it’s on” and get a notification when you switch it on."
          on={design.coming} onChange={(v) => set('coming', v)} />
      </OsGroup>
      <p className="os-note">“Of the day” is a way to show a category: pick it in the category’s settings.</p>
    </>
  )
}

export function OwnerDailyCard({
  menu,
  sections,
  supabase,
  demo,
  onMenu,
}: {
  menu: MenuDish[]
  sections: MenuSection[]
  supabase: any
  demo: boolean
  onMenu: (menu: MenuDish[]) => void
}) {
  const today = torontoToday()
  const daily = sections
    .map((s) => ({ s, display: normalizeDisplay(s.display) }))
    .filter((x) => x.display.effect === 'daily')
    .sort((a, b) => a.s.position - b.s.position)
  if (!daily.length) return null
  async function flip(d: MenuDish, on: boolean) {
    haptic('tap')
    onMenu(menu.map((x) => (x.id === d.id ? { ...x, daily_on: on ? today : null } : x)))
    if (demo) return
    const { error } = await supabase.rpc('owner_dish_daily', { target_dish: d.id, on_: on })
    if (error) {
      onMenu(menu)
      return toast.error(error.message || 'Could not do that')
    }
    refreshPublicPages('restaurant')
  }
  return (
    <>
      {daily.map(({ s, display }) => {
        const dishes = menu.filter((d) => d.section_id === s.id).sort((a, b) => (a.position ?? 1e4) - (b.position ?? 1e4) || a.name.localeCompare(b.name))
        const on = dishes.filter((d) => dailyOn(d, display, today)).length
        return (
          <OsGroup key={s.id} label={s.name} note={dishes.length ? `${on} on${display.keep ? '' : ' today'}${display.keep ? '' : '. They clear by themselves tonight.'}` : 'Add dishes to this category on the Menu page.'}>
            {dishes.length > 0 && (
              <div className="flex flex-wrap gap-2 py-3">
                {dishes.map((d) => {
                  const isOn = dailyOn(d, display, today)
                  return (
                    <button key={d.id} type="button" aria-pressed={isOn} className={`chip ${isOn ? 'chip-active' : ''}`} onClick={() => flip(d, !isOn)}>
                      {d.name}
                    </button>
                  )
                })}
              </div>
            )}
          </OsGroup>
        )
      })}
    </>
  )
}
