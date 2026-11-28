'use client'
// #371 (Round 143): the restaurant's year on Crumbs for its team, with last year beside it.
// Totals only; ratings, spend, repeat visits and dishes appear once 3 or more groups are behind them.
import { useEffect, useState, type CSSProperties } from 'react'
import { WISH_LABEL, type Wish } from '@/lib/asks'
import { change, months12, takeaways, type OwnerYear } from '@/lib/owner-year'

const M = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
const D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const DEMO: OwnerYear = {
  year: new Date().getFullYear(),
  groups: 14,
  visits: 63,
  visits_before: 48,
  new_groups: 9,
  repeat_share: 43,
  saved: 21,
  saved_then_went: 12,
  by_month: [3, 2, 4, 5, 6, 8, 9, 7, 5, 6, 5, 3].map((n, i) => ({ m: i + 1, n })),
  by_dow: [5, 3, 4, 8, 11, 17, 15].map((n, d) => ({ d, n })),
  rating: 4.4,
  rating_before: 4.2,
  per_head: 34,
  per_head_before: 31,
  takeout_share: 18,
  occasions: { date: 9, celebration: 4 },
  top_dishes: [
    { name: 'Brisket', score: 4.7, groups: 6 },
    { name: 'Pork ribs', score: 4.4, groups: 4 },
    { name: 'Mac and cheese', score: 4.1, groups: 3 },
  ],
  tips: 7,
  tips_answered: 5,
  questions: 4,
  wishes: [
    { wish: 'vegan', n: 9 },
    { wish: 'late', n: 5 },
  ],
}

function Delta({ value, unit = '%' }: { value: number | null; unit?: string }) {
  if (value === null || value === 0) return null
  return (
    <span className={`oy-delta ${value > 0 ? 'oy-up' : 'oy-down'}`}>
      {value > 0 ? '▲' : '▼'} {Math.abs(value)}
      {unit}
    </span>
  )
}

function Tile({ label, value, delta, note }: { label: string; value: string; delta?: React.ReactNode; note?: string }) {
  return (
    <div className="oy-tile">
      <span className="oy-tile-label">{label}</span>
      <span className="oy-tile-value">{value}</span>
      <span className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
        {delta}
        {note}
      </span>
    </div>
  )
}

function Bars({ values, labels, label }: { values: number[]; labels: string[]; label: string }) {
  const top = Math.max(1, ...values)
  const best = values.indexOf(top)
  return (
    <div className="oy-bars" role="img" aria-label={`${label}: ${values.map((v, i) => `${labels[i]} ${v}`).join(', ')}`}>
      {values.map((v, i) => (
        <span key={i} className={`oy-bar ${i === best && v ? 'oy-bar-top' : ''}`}>
          <span className="oy-bar-fill" style={{ '--h': `${(v / top) * 100}%`, animationDelay: `${i * 40}ms` } as CSSProperties} />
          <span className="oy-bar-label">{labels[i]}</span>
        </span>
      ))}
    </div>
  )
}

type Quarter = { quarter: string; rating: number; groups: number }
const DEMO_TREND: Quarter[] = [
  { quarter: '2025-Q1', rating: 3.9, groups: 3 },
  { quarter: '2025-Q2', rating: 4.0, groups: 4 },
  { quarter: '2025-Q3', rating: 4.1, groups: 5 },
  { quarter: '2025-Q4', rating: 4.0, groups: 4 },
  { quarter: '2026-Q1', rating: 4.2, groups: 6 },
  { quarter: '2026-Q2', rating: 4.3, groups: 7 },
  { quarter: '2026-Q3', rating: 4.5, groups: 8 },
  { quarter: '2026-Q4', rating: 4.4, groups: 6 },
]

/** #376 (Round 145): the member rating by quarter over two years, so you can see it move. */
function RatingTrend({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [rows, setRows] = useState<Quarter[] | null>(demo ? DEMO_TREND : null)
  useEffect(() => {
    if (demo) return
    supabase.rpc('owner_rating_trend', { target: restaurantId }).then(({ data }: any) => setRows(data ?? []))
  }, [demo, supabase, restaurantId])
  if (!rows) return null
  if (rows.length < 2)
    return (
      <section className="oy-card">
        <h3 className="oy-h">Your rating over time</h3>
        <p className="text-sm text-muted-foreground">Shows once 3 or more groups have rated you in two different quarters.</p>
      </section>
    )
  const lo = Math.max(0, Math.floor(Math.min(...rows.map((r) => r.rating)) * 2) / 2 - 0.5)
  const hi = 5
  const w = 320
  const h = 120
  const x = (i: number) => 16 + (i * (w - 32)) / (rows.length - 1)
  const y = (v: number) => 10 + ((hi - v) / (hi - lo)) * (h - 30)
  const path = rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(r.rating).toFixed(1)}`).join(' ')
  const delta = Math.round((rows.at(-1)!.rating - rows[0].rating) * 10) / 10
  return (
    <section className="oy-card">
      <h3 className="oy-h">Your rating over time</h3>
      <p className="text-sm">
        {rows.at(-1)!.rating.toFixed(1)} now{delta ? `, ${delta > 0 ? 'up' : 'down'} ${Math.abs(delta).toFixed(1)} since ${rows[0].quarter.replace('-', ' ')}` : ''}
      </p>
      <svg viewBox={`0 0 ${w} ${h}`} className="oy-trend" role="img" aria-label={rows.map((r) => `${r.quarter} ${r.rating.toFixed(1)}`).join(', ')}>
        <path d={`${path} L${x(rows.length - 1)} ${h - 20} L${x(0)} ${h - 20} Z`} className="oy-trend-area" />
        <path d={path} className="oy-trend-line" pathLength={1} />
        {rows.map((r, i) => (
          <g key={r.quarter}>
            <circle cx={x(i)} cy={y(r.rating)} r={i === rows.length - 1 ? 5 : 3.5} className="oy-trend-dot" />
            <text x={x(i)} y={h - 4} textAnchor="middle" className="oy-trend-label">
              {r.quarter.slice(5)}
              {r.quarter.endsWith('Q1') ? ` ’${r.quarter.slice(2, 4)}` : ''}
            </text>
          </g>
        ))}
      </svg>
      <p className="text-xs text-muted-foreground">By quarter, from quarters with 3 or more groups rating.</p>
    </section>
  )
}

export function OwnerYearReview({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const now = new Date().getFullYear()
  const [year, setYear] = useState(now)
  const [data, setData] = useState<OwnerYear | null>(demo ? DEMO : null)
  useEffect(() => {
    if (demo) return
    let live = true
    supabase.rpc('owner_year', { target: restaurantId, yr: year }).then(({ data }: any) => live && setData(data ?? null))
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId, year])
  const switcher = (
    <div className="board-family" role="radiogroup" aria-label="Year">
      {[now, now - 1].map((y) => (
        <button key={y} role="radio" aria-checked={year === y} className={year === y ? 'board-family-on' : ''} onClick={() => setYear(y)}>
          {y}
        </button>
      ))}
    </div>
  )
  if (!data) return switcher
  if (!data.visits && !data.saved)
    return (
      <div className="flex flex-col gap-3">
        {switcher}
        <p className="os-note">Nothing logged at your place in {data.year} yet.</p>
      </div>
    )
  const lines = takeaways(data)
  const trend = <RatingTrend restaurantId={restaurantId} supabase={supabase} demo={demo} />
  const ratingDelta = data.rating !== null && data.rating_before !== null ? Math.round((data.rating - data.rating_before) * 10) / 10 : null
  const went = data.saved ? Math.round((data.saved_then_went / data.saved) * 100) : 0
  return (
    <div className="flex flex-col gap-4">
      {switcher}
      {lines.length > 0 && (
        <section className="oy-takeaways">
          <h3 className="oy-h">At a glance</h3>
          <ul>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      )}
      {trend}
      <div className="oy-tiles">
        <Tile label="Visits logged" value={String(data.visits)} delta={<Delta value={change(data.visits, data.visits_before)} />} note={data.visits_before ? `vs ${data.visits_before}` : undefined} />
        <Tile label="Groups" value={String(data.groups)} note={data.new_groups ? `${data.new_groups} new to you` : undefined} />
        <Tile
          label="Member rating"
          value={data.rating !== null ? data.rating.toFixed(1) : 'Not yet'}
          delta={ratingDelta ? <Delta value={ratingDelta} unit="" /> : null}
          note={data.rating === null ? 'Shows from 3 groups' : undefined}
        />
        <Tile
          label="Spend a person"
          value={data.per_head !== null ? `$${data.per_head}` : 'Not yet'}
          delta={<Delta value={change(data.per_head, data.per_head_before)} />}
          note={data.per_head === null ? 'Shows from 3 groups' : undefined}
        />
      </div>
      <section className="oy-card">
        <h3 className="oy-h">Visits by month</h3>
        <Bars values={months12(data.by_month)} labels={M} label="Visits by month" />
      </section>
      {data.by_dow && (
        <section className="oy-card">
          <h3 className="oy-h">By day of the week</h3>
          <Bars values={D.map((_, d) => data.by_dow!.find((r) => r.d === d)?.n ?? 0)} labels={D} label="Visits by day" />
        </section>
      )}
      <section className="oy-card oy-split">
        {data.repeat_share !== null && (
          <div className="oy-ring-wrap">
            <span className="oy-ring" style={{ '--p': `${data.repeat_share}%` } as CSSProperties}>
              <span>{data.repeat_share}%</span>
            </span>
            <span className="text-sm">of groups came back</span>
          </div>
        )}
        {data.saved > 0 && (
          <div className="oy-ring-wrap">
            <span className="oy-ring" style={{ '--p': `${went}%` } as CSSProperties}>
              <span>{went}%</span>
            </span>
            <span className="text-sm">
              of {data.saved} saves turned into a visit
            </span>
          </div>
        )}
        {data.takeout_share !== null && (
          <div className="oy-ring-wrap">
            <span className="oy-ring" style={{ '--p': `${data.takeout_share}%` } as CSSProperties}>
              <span>{data.takeout_share}%</span>
            </span>
            <span className="text-sm">takeout or delivery</span>
          </div>
        )}
      </section>
      {data.occasions && (data.occasions.date > 0 || data.occasions.celebration > 0) && (
        <p className="os-note">
          {data.occasions.date} date night{data.occasions.date === 1 ? '' : 's'} and {data.occasions.celebration} celebration
          {data.occasions.celebration === 1 ? '' : 's'} were logged at your place.
        </p>
      )}
      {data.top_dishes.length > 0 && (
        <section className="oy-card">
          <h3 className="oy-h">Dishes members rate highest</h3>
          <ol className="board-rest">
            {data.top_dishes.map((d, i) => (
              <li key={d.name}>
                <span className="board-row">
                  <span className="board-n">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {i === 0 && d.score >= 4.2 ? '🏆 ' : ''}
                      {d.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">rated by {d.groups} groups</span>
                  </span>
                  <span className="font-semibold">{d.score.toFixed(1)}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section className="oy-card">
        <h3 className="oy-h">Talking with members</h3>
        <p className="text-sm">
          {data.tips_answered} of {data.tips} tips answered · {data.questions} question{data.questions === 1 ? '' : 's'} asked
        </p>
        {data.wishes.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Most wished for: {data.wishes.map((w) => `${WISH_LABEL[w.wish as Wish] ?? w.wish} (${w.n})`).join(', ')}
          </p>
        )}
      </section>
      <p className="text-xs text-muted-foreground">Totals only. You never see who visited or what one group wrote.</p>
    </div>
  )
}
