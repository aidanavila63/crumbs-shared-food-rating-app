'use client'
// The restaurant's page: what Crumbs (everyone together) knows about it, shown the same way to a
// stranger on /r/<city>/<name> and to a member inside the app. Instagram-clean on top (name,
// score, two buttons, five tiles), Google-style depth underneath (tabs). Totals only — nothing
// here says who rated, which group, or what anyone wrote privately.
import { foodEmoji } from '@/lib/food-emoji'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  BadgeCheck,
  BookOpen,
  CalendarCheck,
  Camera,
  Check,
  ChevronDown,
  Clock,
  Globe,
  MapPin,
  MoreHorizontal,
  Phone,
  Sparkles,
  Star,
  Users,
} from 'lucide-react'
import { PfHead, PfStrip, Photo } from './photo-first'
import { Sheet } from './sheet'
import { openStatus, specialHoursNote } from '@/lib/place-info'
import { maybeClosedText } from '@/lib/maybe-closed'
import { ThumbImg } from './thumb-img'
import {
  busyLine,
  directionsUrl,
  factChips,
  histRows,
  hoursLines,
  isClosedForGood,
  menuGroups,
  dishExtras,
  metaLine,
  phoneHref,
  priceText,
  restaurantPath,
  safeUrl,
  scoreLine,
  siteLabel,
  spendLine,
  waitLine,
  websiteSources,
  type PublicRestaurant,
} from '@/lib/public-page'
import { siteOrigin } from '@/lib/site'
import { countTap } from '@/lib/taps'
import { noticeHeadline, readNotice, type TapKind } from '@/lib/owner-tools'

const COURSE: Record<string, string> = {
  starter: 'Starters',
  main: 'Mains',
  side: 'Sides',
  dessert: 'Desserts',
  drink: 'Drinks',
  other: 'More',
}

export function RestaurantPage({
  onShareChoices,
  live,
  data,
  ourGroup,
  ourSub,
  ourTiles,
  heroPath,
  gallery,
  dishPhoto,
  inspection,
  heroAdd,
  onSave,
  onLog,
  onReport,
  claim,
  saved,
}: {
  data: PublicRestaurant
  /** the group's own page (rating, visits, dishes, notes), shown on the "Our group" tab */
  ourGroup?: React.ReactNode
  /** Round 106 (in the app): the line under "Your group" */
  ourSub?: string
  /** Round 107 (in the app): your group's ratings as tiles; `open` opens the whole "Your group" */
  ourTiles?: (open: () => void) => React.ReactNode
  /** Round 107 (in the app): the place's own photo for the big picture at the top */
  heroPath?: string | null
  /** #403 (Round 155): the owner's photos (in the app they come from the page's "right now" call) */
  gallery?: string[]
  /** Round 107 (in the app): a dish's photo from your group, by name */
  dishPhoto?: (name: string) => string | null | undefined
  /** U20 (Round 110, in the app): the latest health inspection line; Round 111: in Hours & info,
   *  and near the top only when it wasn't a pass */
  inspection?: (where: 'top' | 'info') => React.ReactNode
  /** Round 111 (in the app): "Add a photo" on the big photo when the place has none */
  heroAdd?: React.ReactNode
  /** "Save to try" and "Log a visit". On the public page these bring you into Crumbs. */
  onSave?: () => void
  onLog?: () => void
  /** "Report a problem" from the More sheet (signed-in people only) */
  onReport?: (text: string) => Promise<void> | void
  /** #330/#332 (Round 129): in a group, Share opens the choices (link, with a note, as a picture) */
  onShareChoices?: () => void
  /** #248 (Round 133): the restaurant's live wait, under the name */
  live?: React.ReactNode
  /** public page only: the owner's claim box (shown only while claims are open) */
  claim?: React.ReactNode
  /** already on this group's list */
  saved?: boolean
}) {
  // Round 106: the page's parts are sections that open when tapped (like the owner tools).
  // Round 113: the public page too, instead of its tabs.
  const [opened, setOpened] = useState<Set<string>>(
    () => new Set(['Overview']),
  )
  const toggle = (id: string, on?: boolean) =>
    setOpened((now) => {
      const next = new Set(now)
      if (on ?? !next.has(id)) next.add(id)
      else next.delete(id)
      return next
    })
  function openSection(id: string) {
    toggle(id, true)
    requestAnimationFrame(() =>
      document.getElementById(`rp-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    )
  }
  const openOurs = () => openSection('Our group')
  const [more, setMore] = useState(false)
  // #403 (Round 155): the owner's cover photo first, then a storefront photo from members
  const owned = gallery ?? data.gallery ?? []
  const hero = owned[0] ?? data.tips.find((t) => t.kind === 'storefront' && t.photo_path)?.photo_path
  const status = useMemo(() => openStatus(data.hours), [data.hours])
  const tel = phoneHref(data.phone)
  const site = safeUrl(data.website)
  const reserve = safeUrl(data.reservation_url)
  const link = () =>
    data.city && data.slug && typeof location !== 'undefined'
      ? `${siteOrigin()}${restaurantPath(data.city, data.slug)}`
      : ''
  async function share() {
    const url = link()
    try {
      if (navigator.share) await navigator.share({ title: data.name, url })
      else {
        await navigator.clipboard.writeText(url)
        toast.success('Link copied')
      }
    } catch {}
  }
  // O3 (Round 89): owner-verified pages count taps (totals only, for the owner)
  const tap = (kind: TapKind) => countTap(data.id, kind, data.claimed)
  const notice = readNotice(data.owner_notice)
  const tile = (
    icon: React.ReactNode,
    label: string,
    props: { href?: string; onClick?: () => void; tap?: TapKind },
  ) => {
    const inner = (
      <>
        <span
          className="pf-act"
        >
          {icon}
        </span>
        <span className="mt-1 text-[11.5px] font-semibold">{label}</span>
      </>
    )
    const cls = 'flex flex-col items-center text-center'
    return props.href ? (
      <a
        key={label}
        className={cls}
        href={props.href}
        target={props.href.startsWith('tel:') ? undefined : '_blank'}
        rel="noopener noreferrer"
        onClick={props.tap ? () => tap(props.tap!) : undefined}
      >
        {inner}
      </a>
    ) : (
      <button key={label} type="button" className={cls} onClick={props.onClick}>
        {inner}
      </button>
    )
  }
  const closed = isClosedForGood(data)
  const score = scoreLine(data)

  return (
    <div className={`flex min-w-0 max-w-full flex-col gap-4 overflow-x-clip rp-app ${ourGroup ? '' : 'rp-public'}`}>
      {/* Round 107: a tall photo with the name over it. Round 113: the public page too (Aidan:
          "bring it in line"). */}
      <>
          <div className="pf-hero">
            <Photo
              path={heroPath ?? hero}
              seed={data.name}
              emoji={foodEmoji(metaLine(data), data.name)}
              alt=""
              className="pf-hero-photo"
              always
            />
            {!(heroPath ?? hero) && heroAdd}
            <div className="pf-hero-text">
              {metaLine(data) && <span className="pf-hero-eyebrow">{metaLine(data)}</span>}
              <h1 className="pf-hero-title">
                {data.name}
                {data.claimed && <BadgeCheck className="size-6" aria-label="Verified by the owner" />}
              </h1>
              <span className="pf-hero-line">
                {score ? (
                  <>
                    <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                    <b>{Number(data.rating!.avg).toFixed(1)}</b> from {data.rating!.groups} group
                    {data.rating!.groups === 1 ? '' : 's'}
                    {!ourGroup &&
                      data.rating!.would_return !== null &&
                      ` · ${data.rating!.would_return}% would go back`}
                  </>
                ) : (
                  'Not enough groups have rated it yet'
                )}
                {!closed && status && (
                  <>
                    {' · '}
                    <span className={status.open ? 'pf-hero-open' : ''}>{status.text}</span>
                  </>
                )}
                {closed && <span className="pf-hero-closed"> · Permanently closed</span>}
              </span>
            </div>
          </div>
          {!closed && live}
          {(data.name_local && data.name_local !== data.name) ||
          !!data.aka?.length ||
          notice ||
          (!closed && data.maybe_closed) ||
          (!closed && specialHoursNote(data.hours)) ? (
            <header className="flex flex-col gap-2">
              {data.name_local && data.name_local !== data.name && (
                <p className="font-serif text-xl">{data.name_local}</p>
              )}
              {!!data.aka?.length && (
                <p className="text-sm text-muted-foreground">Also known as {data.aka.join(' · ')}</p>
              )}
              {notice && (
                <div className="rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-sm">
                  <p>
                    <strong>📣 {noticeHeadline(notice, data.name, data.address)}</strong>
                  </p>
                  {notice.text && <p className="mt-0.5">“{notice.text}”</p>}
                  <p className="mt-0.5 text-xs text-muted-foreground">From the owner</p>
                </div>
              )}
              {!closed && data.maybe_closed && (
                <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
                  <strong>⚠ Might be closed.</strong> {maybeClosedText(data.maybe_closed)}
                </p>
              )}
              {!closed && specialHoursNote(data.hours) && (
                <p className="inline-block self-start rounded-full bg-[#fdf3dc] px-3 py-1 text-xs font-semibold text-[#8a5a12] dark:bg-[#3a2a0c] dark:text-[#f0c36a]">
                  🗓 {specialHoursNote(data.hours)} · set by the owner
                </p>
              )}
            </header>
          ) : null}
      </>

      {ourGroup ? (
        // Round 107: in the app, Log a visit is the main button
        <div className="flex gap-2">
          <button type="button" className="primary flex-1" onClick={openOurs}>
            Log a visit
          </button>
          <button type="button" className="secondary flex-1" onClick={onSave} disabled={saved}>
            {saved ? (
              <>
                <Check size={17} aria-hidden="true" /> On your list
              </>
            ) : (
              'Save to try'
            )}
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="button" className="primary flex-1" onClick={onSave} disabled={saved}>
            {saved ? 'On your list' : 'Save to try'}
          </button>
          <button type="button" className="secondary flex-1" onClick={onLog}>
            Log a visit
          </button>
        </div>
      )}

      <nav
        className={`grid ${reserve ? 'grid-cols-6' : 'grid-cols-5'} gap-1.5 pf-acts`}
        aria-label="Quick actions"
      >
        {tile(<Phone className="size-5" />, 'Call', tel ? { href: tel, tap: 'call' } : { onClick: () => toast('No phone number yet') })}
        {reserve && tile(<CalendarCheck className="size-5" />, 'Reserve', { href: reserve, tap: 'book' })}
        {tile(<Globe className="size-5" />, 'Website', site ? { href: site, tap: 'website' } : { onClick: () => toast('No website yet') })}
        {tile(<MapPin className="size-5" />, 'Directions', { href: directionsUrl(data), tap: 'directions' })}
        {tile(<BookOpen className="size-5" />, 'Menu', {
          onClick: () => {
            tap('menu')
            openSection('Menu')
          },
        })}
        {tile(<MoreHorizontal className="size-5" />, 'More', { onClick: () => setMore(true) })}
      </nav>

      {ourGroup && inspection?.('top')}
      {ourGroup && ourTiles?.(openOurs)}
      {/* #403 (Round 155): the restaurant's own photos, in the owner's order */}
      {owned.length > 1 && (
        <section className="flex flex-col gap-3">
          <PfHead title="From the restaurant" />
          <PfStrip>
            {owned.map((path, i) => (
              <ThumbImg key={path} path={path} alt={`${data.name} photo ${i + 1}`} className="h-36 w-48 shrink-0 rounded-2xl object-cover" />
            ))}
          </PfStrip>
        </section>
      )}
      {data.top_dishes.length > 0 && (
        <section className="flex flex-col gap-3">
          <PfHead title="Most-loved dishes" />
          <PfStrip>
            {data.top_dishes.slice(0, 10).map((dish) => (
              <button
                key={dish.name}
                type="button"
                className="pf-dish"
                onClick={() => openSection('Menu')}
                aria-label={`${dish.name}, loved by ${dish.groups} group${dish.groups === 1 ? '' : 's'}`}
              >
                <Photo path={dishPhoto?.(dish.name)} seed={dish.name} alt="" className="pf-dish-photo" />
                <span className="pf-dish-name">{dish.name}</span>
                <span className="pf-dish-sub">
                  {dish.groups} group{dish.groups === 1 ? '' : 's'}
                </span>
              </button>
            ))}
          </PfStrip>
        </section>
      )}
      <div className="rp-sections">
          {[
            ...(ourGroup ? [{ id: 'Our group', title: 'Your group', sub: ourSub, icon: <Users size={20} /> }] : []),
            { id: 'Overview', title: 'At a glance', sub: 'Known for, top dishes, how groups rated it', icon: <Sparkles size={20} /> },
            { id: 'Menu', title: 'Menu', sub: 'Dishes and prices', icon: <BookOpen size={20} /> },
            { id: 'Photos', title: 'Photos', sub: 'From groups and the owner', icon: <Camera size={20} /> },
            { id: 'Info', title: 'Hours & info', sub: inspection ? 'Hours, address, phone, health inspection' : 'Hours, address, phone', icon: <Clock size={20} /> },
          ].map((section) => {
            const open = opened.has(section.id)
            return (
              <section key={section.id} id={`rp-${section.id}`} className={open ? 'rp-section rp-open' : 'rp-section'}>
                <button
                  type="button"
                  className="rp-section-head"
                  aria-expanded={open}
                  onClick={() => {
                    if (!open && section.id === 'Menu') tap('menu')
                    toggle(section.id)
                  }}
                >
                  <span className="rp-section-icon" aria-hidden="true">
                    {section.icon}
                  </span>
                  <span className="rp-section-text">
                    <span className="rp-section-title">{section.title}</span>
                    {section.sub && !open && <span className="rp-section-sub">{section.sub}</span>}
                  </span>
                  <ChevronDown size={18} className="rp-section-chev" aria-hidden="true" />
                </button>
                {open && (
                  <div className="rp-section-body">
                    {section.id === 'Our group' && ourGroup}
                    {section.id === 'Overview' && <Overview data={data} />}
                    {section.id === 'Menu' && <MenuTab data={data} />}
                    {section.id === 'Photos' && <PhotosTab data={data} />}
                    {section.id === 'Info' && (
                      <div className="flex flex-col gap-4">
                        {inspection?.('info')}
                        <InfoTab data={data} onReport={onReport} claim={claim} />
                      </div>
                    )}
                  </div>
                )}
              </section>
            )
          })}
      </div>

      {more && (
        <MoreSheet
          data={data}
          site={site}
          onShare={onShareChoices ?? share}
          onClose={() => setMore(false)}
          onReport={onReport}
        />
      )}
    </div>
  )
}

function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="surface min-w-0 [overflow-wrap:anywhere]">
      {title && <h2 className="mb-3 font-serif text-lg font-bold">{title}</h2>}
      {children}
    </section>
  )
}

function Overview({ data }: { data: PublicRestaurant }) {
  const chips = factChips(data.good_to_know)
  const busy = busyLine(data)
  const wait = waitLine(data)
  const spend = spendLine(data.spend)
  const photos = data.tips.filter((t) => t.photo_path)
  const nothing =
    !data.rating && !data.top_dishes.length && !chips.length && !busy && !spend && !data.posts.length && !data.owner_tags?.length
  return (
    <div className="flex flex-col gap-4">
      {data.posts.some((p: any) => p.kind !== 'event' && p.kind !== 'photo_request') && (
        <Card title="From the restaurant">
          <ul className="flex flex-col gap-2">
            {data.posts.filter((p: any) => p.kind !== 'event' && p.kind !== 'photo_request').map((p, i) => (
              <li key={i}>
                <strong>{p.title}</strong>
                {p.body && <p className="text-sm text-muted-foreground">{p.body}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {!!data.owner_tags?.length && (
        <Card title="Owner says">
          <div className="flex flex-wrap gap-2">
            {data.owner_tags.map((t) => (
              <span key={t} className="tag">
                {t}
              </span>
            ))}
          </div>
        </Card>
      )}
      {data.known_for.length > 0 && (
        <Card title="Known for">
          <div className="flex flex-wrap gap-2">
            {data.known_for.map((k) => (
              <span key={k.reason} className="tag">
                {k.reason}
              </span>
            ))}
          </div>
        </Card>
      )}
      {data.dish_of_week && data.dish_of_week.restaurant_id === data.id && (
        <Card title="🏆 Dish of the week">
          <p>
            <span className="font-semibold">{data.dish_of_week.name}</span>{' '}
            <span className="text-sm text-muted-foreground">
              {(data.dish_of_week.points / 20).toFixed(1)} · {data.dish_of_week.groups} groups
            </span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Crumbs&apos; top-rated dish this week, out of every public page.</p>
        </Card>
      )}
      {data.dish_of_week && data.dish_of_week.restaurant_id !== data.id && (
        <Link
          href={restaurantPath(data.dish_of_week.city, data.dish_of_week.slug)}
          className="block rounded-2xl border px-4 py-3 text-sm hover:bg-muted"
        >
          🏆 <span className="text-muted-foreground">Dish of the week:</span>{' '}
          <span className="font-semibold">{data.dish_of_week.name}</span> at {data.dish_of_week.restaurant} →
        </Link>
      )}
      {data.top_dishes.length > 0 && (
        <Card title="Most-loved dishes">
          <ol className="flex flex-col gap-2">
            {data.top_dishes.map((d) => (
              <li key={d.name} className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{d.name}</span>
                <span className="text-sm text-muted-foreground">
                  {(d.points / 20).toFixed(1)} · {d.groups} groups
                </span>
              </li>
            ))}
          </ol>
        </Card>
      )}
      {data.rating && (
        <Card title="How groups rated it">
          <div className="flex flex-col gap-1.5">
            {histRows(data.rating.hist).map((row) => (
              <div key={row.stars} className="flex items-center gap-2 text-sm">
                <span className="w-6 text-muted-foreground">{row.stars}★</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${row.pct}%` }} />
                </span>
                <span className="w-8 text-right text-muted-foreground">{row.count}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
      {(busy || spend || wait) && (
        <Card title="What to expect">
          <ul className="flex flex-col gap-1.5 text-sm">
            {busy && <li>🕒 {busy}</li>}
            {wait && <li>⏳ {wait}</li>}
            {spend && <li>💵 {spend}</li>}
            {data.visits ? <li>📍 {data.visits} visits logged</li> : null}
          </ul>
        </Card>
      )}
      {chips.length > 0 && (
        <Card title="Good to know">
          <div className="flex flex-wrap gap-2">
            {chips.map((c) => (
              <span key={c.label} className={`tag ${c.warn ? 'text-destructive' : ''}`}>
                {c.emoji} {c.label}
                {c.owner && <BadgeCheck className="ml-1 inline size-3.5 text-primary" aria-label="Confirmed by the owner" />}
              </span>
            ))}
          </div>
        </Card>
      )}
      {photos.length > 0 && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {photos.slice(0, 6).map((p, i) => (
            <ThumbImg key={i} path={p.photo_path} alt={p.body ?? 'Photo'} className="h-28 w-36 shrink-0 rounded-2xl object-cover" />
          ))}
        </div>
      )}
      {nothing && (
        <div className="empty">
          <p className="font-semibold">Just getting started</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Scores, dishes and tips appear here once a few groups have been.
          </p>
        </div>
      )}
    </div>
  )
}

export function MenuTab({ data }: { data: PublicRestaurant }) {
  const groups = menuGroups(data.menu)
  if (!groups.length)
    return (
      <div className="empty">
        <p className="font-semibold">No menu yet</p>
        <p className="mt-1 text-sm text-muted-foreground">Menus come from people who&apos;ve been (and the owner, once they claim the page).</p>
      </div>
    )
  const many = groups.length > 1
  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => (
        <div key={g.menu ?? 'main'} className="flex flex-col gap-4">
          {many && <h2 className="font-serif text-2xl font-bold">{g.menu ?? 'Menu'}</h2>}
          {g.sections.map((s) => (
            <Card key={s.course} title={COURSE[s.course]}>
              <ul className="flex flex-col gap-3">
                {s.items.map((m) => (
                  <li key={m.name}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold">{m.name}</span>
                      {m.price !== null && <span className="text-sm text-muted-foreground">${Number(m.price).toFixed(2)}</span>}
                    </div>
                    {m.description && <p className="text-sm text-muted-foreground">{m.description}</p>}
                    {dishExtras(m) && <p className="text-xs font-semibold text-primary">{dishExtras(m)}</p>}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      ))}
    </div>
  )
}

function PhotosTab({ data }: { data: PublicRestaurant }) {
  const photos = data.tips.filter((t) => t.photo_path)
  if (!photos.length)
    return (
      <div className="empty">
        <p className="font-semibold">No photos yet</p>
        <p className="mt-1 text-sm text-muted-foreground">Shop-front and entrance photos from visitors show up here.</p>
      </div>
    )
  return (
    <div className="grid grid-cols-2 gap-2">
      {photos.map((p, i) => (
        <figure key={i} className="overflow-hidden rounded-2xl">
          <ThumbImg path={p.photo_path} alt={p.body ?? 'Photo'} className="aspect-square w-full object-cover" />
          {p.body && <figcaption className="px-1 py-1 text-xs text-muted-foreground">{p.body}</figcaption>}
        </figure>
      ))}
    </div>
  )
}

function InfoTab({
  data,
  onReport,
  claim,
}: {
  data: PublicRestaurant
  onReport?: (text: string) => Promise<void> | void
  claim?: React.ReactNode
}) {
  const lines = hoursLines(data.hours)
  const tel = phoneHref(data.phone)
  const site = safeUrl(data.website)
  const notes = data.tips.filter((t) => t.body)
  return (
    <div className="flex flex-col gap-4">
      <Card title="Find it">
        <p className="text-sm">{data.address ?? 'Address not confirmed yet'}</p>
        <a className="secondary mt-3 w-full" href={directionsUrl(data)} target="_blank" rel="noopener noreferrer">
          <MapPin className="size-4" /> Directions
        </a>
      </Card>
      {notes.length > 0 && (
        <Card title="Getting in">
          <ul className="flex flex-col gap-2 text-sm">
            {notes.map((t, i) => (
              <li key={i}>
                <span className="text-muted-foreground">{t.kind === 'parking' ? '🅿️' : '🚪'}</span> {t.body}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title="Hours">
        {specialHoursNote(data.hours) && (
          <p className="mb-1 text-xs font-semibold text-[#b7791f]">🗓 {specialHoursNote(data.hours)} (set by the owner)</p>
        )}
        {lines.length ? (
          <ul className="text-sm">
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Hours haven&apos;t been added yet.</p>
        )}
      </Card>
      <Card title="Contact">
        <ul className="flex flex-col gap-1.5 text-sm">
          {tel ? <li><a className="text-primary underline" href={tel}>{data.phone}</a></li> : <li className="text-muted-foreground">No phone yet</li>}
          {site ? <li><a className="text-primary underline" href={site} target="_blank" rel="noopener noreferrer">{siteLabel(site)}</a></li> : <li className="text-muted-foreground">No website yet</li>}
        </ul>
      </Card>
      <WebsiteSources data={data} />
      {!data.claimed && claim && (
        <Card>
          <p className="text-sm">
            <strong>Do you own {data.name}?</strong> Claim this page to add your hours, menu and news. It&apos;s free.
          </p>
          {claim}
        </Card>
      )}
      {onReport && <ReportBox onReport={onReport} />}
    </div>
  )
}

/** "Hours and phone · from lanternpho.com · checked Nov 4": what was read off their own site. */
function WebsiteSources({ data }: { data: PublicRestaurant }) {
  const pages = websiteSources(data)
  if (!pages.length) return null
  return (
    <p className="px-1 text-xs text-muted-foreground">
      {pages.map((p, i) => (
        <span key={p.url}>
          {i > 0 && ' · '}
          {p.facts.join(', ')} read from{' '}
          <a className="underline" href={p.url} target="_blank" rel="noopener noreferrer">
            {p.host}
          </a>
          {p.checked ? ` · checked ${new Date(p.checked).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}` : ''}
        </span>
      ))}
    </p>
  )
}

function ReportBox({ onReport }: { onReport: (text: string) => Promise<void> | void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  if (!open)
    return (
      <button type="button" className="text-center text-sm text-muted-foreground underline" onClick={() => setOpen(true)}>
        Report a problem with this page
      </button>
    )
  return (
    <Card title="Report a problem">
      <textarea className="field min-h-24" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="What's wrong? (closed down, wrong number, not a restaurant…)" />
      <button
        type="button"
        className="primary mt-3 w-full"
        disabled={busy || text.trim().length < 3}
        onClick={async () => {
          setBusy(true)
          try {
            await onReport(text.trim())
            toast.success('Sent. We’ll take a look')
            setOpen(false)
            setText('')
          } catch (error: any) {
            toast.error(error?.message || 'Could not send that')
          } finally {
            setBusy(false)
          }
        }}
      >
        Send report
      </button>
    </Card>
  )
}

function MoreSheet({
  data,
  site,
  onShare,
  onClose,
  onReport,
}: {
  data: PublicRestaurant
  site: string | null
  onShare: () => void
  onClose: () => void
  onReport?: (text: string) => Promise<void> | void
}) {
  const row = 'flex w-full items-center gap-3 border-t border-border py-3 text-left text-[15px] font-semibold first:border-t-0'
  return (
    <Sheet label="More" onClose={onClose}>
      <h2 className="font-serif text-2xl font-bold">{data.name}</h2>
      <div className="mt-3 flex flex-col">
        {site && (
          <a className={row} href={site} target="_blank" rel="noopener noreferrer">
            🌐 Website <span className="ml-auto text-sm font-normal text-muted-foreground">{siteLabel(site)}</span>
          </a>
        )}
        <button
          type="button"
          className={row}
          onClick={() => {
            onClose()
            onShare()
          }}
        >
          🔗 Share or copy link
        </button>
        <a className={row} href={directionsUrl(data)} target="_blank" rel="noopener noreferrer">📍 Directions</a>
        {onReport ? (
          <p className={`${row} text-muted-foreground`}>🚩 Report a problem in Hours &amp; info</p>
        ) : (
          <p className={`${row} font-normal text-muted-foreground`}>🚩 Sign in to report a problem</p>
        )}
        <p className="pt-2 text-xs text-muted-foreground">
          {priceText(data.price_level) ? `${priceText(data.price_level)} · ` : ''}Totals come from groups on Crumbs, never names.
        </p>
      </div>
    </Sheet>
  )
}
