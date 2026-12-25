'use client'
import { OwnerPhotoAsk, OwnerQuestions, OwnerWishes } from './owner-asks'
import { OwnerSetup } from './standing'
import { OwnerGallery, OwnerLinks, OwnerToday } from './owner-today'
import { OwnerLicious } from './licious'
import { OwnerYearReview } from './owner-year'
import { OwnerTrend } from './trending'
import { OwnerInstagram, OwnerSticker } from './owner-kit'
import { OwnerWait } from './wait-line'
import { OwnerTips } from './owner-tips'
import { SuggestionBox } from './suggestion-box'
import { refreshPublicPages } from '@/lib/refresh-public'
// "Your restaurants": the area for verified owners (#100). Each page they run: what members
// suggest (grouped, never who), every detail, and the menu — add, fix prices, remove dishes.
// Price level isn't set by hand: it follows the menu's prices.
import { useEffect, useState } from 'react'
import {
  BadgeCheck, BookOpen, CalendarCheck, CalendarClock, CalendarDays, ChartColumn, ChevronRight, Clock, Info, Megaphone,
  Printer, QrCode, Receipt, Signpost, Sparkles, Star, Tag, Users,
  Camera,
  MessageSquare,
  MessageSquarePlus,
  MessageCircleQuestion,
  BarChart3,
  Images,
  SlidersHorizontal,
  Mail,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  contributeFact,
  keepDishPrice,
  keepOwnerValue,
  loadInsights,
  loadMenu,
  loadMenuSections,
  loadMenus,
  loadRestaurant,
  myRestaurants,
  ownerEditDish,
  ownerSuggestions,
  dishKey,
  type FactField,
  type Insights,
  type MenuDish,
  type MenuSection,
  type OwnerMenuRow,
  type OwnedRestaurant,
  type Restaurant,
  type Suggestion,
} from '@/lib/restaurants'
import { hoursToText, localUtcOffset } from '@/lib/hours-text'
import type { Hours } from '@/lib/place-info'
import { haptic } from '@/lib/motion'
import { track } from '@/lib/analytics'
import { Overlay } from './overlay'
import { FactEditor, STATUS, VerifiedBadge } from './restaurant-profile'
import { OwnerBooking, OwnerInsights, OwnerPosts, OwnerPoster, OwnerSpecialHours } from './owner-extras'
import { OwnerMenuPdf } from './menu-pdf'
import { OwnerTeam } from './owner-team'
import { MAIN_MENU_ID } from '@/lib/table-menu-data'
import { torontoToday } from '@/lib/holidays'
import { OwnerMenu, OwnerMenus } from './owner-menu-editor'
import { OwnerDailyCard, OwnerMenuOptions } from './owner-menu-options'
import { OwnerScheduled } from './owner-schedule'
import { OwnerNotes, useNewNotes } from './owner-notes'
import { canDo, PAGE_AREA, type Area } from '@/lib/team'
import { PageFrame } from './page-frame'
import { restaurantPath } from '@/lib/public-page'
import { OsGroup, OsPageHead, OsRow, useWide } from './owner-ui'
import { normalizeDesign, styleById } from '@/lib/menu-design'
import { OwnerHeadsUps } from './plan-headsup'
import {
  OwnerBigChange,
  OwnerPastePrices,
  OwnerPriceChange,
  OwnerSiteBadge,
  OwnerTableQr,
  OwnerTags,
  OwnerTaps,
  useOwnerTools,
} from './owner-tools'

const FIELDS: FactField[] = ['address', 'hours', 'phone', 'website', 'cuisine', 'status']
const LABEL: Partial<Record<FactField, string>> = {
  address: 'Address',
  hours: 'Hours',
  phone: 'Phone',
  website: 'Website',
  cuisine: 'Cuisine',
  status: 'Open?',
  name: 'Name',
}
function valueOf(r: Restaurant, f: FactField): unknown {
  if (f === 'address') return r.formatted_address
  if (f === 'hours') return r.opening_hours
  if (f === 'status') return r.business_status
  return (r as any)[f] ?? null
}
function showValue(f: FactField, v: unknown) {
  if (v === null || v === undefined || v === '') return null
  if (f === 'location') return 'Map pin in a different spot'
  if (f === 'hours') return hoursToText(v as Hours) || null
  if (f === 'status') return STATUS.find((s) => s.id === v)?.label ?? String(v)
  return String(v)
}

// ---------- demo data (no database) ----------
const DEMO_LIST: OwnedRestaurant[] = [
  {
    id: 'demo-owned',
    name: 'Jordan’s Kitchen',
    address: '12 Queen St W',
    saves: 14,
    dishes: 3,
    flagged: 1,
    suggestions: 1,
  },
]
const demoRestaurant = (): Restaurant =>
  ({
    id: 'demo-owned',
    source_key: 'demo-owned',
    name: 'Jordan’s Kitchen',
    formatted_address: '12 Queen St W',
    latitude: null,
    longitude: null,
    cuisine: 'Comfort food',
    price_level: 2,
    website: 'https://jordanskitchen.example',
    phone: '+1 416 555 0123',
    google_maps_url: null,
    opening_hours: {
      utc: -240,
      periods: [1, 2, 3, 4, 5].map((d) => ({ o: [d, 11, 0], c: [d, 21, 0] })),
    } as Hours,
    business_status: 'OPERATIONAL',
    hours_checked_at: null,
    details_checked_at: null,
    places_count: 14,
    owner_verified: true,
    owner_tags: ['Family-run', 'Since 2009'],
    menu_design: { v: 2, mode: 'custom', allergens: true, coming: true },
    sources: {
      address: 'owner',
      hours: 'owner',
      phone: 'owner',
      website: 'owner',
      cuisine: 'owner',
      price_level: 'owner',
    },
  }) as Restaurant
const demoMenu = (): MenuDish[] =>
  (
    [
      ['Brisket Sandwich', 17, 'main', true, false],
      ['Mac & Cheese', 14, 'main', true, false],
      ['Fried Pickles', 8, 'starter', false, true],
      ['Chili', 9, 'starter', true, false],
      ['Tomato soup', 8, 'starter', true, false],
      ['Split pea soup', 8, 'starter', true, false],
    ] as const
  ).map(([name, price, course, owner_ok, hidden], i) => ({
    id: `demo-owned-${i}`,
    restaurant_id: 'demo-owned',
    name,
    name_key: dishKey(name),
    price,
    description: null,
    course,
    dietary: [],
    source: 'photo',
    owner_ok,
    confirms: owner_ok ? 3 : 0,
    flags: hidden ? 2 : 0,
    hidden,
    price_checked_at: new Date().toISOString(),
    section_id: i < 2 ? 'demo-cat-mains' : i > 2 ? 'demo-cat-soup' : null,
    position: i,
    // Round 156: one soup on today
    daily_on: i === 3 ? torontoToday() : null,
  })) as MenuDish[]
const demoMenus = (): OwnerMenuRow[] => [
  { id: 'demo-menu-brunch', restaurant_id: 'demo-owned', name: 'Weekend brunch', position: 1, days: [0, 6], start_time: '10:00', end_time: '14:00', season: 'always', from_date: null, to_date: null },
  { id: 'demo-menu-patio', restaurant_id: 'demo-owned', name: 'Summer patio', position: 2, days: null, start_time: null, end_time: null, season: 'yearly', from_date: '2026-06-01', to_date: '2026-09-15' },
]
const demoSections = (): MenuSection[] => [
  { id: 'demo-cat-mains', restaurant_id: 'demo-owned', name: 'Smokehouse', name_local: null, menu_name: null, position: 0, display: { effect: 'list' } },
  { id: 'demo-cat-soup', restaurant_id: 'demo-owned', name: 'Soups of the day', name_local: null, menu_name: null, position: 1, display: { effect: 'daily' } },
]

/** The list of pages you run; tap one to manage it. */
export function OwnerPanel({ supabase, demo }: { supabase: any; demo: boolean }) {
  // E14 (Round 77): leaving the owner tools refreshes the public restaurant pages straight away.
  useEffect(() => () => refreshPublicPages('restaurant'), [])
  const [list, setList] = useState<OwnedRestaurant[] | null>(demo ? DEMO_LIST : null)
  const [open, setOpen] = useState<OwnedRestaurant | null>(null)
  const [round, setRound] = useState(0)
  useEffect(() => {
    if (demo) return
    let cancelled = false
    myRestaurants(supabase).then((rows) => !cancelled && setList(rows))
    return () => {
      cancelled = true
    }
  }, [demo, supabase, round])

  return (
    <div className="stagger flex flex-col gap-3">
      <div className="surface flex flex-col gap-2">
        <VerifiedBadge />
        <p className="text-sm text-muted-foreground">
          Your pages show <strong>Verified by Owner</strong> to everyone on Crumbs. Only you can
          change their details; members can still send you suggestions. Your profile just says
          “Restaurant owner”, never which one.
        </p>
      </div>
      {list === null && <div className="skeleton h-20" />}
      {list?.length === 0 && (
        <p className="empty text-sm text-muted-foreground">
          No restaurants yet. Claim yours from its page: “Something wrong or missing?” → “Own or
          manage this place?”.
        </p>
      )}
      {list?.map((r) => (
        <button
          key={r.id}
          className="owner-row"
          onClick={() => {
            haptic('tap')
            setOpen(r)
          }}
        >
          <span className="min-w-0 flex-1">
            <span className="block font-serif text-xl font-bold">{r.name}</span>
            <span className="block text-xs text-muted-foreground">
              {[
                r.address,
                `saved by ${r.saves} group${r.saves === 1 ? '' : 's'}`,
                `${r.dishes} dish${r.dishes === 1 ? '' : 'es'}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            {(r.suggestions > 0 || r.flagged > 0) && (
              <span className="mt-1 block text-xs font-bold text-primary">
                {[
                  r.suggestions
                    ? `${r.suggestions} suggestion${r.suggestions === 1 ? '' : 's'}`
                    : '',
                  r.flagged ? `${r.flagged} dish${r.flagged === 1 ? '' : 'es'} flagged` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            )}
          </span>
          <ChevronRight size={18} className="shrink-0 text-muted-foreground" />
        </button>
      ))}
      {open && (
        <Overlay
          label={`Manage ${open.name}`}
          // Round 153: a page with "‹ Your restaurants" at the top, like every other page, not a ✕
          back="Your restaurants"
          onClose={() => {
            setOpen(null)
            setRound((n) => n + 1)
          }}
        >
          <OwnerRestaurant
            id={open.id}
            supabase={supabase}
            demo={demo}
            onLeft={() => {
              setOpen(null)
              setRound((n) => n + 1)
            }}
          />
        </Overlay>
      )}
    </div>
  )
}

function OwnerRestaurant({ id, supabase, demo, onLeft }: { id: string; supabase: any; demo: boolean; onLeft: () => void }) {
  const [r, setR] = useState<Restaurant | null>(demo ? demoRestaurant() : null)
  const [menu, setMenu] = useState<MenuDish[]>(demo ? demoMenu() : [])
  const [sections, setSections] = useState<MenuSection[]>(demo ? demoSections() : [])
  const [menus, setMenus] = useState<OwnerMenuRow[]>(demo ? demoMenus() : [])
  // Round 103: which owner page is open (null = the list); a computer shows the list as a sidebar
  const [page, setPage] = useState<string | null>(null)
  // Round 156: the printable allergen chart opens over the tools
  const [frame, setFrame] = useState<{ src: string; title: string } | null>(null)
  // Round 153: which menu the Menu page is building (main, or one from Menus & times)
  const [menuSel, setMenuSel] = useState<string>(MAIN_MENU_ID)
  const wide = useWide()
  const go = (next: string | null) => {
    setPage(next)
    setEditing(null)
    // start each page at its top
    requestAnimationFrame(() => document.querySelector('.overlay-scroll:has(.os-shell)')?.scrollTo({ top: 0 }))
  }
  const [suggestions, setSuggestions] = useState<Suggestion[]>(
    demo
      ? [
          {
            field: 'hours',
            value: {
              utc: -240,
              periods: [1, 2, 3, 4, 5, 6].map((d) => ({ o: [d, 11, 0], c: [d, 22, 0] })),
            },
            people: 2,
            photo: true,
            latest: new Date().toISOString(),
          },
          {
            field: 'dish_price',
            dish_id: 'demo-owned-0',
            dish: 'Brisket Sandwich',
            current: 17,
            value: 18.5,
            people: 3,
            photo: true,
            latest: new Date().toISOString(),
          },
        ]
      : [],
  )
  const [mine, setMine] = useState<Area[] | null>(null)
  const may = (area: Area) => canDo(mine, area)
  const [newNotes, setNewNotes] = useNewNotes(id, supabase, demo, canDo(mine, 'questions'))
  const [insights, setInsights] = useState<Insights | null>(
    demo ? { visits: 31, groups: 9, per_head: 26, takeout_share: 40 } : null,
  )
  const [editing, setEditing] = useState<FactField | null>(null)
  // Round 89: tap counts and the page's link (for the table QR)
  const tools = useOwnerTools(supabase, id, demo)

  async function reload() {
    if (demo) return
    const [fresh, m, s, cats, ms] = await Promise.all([
      loadRestaurant(supabase, id),
      loadMenu(supabase, id),
      ownerSuggestions(supabase, id).catch(() => []),
      loadMenuSections(supabase, id),
      loadMenus(supabase, id),
    ])
    setR(fresh)
    setMenu(m.menu)
    setSuggestions(s)
    setSections(cats)
    setMenus(ms)
  }
  useEffect(() => {
    if (demo) return
    // #390 (Round 157): anything scheduled for today happens now (the daily job does it at ~9 am),
    // and people who asked about a dish that just went on are told
    supabase.rpc('owner_apply_due', { target: id }).then(({ data }: { data: { dish: string }[] | null }) => {
      for (const l of data ?? []) fetch('/api/notify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'dish_launched', dish: l.dish }) }).catch(() => {})
      return reload()
    }, () => reload())
    loadInsights(supabase, id).then(setInsights)
    // #404 (Round 158): what I can do here (null = everything)
    supabase.rpc('my_team_areas', { target: id }).then(({ data, error }: { data: Area[] | null; error: unknown }) => !error && setMine(data ?? null), () => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, demo])

  async function setFact(fact: FactField, val: unknown) {
    try {
      if (demo) {
        const column: Record<string, string> = {
          address: 'formatted_address',
          hours: 'opening_hours',
          status: 'business_status',
        }
        setR((cur) => (cur ? ({ ...cur, [column[fact] ?? fact]: val } as Restaurant) : cur))
        setSuggestions((cur) => cur.filter((s) => s.field !== fact))
      } else {
        await contributeFact(supabase, id, fact, val, 'in_person')
        await reload()
      }
      haptic('success')
      track('owner_fact', { fact })
      toast.success(`${LABEL[fact] ?? 'Detail'} updated for everyone`)
      setEditing(null)
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that')
    }
  }
  async function keep(s: Suggestion) {
    try {
      if (!demo) {
        if (s.field === 'dish_price') await keepDishPrice(supabase, s.dish_id!)
        else await keepOwnerValue(supabase, id, s.field)
      }
      setSuggestions((cur) =>
        cur.filter((x) =>
          s.field === 'dish_price' ? x.dish_id !== s.dish_id : x.field !== s.field,
        ),
      )
      toast.success('Kept yours')
    } catch (error: any) {
      toast.error(error?.message || 'Could not do that')
    }
  }
  async function use(s: Suggestion) {
    if (s.field !== 'dish_price') return setFact(s.field, s.value)
    try {
      const dish = menu.find((d) => d.id === s.dish_id)
      if (demo) {
        setMenu((cur) =>
          cur.map((d) => (d.id === s.dish_id ? { ...d, price: Number(s.value) } : d)),
        )
      } else {
        await ownerEditDish(supabase, s.dish_id!, {
          name: dish?.name ?? s.dish,
          price: Number(s.value),
          course: dish?.course ?? null,
        })
        await reload()
      }
      setSuggestions((cur) => cur.filter((x) => x.dish_id !== s.dish_id))
      haptic('success')
      toast.success(`${s.dish} is now $${s.value}`)
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that')
    }
  }

  if (!r) return <div className="skeleton h-40" />
  const utc = (r.opening_hours as Hours | null)?.utc ?? localUtcOffset()
  const look = normalizeDesign(r.menu_design, r.menu_theme)

  const suggestionsPage = (
    <section className="flex flex-col gap-3">
      <p className="os-note">
        What people who saved your restaurant say is different. Use it, or keep yours. If you’re away for 30+ days,
        something 3+ people agree on for 2 weeks updates by itself.
      </p>
      {suggestions.length === 0 && <p className="text-sm text-muted-foreground">Nothing to check right now.</p>}
      {suggestions.map((s, i) => (
        <div key={i} className="surface-soft flex flex-col gap-1 text-sm">
          {s.field === 'dish_price' ? (
            <p>
              <strong>{s.dish}:</strong> ${Number(s.value).toFixed(Number(s.value) % 1 ? 2 : 0)}
              {s.current !== null && s.current !== undefined && <span className="text-muted-foreground"> (yours: ${Number(s.current)})</span>}
            </p>
          ) : (
            <p>
              <strong>{LABEL[s.field] ?? s.field}:</strong> {showValue(s.field, s.value)}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            {s.people} {s.people === 1 ? 'person' : 'people'}
            {s.photo ? ' · from a photo' : ''}
          </p>
          <div className="flex gap-2">
            <button className="secondary !min-h-9 flex-1 text-sm" onClick={() => keep(s)}>Keep mine</button>
            <button className="primary !min-h-9 flex-1 text-sm" onClick={() => use(s)}>Use this</button>
          </div>
        </div>
      ))}
    </section>
  )
  const factRows = (fields: FactField[]) =>
    fields.map((f) => {
      const text = showValue(f, valueOf(r, f))
      return (
        <div key={f} className="flex flex-col">
          <OsRow title={LABEL[f]} sub={text ?? 'Not set'} right={editing === f ? null : <span className="os-value">{text ? 'Edit' : 'Add'}</span>} onClick={editing === f ? undefined : () => setEditing(f)} />
          {editing === f && (
            <div className="py-3">
              <FactEditor field={f} initial={valueOf(r, f)} utc={utc} hideHow saveLabel="Save" onCancel={() => setEditing(null)} onSave={(val) => setFact(f, val)} />
            </div>
          )}
        </div>
      )
    })

  // Round 103: every owner tool has its own page, opened from a settings-style list (a sidebar on a computer)
  const pages: OwnerPageDef[] = [
    { id: 'menu', group: 'Your menu', title: 'Menu', icon: <BookOpen size={19} />, sub: menus.length ? `${menus.length + 1} menus · ${menu.length} dish${menu.length === 1 ? '' : 'es'}` : `${menu.length} dish${menu.length === 1 ? '' : 'es'} · ${sections.length} categor${sections.length === 1 ? 'y' : 'ies'}`, wide: true,
      body: () => <OwnerMenu restaurantId={id} menu={menu} sections={sections} menus={menus} supabase={supabase} demo={demo} onMenu={setMenu} onSections={setSections} onChanged={reload} openPage={go}
        selected={menus.some((m) => m.id === menuSel) ? menuSel : MAIN_MENU_ID} onSelect={setMenuSel} options={look} /> },
    // Round 156: #391 allergens, #394 New label, #393 coming soon
    { id: 'options', group: 'Your menu', title: 'Menu options', icon: <SlidersHorizontal size={19} />,
      sub: [look.allergens ? 'Allergens' : '', look.auto_new ? 'New label' : '', look.coming ? 'Coming soon' : ''].filter(Boolean).join(' · ') || 'Allergens, New label, coming soon',
      body: () => <OwnerMenuOptions restaurant={r} supabase={supabase} demo={demo} onSaved={reload}
        onPrint={tools?.city && tools.slug ? () => setFrame({ src: `${restaurantPath(tools.city!, tools.slug!)}/menu/print?what=allergens`, title: 'Allergen chart' }) : undefined} /> },
    { id: 'menus', group: 'Your menu', title: 'Menus & times', icon: <Clock size={19} />, sub: menus.length ? ['Main', ...menus.map((m) => m.name)].join(' · ') : 'Just your main menu',
      body: () => <OwnerMenus restaurantId={id} menus={menus} supabase={supabase} demo={demo} onMenus={setMenus} onChanged={reload}
        onBuild={(mid) => { setMenuSel(mid); go('menu') }}
        tvLink={(mid) => (tools?.city && tools.slug ? `${restaurantPath(tools.city, tools.slug)}/tv?menu=${mid}` : null)}
        onPreview={(src) => setFrame({ src, title: 'TV menu' })} /> },
    { id: 'table', group: 'Your menu', title: 'Table menu & QR', icon: <QrCode size={19} />, sub: look.mode === 'style' ? `${styleById(look.style)?.label ?? 'A ready-made'} look` : 'Your own colours',
      body: () => <OwnerTableQr name={r.name} tools={tools} restaurant={r} menu={menu} sections={sections} menus={menus} supabase={supabase} demo={demo} onSaved={reload} /> },
    { id: 'prices', group: 'Your menu', title: 'Prices & menu PDF', icon: <Receipt size={19} />, sub: 'Change all prices, schedule changes, upload a PDF', many: true,
      body: () => (
        <>
          <OwnerPriceChange restaurantId={id} menu={menu} supabase={supabase} demo={demo} onMenu={setMenu} onChanged={reload} />
          <OwnerPastePrices restaurantId={id} menu={menu} supabase={supabase} demo={demo} onChanged={reload} />
          <OwnerMenuPdf restaurantId={r.id} supabase={supabase} demo={demo} />
          {/* #390 (Round 157) */}
          <OwnerScheduled restaurantId={r.id} menu={menu} supabase={supabase} demo={demo} />
        </>
      ) },
    { id: 'details', group: 'Your page', title: 'Details', icon: <Info size={19} />, sub: r.formatted_address ?? 'Address, phone, website, cuisine',
      body: () => (
        <OsGroup note="Price level is set from your menu prices.">
          {factRows(FIELDS.filter((f) => f !== 'hours'))}
          <OsRow title="Price" sub={r.price_level ? '$'.repeat(r.price_level) : 'Not set'} right={null} />
        </OsGroup>
      ) },
    { id: 'hours', group: 'Your page', title: 'Hours', icon: <CalendarDays size={19} />, sub: 'Regular and special hours', many: true,
      body: () => (
        <>
          <OsGroup label="Regular hours">{factRows(['hours'])}</OsGroup>
          <OwnerSpecialHours restaurantId={r.id} hours={r.opening_hours as Hours | null} utc={utc} supabase={supabase} demo={demo} onChanged={reload} />
        </>
      ) },
    { id: 'specials', group: 'Your page', title: 'Specials & news', icon: <Megaphone size={19} />, sub: 'On your page and table menu',
      body: () => <OwnerPosts restaurantId={r.id} supabase={supabase} demo={demo} /> },
    { id: 'names', group: 'Your page', title: 'Names & tags', icon: <Tag size={19} />, sub: 'Other names and “Owner says”', many: true,
      body: () => (
        <>
          <OwnerNames restaurant={r} supabase={supabase} demo={demo} onSaved={reload} />
          <OwnerTags key={(r.owner_tags ?? []).join('|')} restaurant={r} supabase={supabase} demo={demo} onSaved={reload} />
        </>
      ) },
    // #248 / #278 / #281 (Round 133)
    { id: 'wait', group: 'Your page', title: 'Live wait', icon: <Clock size={19} />, sub: 'No wait, 15 min, 30 min or full',
      body: () => <OwnerWait restaurantId={r.id} supabase={supabase} demo={demo} /> },
    { id: 'tips', group: 'Your page', title: 'Tips from members', icon: <MessageSquare size={19} />, sub: 'Reply or like',
      body: () => <OwnerTips restaurantId={r.id} supabase={supabase} demo={demo} /> },
    // #280 / #282 / #284 (Round 136)
    { id: 'questions', group: 'Your page', title: 'Questions', icon: <MessageCircleQuestion size={19} />, sub: 'Answer as the restaurant',
      body: () => <OwnerQuestions restaurantId={r.id} supabase={supabase} demo={demo} /> },
    // #399 (Round 158)
    { id: 'notes', group: 'Your page', title: 'Private notes', icon: <Mail size={19} />, sub: newNotes ? `${newNotes} new` : 'From the card in your bill folders',
      body: () => <OwnerNotes restaurantId={r.id} supabase={supabase} demo={demo} onRead={() => setNewNotes(0)}
        onPrint={tools?.city && tools.slug ? () => setFrame({ src: `${restaurantPath(tools.city!, tools.slug!)}/menu/print?what=cards`, title: 'Bill-folder cards' }) : undefined} /> },
    { id: 'photos', group: 'Grow', title: 'Ask for photos', icon: <Camera size={19} />, sub: 'Of a dish you want shown',
      body: () => <OwnerPhotoAsk restaurantId={r.id} supabase={supabase} demo={demo} /> },
    // #371 (Round 143)
    { id: 'year', group: 'Grow', title: 'Year in review', icon: <BarChart3 size={19} />, sub: 'Your year on Crumbs, next to last year',
      body: () => <OwnerYearReview restaurantId={r.id} supabase={supabase} demo={demo} /> },
    // #360 (Round 137)
    { id: 'licious', group: 'Grow', title: 'Winterlicious and Summerlicious', icon: <CalendarDays size={19} />, sub: 'Show you’re taking part',
      body: () => <OwnerLicious restaurantId={r.id} supabase={supabase} demo={demo} /> },
    { id: 'wishes', group: 'Grow', title: 'Menu wishes', icon: <Sparkles size={19} />, sub: 'What members want you to add',
      body: () => <OwnerWishes restaurantId={r.id} supabase={supabase} demo={demo} /> },
    // #401 / #396 / #411 (Round 155): the booking, waitlist and ordering you already use
    { id: 'booking', group: 'Your page', title: 'Booking, waitlist & ordering', icon: <CalendarCheck size={19} />, sub: 'Links to the systems you already use', many: true,
      body: () => (
        <>
          <OwnerBooking restaurantId={r.id} supabase={supabase} demo={demo} />
          <OwnerLinks restaurantId={r.id} supabase={supabase} demo={demo} />
        </>
      ) },
    // #403 (Round 155)
    { id: 'gallery', group: 'Your page', title: 'Your photos', icon: <Images size={19} />, sub: 'Your cover photo and their order',
      body: () => <OwnerGallery restaurantId={r.id} supabase={supabase} demo={demo} /> },
    { id: 'change', group: 'Your page', title: 'Moving or closing', icon: <Signpost size={19} />, sub: 'A new address, name or closing',
      body: () => <OwnerBigChange restaurant={r} supabase={supabase} demo={demo} onSaved={reload} /> },
    { id: 'doing', group: 'Grow', title: 'How you’re doing', icon: <ChartColumn size={19} />, sub: `Saved by ${r.places_count} group${r.places_count === 1 ? '' : 's'}`, many: true,
      body: () => (
        <>
          <p className="os-note">
            {insights?.visits ? `${insights.visits} visit${insights.visits === 1 ? '' : 's'} logged` : 'No visits logged yet'}
            {insights?.per_head ? ` · about $${insights.per_head} a person` : ''}
            {insights?.takeout_share !== null && insights?.takeout_share !== undefined ? ` · ${insights.takeout_share}% takeout` : ''}
          </p>
          <OwnerInsights restaurantId={r.id} supabase={supabase} demo={demo} />
          <OwnerTaps tools={tools} />
        </>
      ) },
    { id: 'coming', group: 'Grow', title: 'Coming up', icon: <CalendarClock size={19} />, sub: 'Groups planning to come',
      body: () => <OwnerHeadsUps restaurantId={r.id} supabase={supabase} demo={demo} /> },
    { id: 'badge', group: 'Grow', title: 'Website badge', icon: <Star size={19} />, sub: '“Find us on Crumbs” for your site',
      body: () => <OwnerSiteBadge name={r.name} tools={tools} /> },
    { id: 'poster', group: 'Grow', title: 'Window poster', icon: <Printer size={19} />, sub: 'A QR poster and a window sticker', many: true,
      body: () => (
        <>
          <OwnerPoster restaurantId={r.id} name={r.name} />
          {/* #276 (Round 134) */}
          <OwnerSticker restaurantId={r.id} name={r.name} saves={r.places_count} />
        </>
      ) },
    // #275 (Round 134)
    { id: 'instagram', group: 'Grow', title: 'Instagram kit', icon: <Camera size={19} />, sub: 'Story pictures: specials, open, closed',
      body: () => <OwnerInstagram restaurantId={r.id} name={r.name} supabase={supabase} demo={demo} /> },
    { id: 'team', group: 'Grow', title: 'Team', icon: <Users size={19} />, sub: 'Who can edit this page',
      body: () => <OwnerTeam restaurantId={r.id} name={r.name} supabase={supabase} demo={demo} onLeft={onLeft} /> },
    // #302 / #351 (Round 132): owners shape what gets built; tagged Owner in Admin
    { id: 'ideas', group: 'Grow', title: 'Suggest something', icon: <MessageSquarePlus size={19} />, sub: 'What you’d like these tools to do',
      body: () => (
        <SuggestionBox supabase={supabase} demo={demo} kind="owner" page={`owner: ${r.name}`} title="Suggest something" placeholder="A tool you’d use, or something that’s in your way" />
      ) },
  ]
  if (suggestions.length)
    pages.unshift({ id: 'suggest', group: '', title: 'Members suggest', icon: <Sparkles size={19} />, sub: `${suggestions.length} to check`, body: () => suggestionsPage })
  // #404 (Round 158): only the pages this person may use
  const shown = pages.filter((p) => canDo(mine, PAGE_AREA[p.id]))
  const current = shown.find((p) => p.id === page) ?? null

  // #241 / #242 / #286 / #290 (Round 135): standing, setup checklist, fill in from the website
  const setup = (
    <>
      {/* #398 / #400 (Round 155): today's switches and the holiday check */}
      {may('hours') && <OwnerToday restaurantId={r.id} hours={r.opening_hours as Hours | null} utc={utc} supabase={supabase} demo={demo} onChanged={reload} goHours={() => go('hours')} />}
      {/* #389 (Round 156): this morning's "of the day" picks */}
      {may('menu') && <OwnerDailyCard menu={menu} sections={sections} supabase={supabase} demo={demo} onMenu={setMenu} />}
      {may('page') && <OwnerSetup restaurantId={r.id} website={r.website} supabase={supabase} demo={demo} onChanged={reload} />}
      {/* #399 (Round 158) */}
      {newNotes > 0 && (
        <button type="button" className="os-tip" onClick={() => go('notes')}>
          <Mail size={20} aria-hidden="true" />
          <span className="os-text">
            <span className="os-title font-semibold">{newNotes} new private note{newNotes === 1 ? '' : 's'}</span>
            <span className="os-sub">From the card in your bill folders</span>
          </span>
          <ChevronRight size={17} aria-hidden="true" />
        </button>
      )}
      {/* #378 (Round 145) */}
      {may('numbers') && <OwnerTrend restaurantId={r.id} supabase={supabase} demo={demo} go={go} />}
    </>
  )
  const hero = (
    <div className="os-hero">
      <h2>{r.name}</h2>
      <span className="os-meta">
        <BadgeCheck size={16} className="text-[#1E6B3C]" aria-hidden="true" />
        Verified owner{r.formatted_address ? ` · ${r.formatted_address.split(',')[0]}` : ''}
      </span>
    </div>
  )
  const stats = may('numbers') && (
    <div className="os-stats">
      <div><b>{r.places_count}</b><span>saved you</span></div>
      {insights?.visits ? <div><b>{insights.visits}</b><span>visits logged</span></div> : null}
      <div><b>{(tools?.taps?.menu?.last30 ?? 0) + (tools?.taps?.table_menu?.last30 ?? 0)}</b><span>menu views (30 days)</span></div>
    </div>
  )
  const tip = suggestions.length > 0 && may('page') && (
    <button type="button" className="os-tip" onClick={() => go('suggest')}>
      <Sparkles size={20} aria-hidden="true" />
      <span className="os-text">
        <span className="os-title font-semibold">{suggestions.length} suggestion{suggestions.length === 1 ? '' : 's'} from members</span>
        <span className="os-sub">A new price or detail to check</span>
      </span>
      <ChevronRight size={17} aria-hidden="true" />
    </button>
  )
  const groups = ['Your menu', 'Your page', 'Grow'].map((g) => (
    <OsGroup key={g} label={g}>
      {shown.filter((p) => p.group === g).map((p) => (
        <OsRow key={p.id} icon={p.icon} title={p.title} sub={p.sub} current={wide && p.id === page} onClick={() => go(p.id)} />
      ))}
    </OsGroup>
  ))
  const body = (p: OwnerPageDef) => (
    <div className={`os-body ${p.many ? 'os-many' : 'os-one'}`}>{p.body()}</div>
  )

  const frameEl = frame && <PageFrame src={frame.src} title={frame.title} onClose={() => setFrame(null)} />
  if (wide)
    return (
      <div className="os-shell">
        {frameEl}
        <div className="os-wide">
          <nav aria-label="Owner tools">
            {hero}
            {tip}
            {groups}
          </nav>
          <main className="flex min-w-0 flex-col gap-5">
            {current ? (
              <>
                <h2 className="m-0 font-serif text-3xl">{current.title}</h2>
                {body(current)}
              </>
            ) : (
              <>
                <h2 className="m-0 font-serif text-3xl">Overview</h2>
                {setup}
                {stats}
                {tip}
                <div className="os-body os-many">
                  {may('numbers') && <OwnerTaps tools={tools} />}
                  {may('numbers') && <OwnerHeadsUps restaurantId={r.id} supabase={supabase} demo={demo} />}
                </div>
              </>
            )}
          </main>
        </div>
      </div>
    )
  if (current)
    return (
      <div className="os-shell">
        {frameEl}
        <OsPageHead back={r.name} onBack={() => go(null)} title={current.title} />
        {body(current)}
      </div>
    )
  return (
    <div className="os-shell">
      {hero}
      {setup}
      {stats}
      {tip}
      {groups}
    </div>
  )
}

type OwnerPageDef = {
  id: string
  group: string
  title: string
  icon: React.ReactNode
  sub?: string
  /** the page holds several older cards (keep their own titles as section labels) */
  many?: boolean
  wide?: boolean
  body: () => React.ReactNode
}

/** O10 (Round 82): the restaurant's name in its own language and other names people search for. */
function OwnerNames({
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
  const [local, setLocal] = useState(restaurant.name_local ?? '')
  const [aka, setAka] = useState((restaurant.aka ?? []).join(', '))
  const [busy, setBusy] = useState(false)
  const others = aka
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean)
  const dirty =
    local.trim() !== (restaurant.name_local ?? '') ||
    others.join('|') !== (restaurant.aka ?? []).join('|')
  async function save() {
    if (demo) return toast.success('Names saved')
    setBusy(true)
    const { error } = await supabase.rpc('set_restaurant_names', {
      target: restaurant.id,
      local_name: local.trim() || null,
      other_names: others,
    })
    setBusy(false)
    if (error)
      return toast.error(
        /set_restaurant_names|schema cache|PGRST202/i.test(error.message ?? '')
          ? 'Other names aren’t switched on yet'
          : error.message,
      )
    haptic('success')
    toast.success('Names saved. People can find you by them now')
    onSaved()
  }
  return (
    <section className="surface flex flex-col gap-2">
      <h3 className="font-serif text-xl font-bold">Other names</h3>
      <p className="text-sm text-muted-foreground">
        Your name in its own language shows under the name on your page. Both, and any other names
        people know you by, work in Crumbs search.
      </p>
      <label className="text-sm font-semibold" htmlFor="owner-name-local">
        Name in its own language
      </label>
      <input
        id="owner-name-local"
        className="field"
        maxLength={160}
        placeholder="e.g. 蘭州拉麵"
        value={local}
        onChange={(event) => setLocal(event.target.value)}
      />
      <label className="text-sm font-semibold" htmlFor="owner-aka">
        Also known as (commas between names, up to 8)
      </label>
      <input
        id="owner-aka"
        className="field"
        maxLength={700}
        placeholder="e.g. Lanzhou Noodle, The noodle place"
        value={aka}
        onChange={(event) => setAka(event.target.value)}
      />
      <button className="primary" disabled={!dirty || busy || others.length > 8} onClick={save}>
        {busy ? 'Saving…' : others.length > 8 ? 'Up to 8 other names' : 'Save names'}
      </button>
    </section>
  )
}
