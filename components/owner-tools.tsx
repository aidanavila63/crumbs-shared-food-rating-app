'use client'
// Round 89 owner tools: tap counts (O3), the table QR menu (O1), "Owner says" tags (O14),
// "we moved / new name / closed" (O7) and changing all prices at once (O5).
// The database side is supabase/migrations/20261126_round89.sql; the small rules are in
// lib/owner-tools.ts.
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Copy, Download, Gift, Heart, Megaphone, Moon, Printer, QrCode } from 'lucide-react'
import { toast } from 'sonner'
import { haptic } from '@/lib/motion'
import { siteOrigin } from '@/lib/site'
import { restaurantPath } from '@/lib/public-page'
import {
  changedPrice,
  cleanTags,
  noticeHeadline,
  readNotice,
  SUGGESTED_TAGS,
  TAP_KINDS,
  tapText,
  type OwnerTools,
} from '@/lib/owner-tools'
import { menuDef, type MenuDish, type MenuSection, type OwnerMenuRow, type Restaurant } from '@/lib/restaurants'
import { downloadPoster } from './owner-extras'
import { findOnOsm } from './place-search'
import { badgeSnippet } from '@/lib/site-badge'
import { menuDishes } from '@/lib/ocr-parse'
import { HOLIDAY_WHEN, HOLIDAYS, normalizeDesign, SEASON_LABEL, styleById, type MenuDesign, type Season } from '@/lib/menu-design'
import { buildTableMenu, clockLabel } from '@/lib/table-menu-data'
import { torontoToday } from '@/lib/holidays'
import { photoUrl } from '@/lib/photos'
import { refreshPublicPages } from '@/lib/refresh-public'
import { MenuLookStudio, Scaled } from './menu-studio'
import { MenuView } from './menu-view'
import { Sheet } from './sheet'
import { PhotoButton } from './photo-button'
import { PageFrame } from './page-frame'
import { OsCheck, OsGroup, OsPageHead, OsRow, OsSegmented, OsToggleRow, useWide } from './owner-ui'
import { dishKey } from '@/lib/restaurants'

const notReady = (error: any, fn: string) =>
  new RegExp(`${fn}|schema cache|PGRST202`, 'i').test(error?.message ?? '')

const DEMO_TOOLS: OwnerTools = {
  city: 'etobicoke',
  slug: 'lantern-pho',
  taps: {
    call: { last30: 14, before: 9 },
    directions: { last30: 41, before: 38 },
    website: { last30: 12, before: 12 },
    book: { last30: null, before: 0 },
    menu: { last30: 63, before: 50 },
    table_menu: { last30: 88, before: 0 },
  },
}

/** The owner's numbers and the page's link; null until loaded (or before the SQL has run). */
export function useOwnerTools(supabase: any, restaurantId: string, demo: boolean) {
  const [tools, setTools] = useState<OwnerTools | null>(demo ? DEMO_TOOLS : null)
  useEffect(() => {
    if (demo) return
    let live = true
    Promise.resolve(supabase.rpc('owner_tools', { target: restaurantId }))
      .then(({ data, error }: any) => {
        if (live && !error && data) setTools(data)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [supabase, restaurantId, demo])
  return tools
}

/** O3: how often people tapped Call, Directions… on your page (last 30 days). */
export function OwnerTaps({ tools }: { tools: OwnerTools | null }) {
  if (!tools) return null
  return (
    <section className="surface flex flex-col gap-2">
      <h3 className="font-serif text-xl font-bold">Taps on your page</h3>
      <p className="text-xs text-muted-foreground">Last 30 days. Totals only, never who.</p>
      <div className="grid grid-cols-2 gap-2">
        {TAP_KINDS.map((k) => {
          const t = tapText(tools.taps[k.id])
          return (
            <div key={k.id} className="surface-soft !p-2">
              <p className="font-serif text-xl text-primary">{t.now}</p>
              <p className="text-xs font-semibold">{k.label}</p>
              {t.trend && <p className="text-[0.7rem] text-muted-foreground">{t.trend}</p>}
            </div>
          )
        })}
      </div>
    </section>
  )
}


/** O1: a poster for the tables — scanning it opens just your menu. O15 v2 (Round 99): its look. */
export function OwnerTableQr({
  name,
  tools,
  restaurant,
  menu = [],
  sections = [],
  menus = [],
  supabase,
  demo,
  onSaved,
}: {
  name: string
  tools: OwnerTools | null
  restaurant?: Restaurant
  menu?: MenuDish[]
  sections?: MenuSection[]
  menus?: OwnerMenuRow[]
  supabase?: any
  demo?: boolean
  onSaved?: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [design, setDesign] = useState<MenuDesign>(() => normalizeDesign(restaurant?.menu_design, restaurant?.menu_theme))
  const [logo, setLogo] = useState<string | null>(restaurant?.logo_path ?? null)
  // Round 102: on a computer the studio opens full screen. Round 103: on a phone it opens as its own page.
  const computer = useWide('(min-width: 1024px)')
  // Round 152: the diners' menu and the print page open here with a Back, not in a new tab
  const [frame, setFrame] = useState<{ src: string; title: string } | null>(null)
  const [open, setOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const close = () => {
    if (dirty && !window.confirm('Close without saving your new look?')) return
    setOpen(false)
    setDirty(false)
  }
  useEffect(() => {
    if (!open || !computer) return
    // Esc closes the designer only, not the owner tools under it
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      e.preventDefault()
      close()
    }
    window.addEventListener('keydown', onKey, true)
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = before
    }
  })
  const today = torontoToday()
  // the preview is drawn from your real menu, the same way diners see it
  const preview = useMemo(
    () =>
      buildTableMenu(
        {
          name,
          cuisine: restaurant?.cuisine ?? null,
          menu: menu.filter((d) => !d.hidden).map((d) => ({ name: d.name, price: d.price, course: d.course, dietary: d.dietary, description: d.description, served: d.served, menu_name: d.menu_name })),
          menus: menus.map(menuDef),
          menu_sections: sections,
          menu_items: menu.map((d) => ({
            id: d.id, name: d.name, section: d.section_id ?? null, position: d.position ?? null, prices: d.prices ?? null, sold_out_on: d.sold_out_on ?? null,
            badges: d.badges ?? null, swatch: d.swatch ?? null, name_local: d.name_local ?? null, spice: d.spice ?? null, pairs_with: d.pairs_with ?? null,
            photo_path: d.photo_path ?? null, dietary: d.dietary, menu_ids: d.menu_ids ?? null,
            daily_on: d.daily_on ?? null, coming_soon: d.coming_soon ?? false, allergens: d.allergens ?? null, added: d.created_at?.slice(0, 10) ?? null,
          })),
          menu_design: design,
        },
        { today, meal: null, logo: photoUrl(logo) },
      ).data,
    [name, restaurant?.cuisine, menu, sections, menus, today, logo, design],
  )
  async function saveDesign(next: MenuDesign, quiet = false) {
    setSaving(true)
    const before = design
    setDesign(next)
    try {
      if (!demo && restaurant) {
        const { error } = await supabase.rpc('owner_set_menu_design', { target: restaurant.id, design: next })
        if (error) throw new Error(/owner_set_menu_design|schema cache|PGRST202/i.test(error.message ?? '') ? 'The new menu designs aren’t switched on yet' : error.message)
        refreshPublicPages('restaurant')
        onSaved?.()
      }
      haptic('success')
      if (!quiet) toast.success('Menu look saved')
      return true
    } catch (error: any) {
      setDesign(before)
      toast.error(error?.message || 'Could not save that')
      return false
    } finally {
      setSaving(false)
    }
  }
  async function saveLogo(path: string | null) {
    setLogo(path)
    if (demo || !restaurant) return true
    // the logo lives with the restaurant page; Round 95's call keeps it (and leaves the old look as it was)
    const { error } = await supabase.rpc('owner_set_menu_look', { target: restaurant.id, theme: restaurant.menu_theme ?? 'crumbs', logo: path })
    if (error) {
      toast.error(/owner_set_menu_look|schema cache|PGRST202/i.test(error.message ?? '') ? 'Logos aren’t switched on yet' : error.message)
      return false
    }
    refreshPublicPages('restaurant')
    onSaved?.()
    return true
  }
  if (!tools?.city || !tools.slug) return null
  const link = `${siteOrigin()}${restaurantPath(tools.city, tools.slug)}/menu`
  const menuPath = `${restaurantPath(tools.city, tools.slug)}/menu`
  const openMenu = (src = menuPath) => setFrame({ src, title: 'What diners see' })
  const openPrint = () => setFrame({ src: `${menuPath}/print`, title: 'Print' })
  async function make() {
    setBusy(true)
    try {
      await downloadPoster({
        link,
        name,
        title: 'Scan for our menu',
        line1: 'Point your camera here to see the menu,',
        line2: 'today’s specials and what people love.',
        qrLabel: `QR code that opens ${name}’s menu`,
        file: 'table-menu',
      })
      haptic('success')
    } catch {
      toast.error('Could not make the poster')
    } finally {
      setBusy(false)
    }
  }
  const studio = restaurant && (
    <MenuLookStudio
      key={restaurant.id}
      initial={design}
      data={preview}
      today={today}
      saving={saving}
      onSave={async (next) => { if (await saveDesign(next)) { setDirty(false); if (!computer) setOpen(false) } }}
      previewLink={menuPath}
      onOpenLink={openMenu}
      onDirtyChange={setDirty}
      logoSlot={<PhotoButton path={logo} folder={restaurant.id} supabase={supabase} demo={!!demo} label="Your logo" aspect={1} onChange={saveLogo} />}
    />
  )
  // a phone: the studio is a page of its own (the list stays one tap back)
  if (open && !computer && studio)
    return (
      <div className="os-inner flex min-w-0 flex-col gap-4">
        <OsPageHead back="Table menu" onBack={close} title="Change the look" />
        {studio}
        {frame && <PageFrame src={frame.src} title={frame.title} onClose={() => setFrame(null)} />}
      </div>
    )
  const lookName = design.mode === 'style' ? styleById(design.style)?.label ?? 'Ready-made' : 'Your own colours'
  const set = (patch: Partial<MenuDesign>) => saveDesign({ ...design, ...patch }, true)
  const holidayOn = (h: Season) => !design.skip.includes(h)
  const holidaysOn = HOLIDAYS.filter(holidayOn).length + (design.patio ? 1 : 0)
  return (
    <section className="flex min-w-0 flex-col gap-7">
      <p className="os-note !mt-0">
        A QR for your tables opens just your menu, with no app or sign-in. Everything on it comes from your Menu; here you pick how it looks.
      </p>
      {restaurant && (
        <div className="flex items-center gap-4">
          <div className="w-[104px] shrink-0 overflow-hidden rounded-[16px] border-[5px] border-[#1C1C1E] shadow-md" aria-hidden="true">
            <Scaled width={375} height={640}>
              <MenuView data={preview} design={design} height="640px" />
            </Scaled>
          </div>
          <div className="flex min-w-0 flex-col items-start gap-1">
            <span className="font-serif text-xl">{lookName}</span>
            <span className="os-sub">{design.mode === 'style' ? `Colourway ${design.way + 1}` : 'Build your own'}</span>
            <button type="button" className="os-pill-btn mt-2 !min-h-10 !px-4" onClick={() => setOpen(true)}>Change the look</button>
            <button type="button" className="os-link !min-h-9" onClick={() => openMenu()}>See what diners see</button>
          </div>
        </div>
      )}
      {restaurant && (
        <>
          <OsGroup label="On the menu">
            <OsToggleRow icon={<Megaphone size={19} />} title="Today’s specials" sub="From your Specials & news" on={design.specials} onChange={(v) => set({ specials: v })} />
            <OsToggleRow icon={<Heart size={19} />} title="Loved on Crumbs" sub="Hearts on dishes 3+ groups love" on={design.loved} onChange={(v) => set({ loved: v })} />
            <OsToggleRow icon={<Moon size={19} />} title="Night mode" sub={design.night ? `Darker from ${clockLabel(design.night)} until 5 am` : 'Darker colours late at night'} on={!!design.night} onChange={(v) => set({ night: v ? '21:00' : null })} />
            {design.night && (
              <div className="os-sub-panel !py-2">
                <OsSegmented label="Night mode starts" options={[['19:00', '7 pm'], ['20:00', '8 pm'], ['21:00', '9 pm'], ['22:00', '10 pm']]} value={design.night} onChange={(v) => set({ night: v })} />
              </div>
            )}
          </OsGroup>
          <OsGroup label="Decorations" note={design.seasonal ? 'Each shows only around its own dates.' : undefined}>
            <OsToggleRow icon={<Gift size={19} />} title="Holiday decorations" sub={design.seasonal ? `${holidaysOn} of ${HOLIDAYS.length + 1} on` : 'Off'} on={design.seasonal} onChange={(v) => set(v ? { seasonal: true } : { seasonal: false, patio: false })} />
            {design.seasonal && (
              <div className="os-sub-panel">
                <div className="os-sub-head">
                  <span className="flex-1">Show these · {holidaysOn} of {HOLIDAYS.length + 1}</span>
                  <button type="button" className="font-semibold text-primary" onClick={() => set({ skip: [], patio: true })}>Select all</button>
                </div>
                {HOLIDAYS.map((h) => (
                  <OsCheck key={h} round dot={HOLIDAY_DOT[h]} label={SEASON_LABEL[h]} sub={HOLIDAY_WHEN[h]} checked={holidayOn(h)}
                    onChange={(v) => set({ skip: v ? design.skip.filter((x) => x !== h) : [...design.skip, h] })} />
                ))}
                <OsCheck round dot={HOLIDAY_DOT.patio} label="Patio lights" sub={HOLIDAY_WHEN.patio} checked={design.patio} onChange={(v) => set({ patio: v })} />
              </div>
            )}
          </OsGroup>
        </>
      )}
      <OsGroup label="For your tables">
        <OsRow icon={<Download size={19} />} title={busy ? 'Making it…' : 'Download table QR'} sub="A poster for each table" onClick={make} right={null} />
        <OsRow icon={<Printer size={19} />} title="Table tents and a paper menu" sub="PDFs to print, in your look" onClick={openPrint} />
      </OsGroup>
      {open && computer && studio && createPortal(
        <div className="fixed inset-0 z-[80] flex flex-col bg-[var(--card)]" role="dialog" aria-modal="true" aria-label={`Menu designer for ${name}`}>
          <header className="flex items-center gap-3 border-b border-border px-5 py-3">
            <QrCode size={20} aria-hidden="true" />
            <h2 className="min-w-0 flex-1 truncate font-serif text-xl font-bold">Menu designer · {name}</h2>
            <button type="button" className="text-sm font-semibold text-primary underline" onClick={openPrint}>Print</button>
            <button type="button" className="secondary !min-h-10" onClick={close}>Done</button>
          </header>
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[1400px] px-5 py-5">{studio}</div>
          </div>
        </div>,
        document.body,
      )}
      {frame && <PageFrame src={frame.src} title={frame.title} onClose={() => setFrame(null)} />}
    </section>
  )
}
const HOLIDAY_DOT: Record<Season, string> = { christmas: '#C0392B', halloween: '#E67E22', valentines: '#D6517D', lunar: '#C9A227', diwali: '#E08A1E', patio: '#3D8B5A' }

/** O2 (Round 92): a "Rated on Crumbs" badge for your own website, linking to your Crumbs page. */
/** Round 103: how to add the badge, step by step, for the website builders restaurants use most. */
const BADGE_STEPS: [string, string[][]][] = [
  ['Wix', [
    ['Open your site in the Wix Editor', ''],
    ['Add an Embed HTML box', 'Add Elements (+) → Embed Code → Embed HTML'],
    ['Paste the code', 'Click Enter Code, choose Code, paste it, then Update'],
    ['Drag it where you want it, then Publish', ''],
  ]],
  ['Squarespace', [
    ['Edit the page you want it on', ''],
    ['Add a Code block', 'Click + (Add block) in a section → Code'],
    ['Paste the code into the block', 'Leave “Display source” off'],
    ['Save the page', ''],
  ]],
  ['WordPress', [
    ['Edit the page or footer you want it on', ''],
    ['Add a Custom HTML block', 'Click + and search “Custom HTML” (or type /html)'],
    ['Paste the code into the block', ''],
    ['Update (or Save) the page', ''],
  ]],
  ['Shopify', [
    ['Go to Online Store → Themes → Customize', ''],
    ['Add a Custom Liquid section', 'Add section → Custom Liquid, on the page you want'],
    ['Paste the code into its Liquid box', ''],
    ['Save', ''],
  ]],
  ['Other', [
    ['Find where your site lets you add HTML', 'Often called “Embed”, “HTML”, “Code” or “Custom code”'],
    ['Paste the code there', ''],
    ['Save or publish your site', ''],
    ['Not sure? Send these steps to whoever runs your website', ''],
  ]],
]

export function OwnerSiteBadge({ name, tools }: { name: string; tools: OwnerTools | null }) {
  const [help, setHelp] = useState(false)
  const [builder, setBuilder] = useState('Wix')
  if (!tools?.city || !tools.slug) return null
  const path = restaurantPath(tools.city, tools.slug)
  const code = badgeSnippet(siteOrigin(), path, name)
  const copy = () =>
    navigator.clipboard
      .writeText(code)
      .then(() => toast.success('Code copied'))
      .catch(() => toast.error('Couldn’t copy. Select the code and copy it'))
  const steps = BADGE_STEPS.find(([b]) => b === builder)?.[1] ?? []
  const share = () => {
    const text = `Could you add this Crumbs badge to our website (${builder})?\n\n${steps.map(([t, sub], i) => `${i + 1}. ${t}${sub ? `: ${sub}` : ''}`).join('\n')}\n\nThe code:\n${code}`
    if (navigator.share) navigator.share({ title: `${name}: Crumbs badge`, text }).catch(() => {})
    else window.open(`mailto:?subject=${encodeURIComponent(`${name}: Crumbs badge for our website`)}&body=${encodeURIComponent(text)}`, '_self')
  }
  return (
    <section className="surface flex flex-col gap-4">
      <h3 className="font-serif text-xl font-bold">Badge for your website</h3>
      <div className="flex flex-col items-center gap-2 py-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${path}/badge.svg`} alt={`${name} on Crumbs`} width={220} height={56} />
        <p className="os-note text-center">Shows your score once 3 groups have rated you (until then, “Find us on Crumbs”), and links to your page.</p>
      </div>
      <button className="primary" onClick={() => setHelp(true)}>Add it to your website</button>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-muted-foreground">Just the code</summary>
        <textarea className="field mt-2 font-mono text-xs" rows={4} readOnly value={code} aria-label="Badge code" />
        <button className="secondary mt-2 w-full" onClick={copy}>Copy the code</button>
      </details>
      {help && (
        <Sheet label="Add the badge to your website" onClose={() => setHelp(false)}>
          <div className="os-shell !gap-4 !pb-2">
            <h3 className="m-0 font-serif text-2xl">Add it to your website</h3>
            <p className="os-note !m-0">What is your website made with?</p>
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Website builder">
              {BADGE_STEPS.map(([b]) => (
                <button key={b} type="button" role="tab" aria-selected={builder === b} onClick={() => setBuilder(b)}
                  className={`min-h-9 rounded-full px-3.5 text-sm font-semibold ${builder === b ? 'bg-primary text-primary-foreground' : 'bg-[var(--os-fill)]'}`}>
                  {b}
                </button>
              ))}
            </div>
            <ol className="m-0 flex list-none flex-col gap-3.5 p-0" role="tabpanel" aria-label={`${builder} steps`}>
              {[['Copy the code', 'Tap the button below. It’s already filled in for your page'], ...steps].map(([t, sub], i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--primary)_12%,var(--card))] text-sm font-extrabold text-primary">{i + 1}</span>
                  <span className="flex flex-col gap-0.5 pt-0.5">
                    <span className="font-semibold leading-snug">{t}</span>
                    {sub && <span className="os-sub">{sub}</span>}
                  </span>
                </li>
              ))}
            </ol>
            <button type="button" className="primary w-full" onClick={copy}><Copy size={18} />Copy the code</button>
            <button type="button" className="os-link self-center" onClick={share}>Send these steps to whoever runs your website</button>
          </div>
        </Sheet>
      )}
    </section>
  )
}

/** O14: short tags in your own words, shown on your page as "Owner says". */
export function OwnerTags({
  restaurant,
  supabase,
  demo,
  onSaved,
}: {
  restaurant: Restaurant
  supabase: any
  demo: boolean
  onSaved: () => void
}) {
  const saved = restaurant.owner_tags ?? []
  const [tags, setTags] = useState<string[]>(saved)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  // (the parent keys this by the saved tags, so a reload starts it fresh)
  const savedKey = saved.join('|')
  const checked = cleanTags(tags)
  const dirty = checked.tags.join('|') !== savedKey
  function add(text: string) {
    const next = cleanTags([...tags, text])
    if (next.error) return toast.error(next.error)
    setTags(next.tags)
    setDraft('')
  }
  async function save() {
    if (checked.error) return toast.error(checked.error)
    if (demo) {
      toast.success('Tags saved')
      return
    }
    setBusy(true)
    const { error } = await supabase.rpc('owner_set_tags', { target: restaurant.id, tags: checked.tags })
    setBusy(false)
    if (error)
      return toast.error(notReady(error, 'owner_set_tags') ? 'Tags aren’t switched on yet' : error.message)
    haptic('success')
    toast.success('Saved. They show on your page as “Owner says”')
    onSaved()
  }
  return (
    <section className="surface flex flex-col gap-2">
      <h3 className="font-serif text-xl font-bold">Owner says</h3>
      <p className="text-sm text-muted-foreground">
        Up to 6 short tags in your own words, shown on your page under “Owner says”. For diet and
        access details (vegan, step-free…), use Good to know instead.
      </p>
      <div className="flex flex-wrap gap-2">
        {tags.map((t) => (
          <button
            key={t}
            className="chip chip-active"
            aria-label={`Remove ${t}`}
            onClick={() => setTags(tags.filter((x) => x !== t))}
          >
            {t} ✕
          </button>
        ))}
        {!tags.length && <span className="text-sm text-muted-foreground">No tags yet</span>}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (draft.trim()) add(draft)
        }}
      >
        <input
          className="field flex-1"
          maxLength={30}
          placeholder="e.g. Since 1987"
          aria-label="New tag"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button className="secondary" type="submit" disabled={!draft.trim() || tags.length >= 6}>
          Add
        </button>
      </form>
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED_TAGS.filter((s) => !tags.some((t) => t.toLowerCase() === s.trim().toLowerCase())).map((s) => (
          <button
            key={s}
            className="chip text-xs"
            disabled={tags.length >= 6}
            onClick={() => (s.endsWith(' ') ? setDraft(s) : add(s))}
          >
            + {s.trim()}
            {s.endsWith(' ') ? '…' : ''}
          </button>
        ))}
      </div>
      <button className="primary" disabled={!dirty || busy || !!checked.error} onClick={save}>
        {busy ? 'Saving…' : 'Save tags'}
      </button>
    </section>
  )
}

type Change = 'moved' | 'renamed' | 'closed'
const CHANGE_LABEL: Record<Change, string> = {
  moved: 'We moved',
  renamed: 'New name',
  closed: 'Closed for good',
}

/** O7: one place to say "we moved", "we have a new name" or "we closed" — the detail changes and
 *  a notice shows on your page (90 days, or while closed). */
export function OwnerBigChange({
  restaurant,
  supabase,
  demo,
  onSaved,
}: {
  restaurant: Restaurant
  supabase: any
  demo: boolean
  onSaved: () => void
}) {
  const [change, setChange] = useState<Change | null>(null)
  const [value, setValue] = useState('')
  const [note, setNote] = useState('')
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const current = readNotice(restaurant.owner_notice)
  const showing =
    current && (!current.until || current.until >= new Date().toISOString().slice(0, 10)) ? current : null

  function pick(next: Change | null) {
    setChange(next)
    setValue('')
    setNote('')
    setSure(false)
  }
  async function save() {
    if (!change) return
    if (change !== 'closed' && !value.trim())
      return toast.error(change === 'moved' ? 'Type the new address' : 'Type the new name')
    if (change === 'closed' && !sure) return setSure(true)
    if (demo) {
      toast.success('Done. Your page shows the notice')
      return pick(null)
    }
    setBusy(true)
    try {
      let lat: number | null = null
      let lng: number | null = null
      if (change === 'moved') {
        // put the pin on the new address if the map knows it (otherwise the address still changes)
        const found = await findOnOsm(value.trim(), null).catch(() => null)
        if (found?.latitude != null && found.longitude != null) {
          lat = found.latitude
          lng = found.longitude
        }
      }
      const { error } = await supabase.rpc('owner_big_change', {
        target: restaurant.id,
        change,
        new_value: change === 'closed' ? null : value.trim(),
        note: note.trim() || null,
        lat,
        lng,
      })
      if (error)
        throw new Error(notReady(error, 'owner_big_change') ? 'This isn’t switched on yet' : error.message)
      haptic('success')
      toast.success(
        change === 'moved' && lat === null
          ? 'Address changed. We couldn’t place it on the map yet. Members’ map checks will fix the pin.'
          : 'Done. Your page shows the notice',
      )
      pick(null)
      onSaved()
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that')
    } finally {
      setBusy(false)
    }
  }
  async function takeDown() {
    if (demo) return toast.success('Notice taken down')
    const { error } = await supabase.rpc('owner_big_change', { target: restaurant.id, change: 'clear' })
    if (error) return toast.error(error.message)
    toast.success('Notice taken down')
    onSaved()
  }

  return (
    <section className="surface flex flex-col gap-2">
      <h3 className="font-serif text-xl font-bold">Big change?</h3>
      {showing && (
        <div className="surface-soft flex flex-col gap-1 text-sm">
          <p>
            <strong>Showing now:</strong>{' '}
            {noticeHeadline(showing, restaurant.name, restaurant.formatted_address)}
          </p>
          {showing.text && <p>“{showing.text}”</p>}
          <button className="self-start text-xs font-semibold text-primary underline" onClick={takeDown}>
            Take the notice down
          </button>
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        Changes the detail for everyone and puts a notice on your page. A new name keeps the old one
        under “Also known as”, so people still find you.
      </p>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(CHANGE_LABEL) as Change[]).map((c) => (
          <button
            key={c}
            className={`chip ${change === c ? 'chip-active' : ''}`}
            aria-pressed={change === c}
            onClick={() => pick(change === c ? null : c)}
          >
            {CHANGE_LABEL[c]}
          </button>
        ))}
      </div>
      {change && (
        <div className="flex flex-col gap-2">
          {change !== 'closed' && (
            <input
              className="field"
              maxLength={change === 'moved' ? 300 : 160}
              aria-label={change === 'moved' ? 'New address' : 'New name'}
              placeholder={change === 'moved' ? 'New address' : 'New name'}
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          )}
          <textarea
            className="field"
            rows={2}
            maxLength={200}
            aria-label="A note for your page (optional)"
            placeholder={
              change === 'closed'
                ? 'A note for your page (optional), e.g. Thank you for 12 great years'
                : 'A note for your page (optional)'
            }
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          {change === 'closed' && sure && (
            <p className="text-sm font-semibold text-destructive">
              Your page will say {restaurant.name} has closed for good. Tap again to confirm.
            </p>
          )}
          <div className="flex gap-2">
            <button className="secondary flex-1" onClick={() => pick(null)}>
              Cancel
            </button>
            <button
              className={`${change === 'closed' ? 'secondary text-destructive' : 'primary'} flex-1`}
              disabled={busy}
              onClick={save}
            >
              {busy ? 'Saving…' : change === 'closed' ? (sure ? 'Yes, we’ve closed' : 'We’ve closed') : 'Save'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

const COURSE_CHOICES: { id: string; label: string }[] = [
  { id: '', label: 'Everything' },
  { id: 'starter', label: 'Starters' },
  { id: 'main', label: 'Mains' },
  { id: 'side', label: 'Sides' },
  { id: 'dessert', label: 'Desserts' },
  { id: 'drink', label: 'Drinks' },
]

/** O5: change all prices (or one course's) by a percentage, rounded to 5 cents. */
export function OwnerPriceChange({
  restaurantId,
  menu,
  supabase,
  demo,
  onMenu,
  onChanged,
}: {
  restaurantId: string
  menu: MenuDish[]
  supabase: any
  demo: boolean
  onMenu: (menu: MenuDish[]) => void
  onChanged: () => void
}) {
  const [open, setOpen] = useState(false)
  const [pct, setPct] = useState('')
  const [course, setCourse] = useState('')
  const [busy, setBusy] = useState(false)
  const n = Number(pct)
  const valid = pct.trim() !== '' && Number.isFinite(n) && n !== 0 && n >= -50 && n <= 100
  const affected = menu.filter(
    (d) => !d.hidden && d.price !== null && Number(d.price) > 0 && (!course || d.course === course),
  )
  async function apply() {
    if (!valid || !affected.length) return
    if (demo) {
      onMenu(
        menu.map((d) =>
          affected.some((a) => a.id === d.id) ? { ...d, price: changedPrice(Number(d.price), n) } : d,
        ),
      )
      toast.success(`${affected.length} prices changed`)
      setOpen(false)
      return
    }
    setBusy(true)
    const { data, error } = await supabase.rpc('owner_bulk_price', {
      target: restaurantId,
      pct: n,
      only_course: course || null,
    })
    setBusy(false)
    if (error)
      return toast.error(notReady(error, 'owner_bulk_price') ? 'This isn’t switched on yet' : error.message)
    haptic('success')
    toast.success(`${data ?? affected.length} prices changed`)
    setOpen(false)
    setPct('')
    onChanged()
  }
  if (!menu.some((d) => d.price !== null)) return null
  return (
    <section className="surface flex flex-col gap-2">
      <h3 className="font-serif text-xl font-bold">Change prices</h3>
      {!open ? (
        <>
          <p className="text-sm text-muted-foreground">
            Raise or lower every price at once (or one course), rounded to 5 cents.
          </p>
          <button className="secondary" onClick={() => setOpen(true)}>
            Change all prices…
          </button>
        </>
      ) : (
        <>
          <div className="flex gap-2">
            <label className="flex flex-1 flex-col gap-1 text-sm">
              By (%)
              <input
                className="field"
                inputMode="decimal"
                placeholder="e.g. 5 or -10"
                value={pct}
                onChange={(event) => setPct(event.target.value.replace(/[^\d.-]/g, ''))}
              />
            </label>
            <label className="flex flex-1 flex-col gap-1 text-sm">
              Which
              <select className="field" value={course} onChange={(event) => setCourse(event.target.value)}>
                {COURSE_CHOICES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {pct.trim() !== '' && !valid && (
            <p className="text-xs text-destructive">Pick a change between -50% and +100%</p>
          )}
          {valid && (
            <ul className="text-sm">
              {affected.slice(0, 3).map((d) => (
                <li key={d.id}>
                  {d.name}: ${Number(d.price).toFixed(2)} → <strong>${changedPrice(Number(d.price), n).toFixed(2)}</strong>
                </li>
              ))}
              {affected.length > 3 && (
                <li className="text-muted-foreground">…and {affected.length - 3} more</li>
              )}
              {!affected.length && <li className="text-muted-foreground">No priced dishes there</li>}
            </ul>
          )}
          <div className="flex gap-2">
            <button className="secondary flex-1" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="primary flex-1" disabled={!valid || !affected.length || busy} onClick={apply}>
              {busy ? 'Changing…' : `Change ${affected.length} price${affected.length === 1 ? '' : 's'}`}
            </button>
          </div>
        </>
      )}
    </section>
  )
}

/** O5 (Round 95): paste a price list ("Steak frites 32" a line) — prices change on dishes already on
 *  your menu, new ones are added. */
export function OwnerPastePrices({
  restaurantId,
  menu,
  supabase,
  demo,
  onChanged,
}: {
  restaurantId: string
  menu: MenuDish[]
  supabase: any
  demo: boolean
  onChanged: () => void
}) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const lines = text.trim() ? menuDishes(text) : []
  const known = new Map(menu.map((d) => [dishKey(d.name), d]))
  const changes = lines.filter((l) => known.has(dishKey(l.name)))
  const fresh = lines.filter((l) => !known.has(dishKey(l.name)))
  async function apply() {
    if (!lines.length) return
    if (demo) return toast('Not available in demo mode')
    setBusy(true)
    const { data, error } = await supabase.rpc('owner_paste_prices', {
      target: restaurantId,
      items: lines.slice(0, 150).map((l) => ({ name: l.name, price: l.price === null ? null : String(l.price) })),
    })
    setBusy(false)
    if (error)
      return toast.error(/owner_paste_prices|schema cache|PGRST202/i.test(error.message ?? '') ? 'This isn’t switched on yet' : error.message)
    haptic('success')
    toast.success(`${data?.changed ?? changes.length} prices updated, ${data?.added ?? fresh.length} dishes added`)
    setText('')
    setOpen(false)
    onChanged()
  }
  return (
    <section className="surface flex flex-col gap-2">
      <h3 className="font-serif text-xl font-bold">Paste a price list</h3>
      {!open ? (
        <>
          <p className="text-sm text-muted-foreground">
            One dish a line with its price (from your till, a spreadsheet or your website). Dishes already on your
            menu get the new price; the rest are added.
          </p>
          <button className="secondary" onClick={() => setOpen(true)}>
            Paste a list…
          </button>
        </>
      ) : (
        <>
          <textarea
            className="field"
            rows={6}
            aria-label="Price list"
            placeholder={'Steak frites 32\nOnion soup ........ 12.50\nCrème brûlée $9'}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          {lines.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Read {lines.length} line{lines.length === 1 ? '' : 's'}: {changes.length} price
              {changes.length === 1 ? '' : 's'} to update, {fresh.length} new dish{fresh.length === 1 ? '' : 'es'}.
            </p>
          )}
          <div className="flex gap-2">
            <button className="secondary flex-1" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="primary flex-1" disabled={!lines.length || busy} onClick={apply}>
              {busy ? 'Saving…' : 'Save prices'}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
