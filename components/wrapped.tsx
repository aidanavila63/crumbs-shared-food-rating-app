'use client'
// #61 Crumbs Wrapped: your group's year in food as tap-through stories, ending with a summary
// card to share or save. Built on the phone from your own data, so nothing is sent anywhere.
// Round 138 (Aidan: "more design" in the spirit of year-end music recaps): bold colour blocks
// with moving shapes, slides that play by themselves (hold to pause, tap to skip), ranked top 5s,
// podiums for the most loved cuisines and foods, who logged the most, and a food personality
// reveal before the summary card.
import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Download, Pause, Play, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import type { Group, HomeMeal, Place, Profile } from '@/hooks/use-crumbs-data'
import { buildWrapped, defaultWrappedYear, foodPersona, wrappedYears, type Wrapped } from '@/lib/wrapped'
import { haptic, motionAllowed, useCountUp } from '@/lib/motion'
import { track } from '@/lib/analytics'
import { Photo, placePhoto, placeEmoji } from './photo-first'
import { foodEmoji } from '@/lib/food-emoji'

type Theme = 'plum' | 'tomato' | 'saffron' | 'pistachio' | 'teal' | 'blush' | 'night' | 'cream'
type Shape = 'blob' | 'rings' | 'stripes' | 'burst' | 'dots' | 'arch' | 'marquee'
type PhotoRef = { path: string | null; seed: string; emoji: string }

type Slide = {
  key: string
  theme: Theme
  shape: Shape
  kicker: string
  emoji?: string
  big?: number
  bigText?: string
  unit?: string
  line?: string
  sub?: string
  dots?: { x: number; y: number; n: number }[]
  photo?: PhotoRef
  list?: { label: string; value: string; photo?: PhotoRef }[]
  podium?: { label: string; emoji: string; value: string; note?: string }[]
  persona?: { emoji: string; title: string; line: string }
  /** how long it plays, in ms */
  hold?: number
}

const PALETTE: Record<Theme, [string, string, string]> = {
  // background, ink, accent
  plum: ['#7b2d5b', '#fff6ee', '#f2b134'],
  tomato: ['#e4572e', '#fff6ee', '#2a0f1f'],
  saffron: ['#f2b134', '#2a0f1f', '#7b2d5b'],
  pistachio: ['#b9d77a', '#16301f', '#e4572e'],
  teal: ['#0f4c4a', '#f3f1ec', '#f4b6c2'],
  blush: ['#f4b6c2', '#3a0f26', '#0f4c4a'],
  night: ['#1d1622', '#fff6ee', '#e4572e'],
  cream: ['#f3f1ec', '#1c2a23', '#7b2d5b'],
}
const ORDER: Theme[] = ['tomato', 'saffron', 'teal', 'blush', 'pistachio', 'plum', 'night']
const SHAPES: Shape[] = ['blob', 'rings', 'stripes', 'burst', 'dots', 'arch']

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function wrappedSlides(w: Wrapped, groupName: string): Slide[] {
  const s: Omit<Slide, 'theme' | 'shape'>[] = []
  if (w.visits)
    s.push({
      key: 'visits',
      emoji: '📍',
      kicker: 'This year you ate out',
      big: w.visits,
      unit: w.visits === 1 ? 'time' : 'times',
      line: `at ${plural(w.places, 'place')}`,
      sub: w.newPlaces ? `${w.newPlaces} of them brand new to you` : undefined,
    })
  if (w.busiestMonth && w.busiestMonth.visits > 1)
    s.push({ key: 'month', emoji: '📅', kicker: 'Your busiest month', bigText: w.busiestMonth.month, line: `${w.busiestMonth.visits} meals out` })
  if (w.topCuisines.length >= 3)
    s.push({
      key: 'cuisines-list',
      kicker: 'Your top cuisines',
      list: w.topCuisines.map((c) => ({ label: c.name, value: plural(c.visits, 'visit') })),
      sub: w.cuisines > w.topCuisines.length ? `out of ${w.cuisines} you tried` : undefined,
      hold: 8000,
    })
  else if (w.cuisines)
    s.push({
      key: 'cuisines',
      emoji: '🌍',
      kicker: 'You tried',
      big: w.cuisines,
      unit: w.cuisines === 1 ? 'cuisine' : 'cuisines',
      line: w.topCuisine ? `Mostly ${w.topCuisine.name}` : undefined,
    })
  if (w.topCuisines.length >= 2)
    s.push({
      key: 'cuisines-podium',
      kicker: 'Most loved cuisines',
      podium: w.topCuisines.slice(0, 3).map((c) => ({
        label: c.name,
        emoji: foodEmoji(c.name),
        value: plural(c.visits, 'visit'),
        note: c.score ? `★ ${c.score.toFixed(1)}` : undefined,
      })),
      hold: 9000,
    })
  if (w.topFoods.length >= 2)
    s.push({
      key: 'foods-podium',
      kicker: 'Most loved foods',
      podium: w.topFoods.map((f) => ({ label: f.label, emoji: f.emoji, value: plural(f.dishes, 'dish', 'dishes'), note: `Best: ${f.best.name}` })),
      hold: 9000,
    })
  if (w.topPlaces.length >= 3)
    s.push({
      key: 'places-list',
      kicker: 'Your top places',
      list: w.topPlaces.map((p) => ({
        label: p.place.name,
        value: plural(p.visits, 'visit'),
        photo: { path: placePhoto(p.place), seed: p.place.name, emoji: placeEmoji(p.place) },
      })),
      hold: 8000,
    })
  else if (w.regular)
    s.push({
      key: 'regular',
      kicker: 'Your regular',
      bigText: w.regular.place.name,
      line: `${w.regular.visits} visits this year`,
      photo: { path: placePhoto(w.regular.place), seed: w.regular.place.name, emoji: placeEmoji(w.regular.place) },
    })
  if (w.favourite)
    s.push({
      key: 'fave',
      kicker: 'Favourite of the year',
      bigText: w.favourite.place.name,
      line: `★ ${w.favourite.score.toFixed(1)} from your group`,
      photo: { path: placePhoto(w.favourite.place), seed: w.favourite.place.name, emoji: placeEmoji(w.favourite.place) },
    })
  if (w.bestDish)
    s.push({
      key: 'dish',
      kicker: 'Dish of the year',
      bigText: w.bestDish.name,
      line: `at ${w.bestDish.place} · ${w.bestDish.points}/100`,
      photo: { path: w.bestDish.photo, seed: w.bestDish.name, emoji: foodEmoji(w.bestDish.name) },
      sub: w.dishesRated > 1 ? `out of ${w.dishesRated} dishes you rated` : undefined,
    })
  if (w.streak >= 2)
    s.push({ key: 'streak', emoji: '🔥', kicker: 'Longest streak', big: w.streak, unit: 'weeks', line: 'in a row with a meal out' })
  if (w.spend)
    s.push({
      key: 'spend',
      emoji: '💸',
      kicker: 'Spent on eating out',
      big: w.spend,
      unit: '$',
      line: w.perHead ? `about $${w.perHead} a person` : undefined,
      sub: w.priciestMonth ? `Splurge month: ${w.priciestMonth.month}` : undefined,
    })
  if (w.homeCooked)
    s.push({
      key: 'home',
      emoji: '🍳',
      kicker: 'Cooked at home',
      big: w.homeCooked,
      unit: w.homeCooked === 1 ? 'meal' : 'meals',
      line: w.topMeal ? `${w.topMeal.name} ${w.topMeal.times} times` : undefined,
    })
  if (w.dates || w.takeout)
    s.push({
      key: 'nights',
      emoji: w.dates ? '💞' : '🥡',
      kicker: w.dates ? 'Date nights' : 'Takeout nights',
      big: w.dates || w.takeout,
      line: w.dates && w.takeout ? `and ${plural(w.takeout, 'takeout night')}` : undefined,
    })
  if (w.dots.length >= 3)
    s.push({ key: 'map', kicker: 'Your year on the map', dots: w.dots, line: `${w.places} places, every dot a meal out` })
  if (w.evolution && (w.evolution.newCuisines.length || w.evolution.ratingChange || w.evolution.lastTop !== w.evolution.thisTop))
    s.push({
      key: 'evolution',
      emoji: '🌱',
      kicker: `Since ${w.year - 1}`,
      bigText: w.evolution.newCuisines.length
        ? `New: ${w.evolution.newCuisines.join(', ')}`
        : w.evolution.thisTop && w.evolution.lastTop !== w.evolution.thisTop
          ? `${w.evolution.lastTop ?? 'Nothing'} → ${w.evolution.thisTop}`
          : 'Same tastes, new spots',
      line:
        w.evolution.lastTop && w.evolution.thisTop && w.evolution.lastTop !== w.evolution.thisTop
          ? `Your go-to went from ${w.evolution.lastTop} to ${w.evolution.thisTop}`
          : w.evolution.newCuisines.length
            ? 'Cuisines you tried for the first time'
            : undefined,
      sub:
        w.evolution.ratingChange && Math.abs(w.evolution.ratingChange) >= 0.2
          ? `You rated ${w.evolution.ratingChange > 0 ? 'higher' : 'tougher'} this year (${w.evolution.ratingChange > 0 ? '+' : ''}${w.evolution.ratingChange}★)`
          : undefined,
    })
  if (w.crew.length)
    s.push({ key: 'crew', kicker: 'Who logged the most', list: w.crew.map((c) => ({ label: c.name, value: plural(c.visits, 'visit') })), hold: 7000 })
  if (w.you)
    s.push({
      key: 'you',
      emoji: '⭐',
      kicker: 'You rated',
      big: w.you.rated,
      unit: w.you.rated === 1 ? 'place' : 'places',
      line: `your average ★ ${w.you.average.toFixed(1)}`,
      sub: w.match && !w.twin ? `Taste match with ${w.match.name}: ${w.match.percent}%` : undefined,
    })
  // #352 (Round 137)
  if (w.twin)
    s.push({
      key: 'twin',
      emoji: '👯',
      kicker: 'Your taste twin',
      big: w.twin.percent,
      unit: '%',
      line: `${w.twin.name} rates most like you`,
      sub: `over ${w.twin.count} places you both rated`,
    })
  s.push({ key: 'persona', kicker: 'Your group’s food personality', persona: foodPersona(w), hold: 9000 })
  // themes go round so no two neighbours match; the opening and the reveal are fixed
  return [
    { key: 'intro', theme: 'plum', shape: 'marquee', kicker: `${groupName} on Crumbs`, bigText: String(w.year), line: 'Your year in food', hold: 5000 },
    ...s.map((slide, i): Slide => ({
      ...slide,
      theme: slide.key === 'persona' ? 'night' : ORDER[i % ORDER.length],
      shape: SHAPES[(i * 5) % SHAPES.length],
    })),
  ]
}

function BigNumber({ value, unit }: { value: number; unit?: string }) {
  const shown = useCountUp(value, 1100)
  return (
    <p className="wrap-big wx-big">
      {unit === '$' ? '$' : ''}
      {shown.toLocaleString()}
      {unit && unit !== '$' ? <span className="wrap-unit"> {unit}</span> : null}
    </p>
  )
}

/** Words that land one after another. */
function Kinetic({ text, className, delay = 0 }: { text: string; className: string; delay?: number }) {
  return (
    <p className={className} aria-label={text}>
      {text.split(' ').map((word, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span aria-hidden="true" className="wx-word" style={{ animationDelay: `${delay + i * 70}ms` }}>
            {word}
          </span>
        </Fragment>
      ))}
    </p>
  )
}

/** The moving shapes behind a slide. */
function Shapes({ shape, year }: { shape: Shape; year: string }) {
  if (shape === 'marquee')
    return (
      <div className="wx-marquee" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <p key={row} className={`wx-marquee-row ${row % 2 ? 'wx-rev' : ''}`}>
            <span>{`${year} · `.repeat(8)}</span>
            <span>{`${year} · `.repeat(8)}</span>
          </p>
        ))}
      </div>
    )
  return (
    <svg className={`wx-shapes wx-${shape}`} viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {shape === 'blob' && (
        <>
          <path className="wx-blob-a" d="M320 40c60 40 90 130 50 190s-150 60-200 10-40-150 10-190 80-50 140-10z" />
          <path className="wx-blob-b" d="M60 560c50-30 140-20 170 40s0 150-70 170-150-20-160-90 10-90 60-120z" />
        </>
      )}
      {shape === 'rings' &&
        [70, 130, 190, 250, 310].map((r, i) => (
          <circle key={r} className="wx-ring" cx="360" cy="120" r={r} style={{ animationDelay: `${i * 90}ms` }} />
        ))}
      {shape === 'stripes' &&
        [0, 1, 2, 3].map((i) => (
          <rect key={i} className="wx-stripe" x={-200 + i * 150} y="-100" width="70" height="1100" transform="rotate(24 200 400)" style={{ animationDelay: `${i * 110}ms` }} />
        ))}
      {shape === 'burst' && (
        <g className="wx-burst">
          {Array.from({ length: 16 }, (_, i) => (
            <rect key={i} x="390" y="-10" width="16" height="260" rx="8" transform={`rotate(${i * 22.5} 398 110)`} />
          ))}
        </g>
      )}
      {shape === 'dots' &&
        Array.from({ length: 30 }, (_, i) => (
          <circle key={i} className="wx-dot" cx={30 + (i % 6) * 68} cy={560 + Math.floor(i / 6) * 60} r={(i * 7) % 5 === 0 ? 16 : 9} style={{ animationDelay: `${i * 35}ms` }} />
        ))}
      {shape === 'arch' &&
        [0, 1, 2].map((i) => (
          <path key={i} className="wx-arch" d={`M${20 + i * 40} 800 V${560 + i * 40} a${180 - i * 40} ${180 - i * 40} 0 0 1 ${360 - i * 80} 0 V800`} style={{ animationDelay: `${i * 140}ms` }} />
        ))}
    </svg>
  )
}

function Podium({ rows }: { rows: NonNullable<Slide['podium']> }) {
  // 2nd, 1st, 3rd from left to right; they rise 3rd first, the winner last
  const order = [1, 0, 2].filter((i) => rows[i])
  return (
    <div className="wx-podium">
      {order.map((i) => (
        <div key={i} className={`wx-pod wx-pod-${i + 1}`} style={{ '--rise': `${[900, 500, 150][i]}ms` } as CSSProperties}>
          <div className="wx-pod-top">
            <span className="wx-pod-emoji">{rows[i].emoji}</span>
            <span className="wx-pod-label">{rows[i].label}</span>
            <span className="wx-pod-value">{rows[i].value}</span>
          </div>
          <div className="wx-pod-block">
            <span>{i + 1}</span>
          </div>
          {rows[i].note && <span className="wx-pod-note">{rows[i].note}</span>}
        </div>
      ))}
    </div>
  )
}

function Ranked({ rows }: { rows: NonNullable<Slide['list']> }) {
  return (
    <ol className="wx-list">
      {rows.map((row, i) => (
        <li key={row.label} className={i === 0 ? 'wx-first' : ''} style={{ animationDelay: `${250 + i * 160}ms` }}>
          <span className="wx-n">{i + 1}</span>
          {row.photo && <Photo path={row.photo.path} seed={row.photo.seed} emoji={row.photo.emoji} alt="" className="wx-list-photo" />}
          <span className="wx-list-label">{row.label}</span>
          <span className="wx-list-value">{row.value}</span>
        </li>
      ))}
    </ol>
  )
}

const ellipsis = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

/** The summary as a 1080×1920 picture (for stories / saving). */
async function summaryImage(w: Wrapped, groupName: string) {
  const c = document.createElement('canvas')
  c.width = 1080
  c.height = 1920
  const g = c.getContext('2d')!
  const persona = foodPersona(w)
  const [bg, ink, accent] = PALETTE.plum
  g.fillStyle = bg
  g.fillRect(0, 0, 1080, 1920)
  // shapes: a saffron sun and tomato arch, like the story
  g.fillStyle = accent
  g.beginPath()
  g.arc(960, 170, 260, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = PALETTE.tomato[0]
  g.beginPath()
  g.moveTo(-40, 1920)
  g.lineTo(-40, 1640)
  g.arc(260, 1640, 300, Math.PI, 0)
  g.lineTo(560, 1920)
  g.fill()
  g.textAlign = 'left'
  g.fillStyle = ink
  g.font = '700 40px system-ui, sans-serif'
  g.fillText(`${groupName.toUpperCase()} · CRUMBS`, 90, 150)
  g.font = '400 150px Georgia, serif'
  g.fillText(`Our ${w.year}`, 90, 320)
  g.fillText('in food', 90, 470)
  // personality
  g.fillStyle = 'rgba(255,255,255,0.14)'
  g.beginPath()
  g.roundRect(90, 530, 900, 130, 65)
  g.fill()
  g.fillStyle = ink
  g.font = '64px system-ui, sans-serif'
  g.fillText(persona.emoji, 130, 618)
  g.font = '700 50px system-ui, sans-serif'
  g.fillText(persona.title, 230, 614)
  // two top-5 columns
  const column = (title: string, rows: string[], x: number) => {
    g.fillStyle = accent
    g.font = '700 34px system-ui, sans-serif'
    g.fillText(title.toUpperCase(), x, 770)
    rows.slice(0, 5).forEach((row, i) => {
      g.fillStyle = ink
      g.font = '700 46px system-ui, sans-serif'
      g.fillText(String(i + 1), x, 850 + i * 86)
      g.font = '400 44px Georgia, serif'
      g.fillText(ellipsis(row, 15), x + 50, 850 + i * 86)
    })
  }
  column('Top places', w.topPlaces.map((p) => p.place.name), 90)
  column(
    'Top cuisines',
    w.topCuisines.map((c) => c.name),
    560,
  )
  // stats
  const stats: [string, string][] = [
    ['Meals out', String(w.visits)],
    ['Cuisines', String(w.cuisines)],
    [w.topFoods[0] ? 'Top food' : 'New places', w.topFoods[0] ? w.topFoods[0].label : String(w.newPlaces)],
  ]
  stats.forEach(([label, value], i) => {
    const x = 90 + i * 310
    g.fillStyle = accent
    g.font = '700 30px system-ui, sans-serif'
    g.fillText(label.toUpperCase(), x, 1350)
    g.fillStyle = ink
    g.font = '400 84px Georgia, serif'
    g.fillText(ellipsis(value, 8), x, 1450)
  })
  g.textAlign = 'right'
  g.fillStyle = ink
  g.font = '800 44px system-ui, sans-serif'
  g.fillText('crumbs', 990, 1830)
  return new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('No image'))), 'image/png'))
}

export function WrappedStory({
  places,
  meals,
  group,
  members,
  userId,
  season,
}: {
  places: Place[]
  meals: HomeMeal[]
  group: Group
  members: Profile[]
  userId?: string
  /** which Wrapped is open right now (full year, or January–June) */
  season?: { year: number; half: boolean }
}) {
  const allYears = useMemo(() => wrappedYears(places), [places])
  const years = season?.half ? [season.year] : allYears
  const [year, setYear] = useState(() => season?.year ?? defaultWrappedYear(places))
  const half = !!season?.half && year === season.year
  const wrapped = useMemo(() => buildWrapped({ places, year, userId, members, meals, half }), [places, year, userId, members, meals, half])
  const slides = useMemo(() => (wrapped ? wrappedSlides(wrapped, group.name) : []), [wrapped, group.name])
  const persona = useMemo(() => (wrapped ? foodPersona(wrapped) : null), [wrapped])
  const [at, setAt] = useState(0)
  const [held, setHeld] = useState(false)
  const [paused, setPaused] = useState(() => !motionAllowed())
  const total = slides.length + 1 // + summary
  const tracked = useRef(false)
  useEffect(() => {
    if (!tracked.current && wrapped) {
      tracked.current = true
      track('wrapped_open', { year })
    }
  }, [wrapped, year])

  const go = (delta: number) => {
    haptic('tap')
    setAt((n) => Math.max(0, Math.min(total - 1, n + delta)))
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === ' ') {
        e.preventDefault()
        setPaused((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  async function share() {
    if (!wrapped) return
    try {
      const blob = await summaryImage(wrapped, group.name)
      const file = new File([blob], `crumbs-wrapped-${wrapped.year}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Our ${wrapped.year} in food` })
        track('wrapped_share', { year })
      } else download(blob)
    } catch (error: any) {
      if (error?.name !== 'AbortError') toast.error('Couldn’t make the picture')
    }
  }
  function download(blob: Blob) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `crumbs-wrapped-${year}.png`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }

  if (!wrapped)
    return (
      <div className="wrap-stage wx-stage" style={themeVars('plum')}>
        <div className="wrap-card">
          <p className="wrap-emoji" aria-hidden="true">
            🍽️
          </p>
          <p className="wrap-kicker">Crumbs Wrapped</p>
          <p className="wrap-line">Log a few visits this year and your Wrapped will build itself.</p>
        </div>
      </div>
    )

  const slide = slides[at]
  const stopped = paused || held
  return (
    <div
      className={`wrap-stage wx-stage ${slide?.photo ? 'wrap-has-photo' : ''} ${slide ? '' : 'wrap-stage-summary wx-summary-stage'}`}
      style={themeVars(slide?.theme ?? 'cream')}
      onPointerDown={() => setHeld(true)}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onPointerLeave={() => setHeld(false)}
    >
      {slide && !slide.photo && <Shapes key={`${year}-${slide.key}-shapes`} shape={slide.shape} year={String(wrapped.year)} />}
      {slide?.photo && (
        <div key={`${year}-${slide.key}-photo`} className="wrap-photo" aria-hidden="true">
          <Photo path={slide.photo.path} seed={slide.photo.seed} emoji={slide.photo.emoji} alt="" className="wrap-photo-img" />
        </div>
      )}
      <div className="wrap-progress" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i < at ? 'wrap-progress-on' : ''}>
            {i === at && slide && (
              <i
                key={`${year}-${at}`}
                className="wx-fill"
                style={{ animationDuration: `${slide.hold ?? 6000}ms`, animationPlayState: stopped ? 'paused' : 'running' }}
                onAnimationEnd={() => go(1)}
              />
            )}
            {i === at && !slide && <i className="wx-fill wx-fill-done" />}
          </span>
        ))}
      </div>
      {slide && (
        <button
          className="wx-pause"
          aria-label={paused ? 'Play' : 'Pause'}
          aria-pressed={paused}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      )}
      {at === 0 && years.length > 1 && (
        <div className="wrap-years" role="radiogroup" aria-label="Year">
          {years.slice(0, 4).map((y) => (
            <button
              key={y}
              role="radio"
              aria-checked={y === year}
              className={`chip chip-sm ${y === year ? 'chip-active' : ''}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                setYear(y)
                setAt(0)
              }}
            >
              {y}
            </button>
          ))}
        </div>
      )}
      {slide ? (
        <>
          <button className="wrap-tap wrap-tap-back" aria-label="Back" onClick={() => go(-1)} />
          <button className="wrap-tap wrap-tap-next" aria-label="Next" onClick={() => go(1)} />
          <div key={`${year}-${slide.key}`} className={`wrap-card wx-card wx-card-${slide.key}`} aria-live="polite">
            {slide.emoji && !slide.photo && !slide.list && !slide.podium && (
              <p className="wrap-emoji wx-emoji" aria-hidden="true">
                {slide.emoji}
              </p>
            )}
            <Kinetic text={slide.kicker} className="wrap-kicker wx-kicker" />
            {slide.persona ? (
              <div className="wx-persona">
                <span className="wx-aura" aria-hidden="true">
                  <span>{slide.persona.emoji}</span>
                </span>
                <Kinetic text={slide.persona.title} className="wx-persona-title" delay={900} />
                <p className="wx-persona-line">{slide.persona.line}</p>
              </div>
            ) : slide.podium ? (
              <Podium rows={slide.podium} />
            ) : slide.list ? (
              <Ranked rows={slide.list} />
            ) : slide.dots ? (
              <svg viewBox="0 0 100 100" className="wrap-map" role="img" aria-label="Your year on the map">
                {slide.dots.map((d, i) => (
                  <circle key={i} cx={d.x * 100} cy={d.y * 100} r={Math.min(6, 1.6 + d.n * 0.8)} className="wrap-dot" style={{ animationDelay: `${i * 60}ms` }} />
                ))}
              </svg>
            ) : slide.big !== undefined ? (
              <BigNumber value={slide.big} unit={slide.unit} />
            ) : (
              <Kinetic text={slide.bigText ?? ''} className={`wrap-big wrap-big-text wx-big ${slide.key === 'intro' ? 'wx-year' : ''}`} delay={150} />
            )}
            {slide.line && <p className="wrap-line wx-line">{slide.line}</p>}
            {slide.sub && <p className="wrap-sub wx-sub">{slide.sub}</p>}
          </div>
        </>
      ) : (
        <div key={`${year}-summary`} className="wrap-card wrap-summary">
          <button className="wrap-back-link" onClick={() => go(-1)}>
            ‹ Back
          </button>
          <div className="wx-sum" style={themeVars('plum')}>
            <span className="wx-sum-sun" aria-hidden="true" />
            <p className="wx-sum-kicker">{group.name} · Crumbs</p>
            <h2 className="wx-sum-title">Our {wrapped.year} in food</h2>
            {persona && (
              <p className="wx-sum-persona">
                <span aria-hidden="true">{persona.emoji}</span> {persona.title}
              </p>
            )}
            <div className="wx-sum-cols">
              {wrapped.topPlaces.length > 0 && (
                <div>
                  <p className="wx-sum-head">Top places</p>
                  <ol>
                    {wrapped.topPlaces.map((p) => (
                      <li key={p.place.id}>{p.place.name}</li>
                    ))}
                  </ol>
                </div>
              )}
              {wrapped.topCuisines.length > 0 && (
                <div>
                  <p className="wx-sum-head">Top cuisines</p>
                  <ol>
                    {wrapped.topCuisines.map((c) => (
                      <li key={c.name}>{c.name}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
            <div className="wx-sum-stats">
              <span>
                <b>{wrapped.visits}</b>Meals out
              </span>
              <span>
                <b>{wrapped.cuisines}</b>Cuisines
              </span>
              <span>
                <b>{wrapped.topFoods[0]?.emoji ?? wrapped.newPlaces}</b>
                {wrapped.topFoods[0] ? wrapped.topFoods[0].label : 'New places'}
              </span>
            </div>
          </div>
          <div className="wrap-actions">
            <button className="primary" onClick={share}>
              <Share2 size={18} /> Share
            </button>
            <button
              className="secondary"
              onClick={async () => {
                try {
                  download(await summaryImage(wrapped, group.name))
                } catch {
                  toast.error('Couldn’t make the picture')
                }
              }}
            >
              <Download size={18} /> Save image
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function themeVars(theme: Theme) {
  const [bg, ink, accent] = PALETTE[theme]
  return { '--wbg': bg, '--wink': ink, '--wacc': accent } as CSSProperties
}
