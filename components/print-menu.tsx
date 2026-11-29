'use client'
// O15 v2 (Round 99): print the table menu in the restaurant's own look: table tents (two to a
// page, fold along the dashed line) with the QR to the menu, and the full menu.
// Round 152: each one downloads as a PDF (a phone app can't come back from the print dialog), the
// page has a Back button, and the pages shrink to fit a phone instead of running off the side.
// #399 (Round 158): bill-folder cards, four to a page, with a QR to the restaurant's thanks page
// (log the visit, or tell them privately how it went).
import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { ChevronLeft, Download } from 'lucide-react'
import { AREA, downloadPdf } from '@/lib/pdf-pages'
import { goBack, isEmbedded } from '@/lib/back'
import { haptic } from '@/lib/motion'
import { MenuView } from './menu-view'
import { ALLERGENS, normalizeDesign, normalizeDisplay, resolveLook, type MenuItemView } from '@/lib/menu-design'
import { buildTableMenu, tableMenus } from '@/lib/table-menu-data'
import { torontoToday } from '@/lib/holidays'
import { restaurantPath, type PublicRestaurant } from '@/lib/public-page'
import { photoUrl } from '@/lib/photos'
import { siteOrigin } from '@/lib/site'
import { menuFont } from '@/lib/menu-fonts'

export function PrintMenu({ data }: { data: PublicRestaurant }) {
  const design = useMemo(
    () => normalizeDesign(data.menu_design, data.menu_theme),
    [data.menu_design, data.menu_theme],
  )
  const look = useMemo(() => resolveLook(design), [design])
  type What = 'tent' | 'menu' | 'cards' | 'allergens'
  const [what, setWhat] = useState<What>('tent')
  // the owner's Menu options page opens this straight on the allergen chart
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get('what')
    if (asked === 'allergens' || asked === 'cards') setTimeout(() => setWhat(asked), 0)
  }, [])
  const kinds: [What, string][] = design.allergens
    ? [['tent', 'Tents'], ['menu', 'Menu'], ['cards', 'Bill cards'], ['allergens', 'Allergens']]
    : [['tent', 'Table tents'], ['menu', 'Full menu'], ['cards', 'Bill cards']]
  // #391 (Round 156): every dish on every menu with its allergens (today's picks aside, all of them)
  const chart = useMemo(() => {
    if (!design.allergens) return []
    const src = {
      ...data,
      menu_sections: data.menu_sections?.map((sec) => {
        const disp = normalizeDisplay(sec.display)
        return { ...sec, display: disp.effect === 'daily' ? { ...disp, effect: 'list' } : disp }
      }),
    }
    const seen = new Set<string>()
    const groups: { name: string; items: MenuItemView[] }[] = []
    // #392: a TV menu isn't printed (it's the same dishes, on the TV)
    for (const tab of tableMenus(data).filter((t) => t.def?.format !== 'tv')) {
      for (const sec of buildTableMenu(src, { today: torontoToday(), meal: null, menu: tab.key }).data.sections) {
        const items = sec.items.filter((i) => !seen.has(i.id))
        items.forEach((i) => seen.add(i.id))
        if (!items.length) continue
        const name = tab.key ? `${tab.name} · ${sec.name}` : sec.name
        const g = groups.find((x) => x.name === name)
        if (g) g.items.push(...items)
        else groups.push({ name, items })
      }
    }
    return groups
  }, [data, design.allergens])
  const [qr, setQr] = useState<string | null>(null)
  const link =
    data.city && data.slug ? `${siteOrigin()}${restaurantPath(data.city, data.slug)}/menu` : ''
  useEffect(() => {
    if (!link) return
    let live = true
    import('@/lib/brand-qr').then(async ({ brandQrSvg, svgDataUrl }) => {
      const svg = await brandQrSvg(link, {
        size: 600,
        label: `QR code that opens ${data.name}’s menu`,
      })
      if (live) setQr(svgDataUrl(svg))
    })
    return () => {
      live = false
    }
  }, [link, data.name])
  // #399: the bill-folder card's QR opens the thanks page
  const [thanksQr, setThanksQr] = useState<string | null>(null)
  useEffect(() => {
    if (!link) return
    let live = true
    import('@/lib/brand-qr').then(async ({ brandQrSvg, svgDataUrl }) => {
      const svg = await brandQrSvg(link.replace(/\/menu$/, '/thanks'), { size: 600, label: `QR code to tell ${data.name} how it went` })
      if (live) setThanksQr(svgDataUrl(svg))
    })
    return () => {
      live = false
    }
  }, [link, data.name])
  // the whole menu, whatever the time of day (printed menus stay on the table)
  const built = useMemo(
    () =>
      buildTableMenu(data, { today: torontoToday(), meal: null, logo: photoUrl(data.logo_path) }),
    [data],
  )
  const t = look.theme
  const embedded = useSyncExternalStore(noop, isEmbedded, () => false)
  const page = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  async function save() {
    if (!page.current || busy) return
    setBusy(true)
    try {
      await downloadPdf([page.current], `${data.slug ?? 'menu'}-${what === 'tent' ? 'table-tents' : what === 'cards' ? 'bill-cards' : what === 'allergens' ? 'allergens' : 'menu'}.pdf`, {
        split: what !== 'tent' && what !== 'cards',
      })
      haptic('success')
    } catch {
      toast.error('Could not make the PDF')
    } finally {
      setBusy(false)
    }
  }
  const half = (AREA.height - 2) / 2
  const tentHalf = (flip: boolean) => (
    <div style={{ height: half, overflow: 'hidden', transform: flip ? 'rotate(180deg)' : undefined }}>
      {/* drawn a little smaller so the name, artwork and QR all fit on each half */}
      <div style={{ width: `${100 / TENT_SCALE}%`, transform: `scale(${TENT_SCALE})`, transformOrigin: 'top left' }}>
        <MenuView data={{ ...built.data, sections: [] }} design={design} look={look} tent={tent} wide height={`${Math.floor(half / TENT_SCALE)}px`} />
      </div>
    </div>
  )

  const tent = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
        textAlign: 'center',
        padding: '6px 0 18px',
      }}
    >
      <p style={{ margin: 0, fontSize: 22, fontWeight: 800, color: t.head }}>Scan for our menu</p>
      {qr ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={qr}
          alt={`QR code that opens ${data.name}’s menu`}
          style={{ width: 150, height: 150, background: '#FBF4E8', borderRadius: 16, padding: 8 }}
        />
      ) : (
        <div style={{ width: 150, height: 150 }} />
      )}
      <p style={{ margin: 0, fontSize: 14, color: t.muted }}>
        Point your camera here for the menu, today’s specials and what people love.
      </p>
    </div>
  )

  return (
    <div className="print-menu min-h-dvh bg-[#E9ECEA] text-[#1C2A23]">
      <style>{`.print-menu * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }`}</style>
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-center gap-2 bg-white/95 p-3 shadow">
        {!embedded && (
          <button
            type="button"
            className="secondary !min-h-10 !px-3"
            onClick={() => goBack(data.city && data.slug ? restaurantPath(data.city, data.slug) : '/')}
          >
            <ChevronLeft size={18} /> Back
          </button>
        )}
        <div
          className={`segmented ${kinds.length === 4 ? 'segmented-4' : 'segmented-3'}`}
          role="radiogroup"
          aria-label="What to download"
          style={{ minWidth: kinds.length === 4 ? 360 : 330 }}
        >
          <span
            className="segmented-thumb"
            aria-hidden="true"
            style={{ transform: `translateX(${kinds.findIndex(([k]) => k === what) * 100}%)` }}
          />
          {kinds.map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={what === k}
              className={what === k ? 'segmented-active' : ''}
              onClick={() => setWhat(k)}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="primary !min-h-10" disabled={busy || (what === 'tent' && !qr) || (what === 'cards' && !thanksQr)} onClick={save}>
          <Download size={18} /> {busy ? 'Making the PDF…' : 'Download PDF'}
        </button>
      </div>
      <p className="m-0 px-4 pt-4 text-center text-sm text-[#5F6E65]">
        {what === 'tent'
          ? 'Letter paper at 100%. Fold on the dashed line so both halves face out.'
          : what === 'cards'
            ? 'Letter paper at 100%. Cut on the dashed lines, one for each bill folder.'
            : what === 'allergens'
            ? 'From what you ticked on each dish. Dishes you haven’t checked say so.'
            : 'Letter paper at 100%. Long menus run onto more pages.'}
      </p>
      <FitWidth width={AREA.width}>
        <div className="bg-white shadow-lg">
          {what === 'tent' ? (
            <div ref={page} style={{ width: AREA.width, height: AREA.height, background: '#fff' }}>
              {tentHalf(true)}
              <div aria-hidden="true" style={{ borderTop: '2px dashed #9AA5A0' }} />
              {tentHalf(false)}
            </div>
          ) : what === 'cards' ? (
            <div ref={page} style={{ width: AREA.width, height: AREA.height, background: '#fff', display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr' }}>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} style={{ borderRight: i % 2 === 0 ? '2px dashed #9AA5A0' : undefined, borderBottom: i < 2 ? '2px dashed #9AA5A0' : undefined, padding: 14 }}>
                  <BillCard name={data.name} qr={thanksQr} logo={photoUrl(data.logo_path)} look={look} />
                </div>
              ))}
            </div>
          ) : what === 'allergens' ? (
            <div ref={page} style={{ width: AREA.width, background: '#fff' }}>
              <AllergenChart name={data.name} groups={chart} />
            </div>
          ) : (
            <div ref={page} style={{ width: AREA.width, background: '#fff' }}>
              <MenuView data={built.data} design={design} look={look} photoUrl={photoUrl} wide />
            </div>
          )}
        </div>
      </FitWidth>
    </div>
  )
}

const TENT_SCALE = 0.76

/** #391 (Round 156): a plain chart, dishes down the side and the 12 allergens across. */
function AllergenChart({ name, groups }: { name: string; groups: { name: string; items: MenuItemView[] }[] }) {
  const cell: React.CSSProperties = { borderBottom: '1px solid #D9DED9', padding: '6px 0', textAlign: 'center', fontSize: 13, width: 40 }
  return (
    <div style={{ padding: '28px 26px', color: '#1C2A23', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{name}: allergens</h1>
      <p style={{ margin: '4px 0 16px', fontSize: 12.5, color: '#5F6E65' }}>
        ● contains. Please tell your server about any allergy: kitchens share equipment.
      </p>
      <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left', fontSize: 12, padding: '0 0 6px' }} />
            {ALLERGENS.map((a) => (
              <th key={a} style={{ width: 40, height: 86, verticalAlign: 'bottom', padding: '0 0 6px' }}>
                <span style={{ display: 'inline-block', writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap' }}>{a}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <Fragment key={g.name}>
              <tr>
                <td colSpan={ALLERGENS.length + 1} style={{ padding: '14px 0 4px', fontSize: 13, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{g.name}</td>
              </tr>
              {g.items.map((it) => (
                <tr key={it.id}>
                  <td style={{ ...cell, textAlign: 'left', width: 'auto', fontWeight: 600, paddingRight: 8 }}>
                    {it.name}
                    {!it.allergens && <span style={{ fontWeight: 400, color: '#8A5A00' }}> · not checked</span>}
                  </td>
                  {ALLERGENS.map((a) => (
                    <td key={a} style={cell}>{it.allergens?.includes(a) ? '●' : ''}</td>
                  ))}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}
const noop = () => () => {}

/** Draws `children` at their real width, shrunk to fit narrower screens (and centred on wider ones). */
function FitWidth({ width, children }: { width: number; children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ room: 0, height: 0 })
  useEffect(() => {
    const o = outer.current
    const i = inner.current
    if (!o || !i) return
    const measure = () => setSize({ room: o.clientWidth, height: i.offsetHeight })
    const ro = new ResizeObserver(measure)
    ro.observe(o)
    ro.observe(i)
    return () => ro.disconnect()
  }, [])
  const scale = size.room ? Math.min(1, size.room / width) : 0
  return (
    <div className="px-3 py-4">
      <div ref={outer} />
      <div style={{ width: width * scale, height: size.height * scale, margin: '0 auto', overflow: 'hidden' }}>
        <div
          ref={inner}
          style={{ width, transform: `scale(${scale})`, transformOrigin: 'top left', visibility: scale ? 'visible' : 'hidden' }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}

/** #399: one bill-folder card in the restaurant's own look. */
function BillCard({ name, qr, logo, look }: { name: string; qr: string | null; logo: string | null; look: ReturnType<typeof resolveLook> }) {
  const t = look.theme
  return (
    <div style={{ height: '100%', borderRadius: 18, background: t.bg, color: t.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, textAlign: 'center', padding: '18px 20px', fontFamily: menuFont(look.font.bf) }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {logo && <img src={logo} alt="" style={{ width: 52, height: 52, borderRadius: 14, objectFit: 'cover' }} />}
      <p style={{ margin: 0, fontSize: 13, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: t.A }}>Thanks for coming</p>
      <p style={{ margin: 0, fontFamily: menuFont(look.font.hf), fontSize: 30, lineHeight: 1.05, color: t.head }}>{name}</p>
      {qr ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={qr} alt={`QR code to tell ${name} how it went`} style={{ width: 150, height: 150, background: '#FBF4E8', borderRadius: 16, padding: 8 }} />
      ) : (
        <div style={{ width: 150, height: 150 }} />
      )}
      <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: t.head }}>How did we do?</p>
      <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.35, color: t.muted }}>Scan to log your visit on Crumbs, or tell us privately how it went.</p>
    </div>
  )
}
