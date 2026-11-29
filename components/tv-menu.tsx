'use client'
// #392 (Round 157): the TV menu board. A menu the owner set to "TV wide", drawn at 1920×1080 in
// their own look and scaled to whatever screen it's on (a phone preview shows a small TV). Long
// menus are split into pages that turn every 12 seconds; today's specials get a page of their own.
// The page reloads itself every 10 minutes so changes show up without touching the TV.
import { useEffect, useMemo, useState } from 'react'
import { normalizeDesign, priceLabel, resolveLook } from '@/lib/menu-design'
import type React from 'react'
import { menuFont } from '@/lib/menu-fonts'
import { buildTableMenu, tableMenus } from '@/lib/table-menu-data'
import { torontoToday } from '@/lib/holidays'
import { photoUrl } from '@/lib/photos'
import { tvPages } from '@/lib/tv-pages'
import type { PublicRestaurant } from '@/lib/public-page'

const W = 1920
const H = 1080
export function TvMenu({ data }: { data: PublicRestaurant }) {
  const [menuId, setMenuId] = useState<string | null>(null)
  const [size, setSize] = useState({ w: W, h: H })
  const [page, setPage] = useState(0)
  useEffect(() => {
    const read = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    const start = setTimeout(() => {
      setMenuId(new URLSearchParams(window.location.search).get('menu'))
      read()
    }, 0)
    window.addEventListener('resize', read)
    const reload = setTimeout(() => window.location.reload(), 10 * 60_000)
    return () => {
      clearTimeout(start)
      clearTimeout(reload)
      window.removeEventListener('resize', read)
    }
  }, [])
  const design = useMemo(() => normalizeDesign(data.menu_design, data.menu_theme), [data.menu_design, data.menu_theme])
  const look = useMemo(() => resolveLook(design), [design])
  const t = look.theme
  const tab = tableMenus(data).find((m) => m.key === menuId) ?? tableMenus(data)[0]
  const built = useMemo(() => buildTableMenu(data, { today: torontoToday(), meal: null, menu: tab.key }), [data, tab.key])
  const pages = useMemo(() => tvPages(built.data.sections), [built])
  const specials = design.specials ? (data.posts ?? []).filter((p) => p.kind !== 'event' && p.kind !== 'photo_request').slice(0, 4) : []
  const count = pages.length + (specials.length ? 1 : 0)
  useEffect(() => {
    if (count < 2) return
    const every = setInterval(() => setPage((p) => (p + 1) % count), 12_000)
    return () => clearInterval(every)
  }, [count])
  const scale = Math.min(size.w / W, size.h / H)
  const hf = menuFont(look.font.hf), bf = menuFont(look.font.bf)
  const showing = page % Math.max(1, count)
  const onSpecials = specials.length > 0 && showing === pages.length
  const logo = photoUrl(data.logo_path)

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute', left: (size.w - W * scale) / 2, top: (size.h - H * scale) / 2, width: W, height: H,
          transform: `scale(${scale})`, transformOrigin: 'top left', background: t.bg, color: t.ink, fontFamily: bf,
          display: 'flex', flexDirection: 'column', padding: '56px 72px 40px',
        }}
      >
        <header style={{ display: 'flex', alignItems: 'center', gap: 28, paddingBottom: 26, borderBottom: `3px solid ${t.line}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo && <img src={logo} alt="" style={{ width: 96, height: 96, borderRadius: 24, objectFit: 'cover' }} />}
          <h1 style={{ margin: 0, fontFamily: hf, fontSize: 76, lineHeight: 1, color: t.head, fontWeight: look.font.hw as React.CSSProperties['fontWeight'] }}>{data.name}</h1>
          <span style={{ flex: 1 }} />
          <span style={{ fontSize: 30, fontWeight: 700, color: t.muted }}>{onSpecials ? 'Today' : tab.key && tab.def?.format !== 'tv' ? tab.name : ''}</span>
        </header>
        <main style={{ flex: 1, minHeight: 0, paddingTop: 34 }}>
          {onSpecials ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 34 }}>
              {specials.map((s, i) => (
                <div key={i} style={{ borderRadius: 28, padding: '34px 38px', background: t.surface }}>
                  <p style={{ margin: 0, fontFamily: hf, fontSize: 52, lineHeight: 1.1, color: t.head }}>{s.title}</p>
                  {s.body && <p style={{ margin: '14px 0 0', fontSize: 30, lineHeight: 1.35, color: t.muted }}>{s.body}</p>}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 64, height: '100%' }}>
              {(pages[showing] ?? []).map((col, c) => (
                <div key={c} style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>
                  {col.map(({ section, items, more }) => (
                    <section key={section.id + (more ? '-more' : '')} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <h2 style={{ margin: 0, fontFamily: hf, fontSize: 40, color: t.head, borderBottom: `2px solid ${t.line}`, paddingBottom: 6 }}>
                        {section.name}{more ? <span style={{ fontSize: 24, color: t.muted }}> (more)</span> : null}
                        {section.display.effect === 'set' && section.display.price !== null && <span style={{ float: 'right', color: t.price }}>{priceLabel(section.display.price)}</span>}
                      </h2>
                      {items.map((it) => (
                        <div key={it.id} style={{ opacity: it.soldOut ? 0.4 : 1 }}>
                          <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
                            <span style={{ fontSize: 31, fontWeight: 700, textDecoration: it.soldOut ? 'line-through' : 'none', maxWidth: '72%', flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.name}</span>
                            {it.badges?.[0] && <span style={{ fontSize: 19, fontWeight: 800, padding: '3px 12px', borderRadius: 999, whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', background: t.badgeBg, color: t.badgeInk }}>{it.badges[0]}</span>}
                            {it.comingSoon && <span style={{ fontSize: 19, fontWeight: 800, padding: '3px 12px', borderRadius: 999, whiteSpace: 'nowrap', flexShrink: 0, background: t.A, color: t.onA }}>Coming soon</span>}
                            <span style={{ flex: 1, minWidth: 24, borderBottom: `3px dotted ${t.line}`, transform: 'translateY(-8px)' }} />
                            <span style={{ fontSize: 31, fontWeight: 800, color: t.price, whiteSpace: 'nowrap', flexShrink: 0 }}>
                              {it.soldOut ? 'Sold out' : (section.display.effect === 'set' && it.prices.some((p) => p !== null) ? '+' : '') + it.prices.filter((p) => p !== null).map((p) => priceLabel(p)).join(' / ')}
                            </span>
                          </div>
                          {it.description && <p style={{ margin: '4px 0 0', fontSize: 22, color: t.muted, lineHeight: 1.3 }}>{it.description}</p>}
                        </div>
                      ))}
                    </section>
                  ))}
                </div>
              ))}
            </div>
          )}
        </main>
        {count > 1 && (
          <footer style={{ display: 'flex', justifyContent: 'center', gap: 14, paddingTop: 18 }} aria-hidden="true">
            {Array.from({ length: count }, (_, i) => (
              <span key={i} style={{ width: 16, height: 16, borderRadius: 999, background: i === showing ? t.A : t.line }} />
            ))}
          </footer>
        )}
      </div>
    </div>
  )
}
