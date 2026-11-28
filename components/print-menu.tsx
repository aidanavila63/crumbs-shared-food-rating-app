'use client'
// O15 v2 (Round 99): print the table menu in the restaurant's own look: table tents (two to a
// page, fold along the dashed line) with the QR to the menu, and the full menu.
// Round 152: each one downloads as a PDF (a phone app can't come back from the print dialog), the
// page has a Back button, and the pages shrink to fit a phone instead of running off the side.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { ChevronLeft, Download } from 'lucide-react'
import { AREA, downloadPdf } from '@/lib/pdf-pages'
import { goBack, isEmbedded } from '@/lib/back'
import { haptic } from '@/lib/motion'
import { MenuView } from './menu-view'
import { normalizeDesign, resolveLook } from '@/lib/menu-design'
import { buildTableMenu } from '@/lib/table-menu-data'
import { torontoToday } from '@/lib/holidays'
import { restaurantPath, type PublicRestaurant } from '@/lib/public-page'
import { photoUrl } from '@/lib/photos'
import { siteOrigin } from '@/lib/site'

export function PrintMenu({ data }: { data: PublicRestaurant }) {
  const design = useMemo(
    () => normalizeDesign(data.menu_design, data.menu_theme),
    [data.menu_design, data.menu_theme],
  )
  const look = useMemo(() => resolveLook(design), [design])
  const [what, setWhat] = useState<'tent' | 'menu'>('tent')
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
      await downloadPdf([page.current], `${data.slug ?? 'menu'}-${what === 'tent' ? 'table-tents' : 'menu'}.pdf`, {
        split: what === 'menu',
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
          className="segmented"
          role="radiogroup"
          aria-label="What to download"
          style={{ minWidth: 240 }}
        >
          <span
            className="segmented-thumb"
            aria-hidden="true"
            style={{ transform: what === 'menu' ? 'translateX(100%)' : 'none' }}
          />
          <button
            type="button"
            role="radio"
            aria-checked={what === 'tent'}
            className={what === 'tent' ? 'segmented-active' : ''}
            onClick={() => setWhat('tent')}
          >
            Table tents
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={what === 'menu'}
            className={what === 'menu' ? 'segmented-active' : ''}
            onClick={() => setWhat('menu')}
          >
            Full menu
          </button>
        </div>
        <button type="button" className="primary !min-h-10" disabled={busy || (what === 'tent' && !qr)} onClick={save}>
          <Download size={18} /> {busy ? 'Making the PDF…' : 'Download PDF'}
        </button>
      </div>
      <p className="m-0 px-4 pt-4 text-center text-sm text-[#5F6E65]">
        {what === 'tent'
          ? 'Letter paper at 100%. Fold on the dashed line so both halves face out.'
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
