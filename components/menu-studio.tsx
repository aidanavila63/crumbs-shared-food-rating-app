// O15 v2 (Round 99): the owner's "Look" studio for the table menu, with a live preview of their
// real menu. Only the look is chosen here; the menu itself comes from what the owner keeps in
// Crumbs. Round 104: the same calm style as the rest of the owner tools — one step open at a
// time (each says what's picked), lists instead of grids of boxed buttons, the preview on top on
// a phone and beside the steps on a computer.
'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import { FRAMES } from '@/lib/menu-art'
import {
  BACKGROUNDS, LAYOUTS, LOGO_POS, PAIRINGS, SCHEMES, STYLES,
  type MenuDesign, artColour, bgCss, frameById, normHex, pairingFont, resolveLook, seasonFor, styleById,
} from '@/lib/menu-design'
import { menuFont } from '@/lib/menu-fonts'
import { encodePreview } from '@/lib/table-menu-data'
import { MenuView, type MenuViewData } from './menu-view'
import { OsCheck, OsSegmented, OsSwitch, OsToggleRow } from './owner-ui'


function Swatch4({ colours, size = 18 }: { colours: string[]; size?: number }) {
  return (
    <span aria-hidden="true" className="grid flex-none grid-cols-2 overflow-hidden rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.12)]" style={{ width: size, height: size }}>
      {colours.map((c, i) => <span key={i} style={{ background: c }} />)}
    </span>
  )
}

/** Round 102: draws its child at a fixed size (a phone, a letter page) and shrinks it to fit the
 * room it's given. (CSS zoom with percentage widths lays out differently between browsers.) */
export function Scaled({ width, height, children }: { width: number; height: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setRoom(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const scale = room ? Math.min(1, room / width) : 0
  return (
    <div ref={ref} style={{ width: '100%', height: height * scale, overflow: 'hidden' }}>
      <div style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top left', visibility: scale ? 'visible' : 'hidden' }}>{children}</div>
    </div>
  )
}

export function MenuLookStudio({
  initial,
  data,
  today,
  saving,
  onSave,
  previewLink,
  onOpenLink,
  logoSlot,
  onDirtyChange,
}: {
  initial: MenuDesign
  /** the owner's real menu, for the preview */
  data: MenuViewData
  /** YYYY-MM-DD in Toronto, to preview this season's decoration */
  today: string
  saving?: boolean
  onSave: (d: MenuDesign) => void
  previewLink?: string
  /** Round 152: open the preview inside the app (with a Back) instead of a new tab */
  onOpenLink?: (href: string) => void
  /** the logo upload button (it lives on the restaurant page settings) */
  logoSlot?: React.ReactNode
  /** told when there are unsaved changes (the computer designer asks before closing) */
  onDirtyChange?: (dirty: boolean) => void
}) {
  const [d, setD] = useState<MenuDesign>(initial)
  const [group, setGroup] = useState<'cuisine' | 'shop'>(styleById(initial.style)?.group ?? 'cuisine')
  const [nightPreview, setNightPreview] = useState(false)
  const [bgTab, setBgTab] = useState<'frames' | 'patterns'>(initial.frame ? 'frames' : 'patterns')
  const [step, setStep] = useState<Step | null>('look')
  const set = (patch: Partial<MenuDesign>) => setD((x) => ({ ...x, ...patch }))
  const look = useMemo(() => resolveLook(d, { night: nightPreview }), [d, nightPreview])
  const style = styleById(d.style) ?? STYLES[0]
  const season = seasonFor(today, d)
  const dirty = JSON.stringify(d) !== JSON.stringify(initial)
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange])
  // Round 102: see it as the phone menu or as the printed page
  const [paper, setPaper] = useState(false)
  const t = look.theme
  const frame = d.frame ? frameById(d.frame) : null
  const fontName = d.font === 'style' ? (d.mode === 'style' ? `${style.label}’s own` : frame ? `${frame.label}’s own` : 'Classic serif') : PAIRINGS.find((p) => p[0] === d.font)?.[1] ?? 'Classic serif'
  const layoutName = LAYOUTS.find((l) => l[0] === look.layout)?.[1] ?? 'Classic'
  const colours = d.mode === 'style' ? [style.ways[d.way].P, style.ways[d.way].O, style.ways[d.way].S, style.ways[d.way].A] : [d.colours[0], d.colours[2], d.colours[1], d.colours[0]]

  const stepRow = (id: Step, title: string, value: React.ReactNode, body: React.ReactNode) => {
    const open = step === id
    return (
      <section className="os-cat">
        <button type="button" className="os-cat-head w-full" aria-expanded={open} onClick={() => setStep(open ? null : id)}>
          <span className="os-text">
            <span className="text-[1.03rem] font-semibold">{title}</span>
            <span className="os-sub flex items-center gap-1.5">{value}</span>
          </span>
          {open ? <ChevronUp size={19} className="text-muted-foreground" /> : <ChevronDown size={19} className="text-muted-foreground" />}
        </button>
        {open && <div className="flex flex-col gap-4 pb-5">{body}</div>}
      </section>
    )
  }
  const tile = (on: boolean) => ({ boxShadow: on ? '0 0 0 2.5px var(--card), 0 0 0 4.5px var(--primary)' : 'inset 0 0 0 1px rgba(0,0,0,0.08)' })

  const lookBody = (
    <>
      <OsSegmented label="Kind of look" value={d.mode}
        options={[['style', 'Ready-made'], ['custom', 'Build your own']]}
        onChange={(mode) => set(mode === 'style' ? { mode, font: 'style', layout: null } : { mode, font: d.font === 'style' ? 'classic' : d.font, layout: null })} />
      {d.mode === 'style' ? (
        <>
          <OsSegmented label="Kind of style" value={group} options={[['cuisine', 'Cuisines'], ['shop', 'Kinds of place']]} onChange={setGroup} />
          <div className="grid grid-cols-3 gap-x-2 gap-y-3 @md:grid-cols-4 @2xl:grid-cols-5" role="radiogroup" aria-label="Style">
            {STYLES.filter((s) => s.group === group).map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={d.style === s.id} onClick={() => set({ style: s.id, way: 0, layout: null, font: 'style' })}
                className="flex flex-col items-center gap-1.5 text-center text-[0.8rem] font-semibold leading-tight">
                <span aria-hidden="true" className="grid h-12 w-full grid-cols-4 overflow-hidden rounded-xl" style={tile(d.style === s.id)}>
                  {[s.ways[0].P, s.ways[0].S, s.ways[0].A, s.ways[0].O].map((c, i) => <span key={i} style={{ background: c }} />)}
                </span>
                <span className={d.style === s.id ? 'text-primary' : ''}>{s.label}</span>
              </button>
            ))}
          </div>
          <p className="os-note !m-0">{style.note}</p>
        </>
      ) : (
        <>
          <OsSegmented label="Kind of background" value={bgTab} options={[['frames', 'Full designs'], ['patterns', 'Patterns']]} onChange={setBgTab} />
          {bgTab === 'frames' ? (
            <>
              <div className="grid grid-cols-3 gap-x-2 gap-y-3 @md:grid-cols-4" role="radiogroup" aria-label="Full design">
                <button type="button" role="radio" aria-checked={!d.frame} onClick={() => set({ frame: null })} className="flex flex-col items-center gap-1.5 text-[0.8rem] font-semibold">
                  <span aria-hidden="true" className="flex h-20 w-full items-center justify-center rounded-xl text-muted-foreground" style={{ background: bgCss(d.bg, ...d.colours), ...tile(!d.frame) }}>None</span>
                  No frame
                </button>
                {FRAMES.map((f) => {
                  const [P, S, A] = d.colours
                  const C = { P, S, A, O: A, O2: P, X: A, Y: P, G: P, ink: P, neon: false }
                  const thumb = f.corner ?? f.crest ?? f.top ?? f.bottom ?? f.side
                  return (
                    <button key={f.id} type="button" role="radio" aria-checked={d.frame === f.id} onClick={() => set({ frame: f.id })} className="flex flex-col items-center gap-1.5 text-center text-[0.8rem] font-semibold">
                      <span aria-hidden="true" className="relative block h-20 w-full overflow-hidden rounded-xl" style={{ background: S, ...tile(d.frame === f.id) }}>
                        <span className="absolute inset-1.5 rounded-[6px]" style={{ border: `1px solid ${P}` }} />
                        {thumb && (
                          <svg viewBox={typeof thumb.v === 'number' ? `0 0 ${thumb.v} ${thumb.v}` : thumb.v} className="absolute left-1 top-1 h-[70%] w-[70%]" preserveAspectRatio="xMinYMin meet">
                            {thumb.p.map((p, i) => <path key={i} d={p.d} fill={artColour(p.f, C)} stroke={artColour(p.s, C)} strokeWidth={p.w || 0} opacity={p.o ?? 1} fillRule={p.r === 'evenodd' ? 'evenodd' : 'nonzero'} />)}
                          </svg>
                        )}
                      </span>
                      <span className={d.frame === f.id ? 'text-primary' : ''}>{f.label}</span>
                    </button>
                  )
                })}
              </div>
              {frame && (
                <button type="button" className="os-link self-start" onClick={() => set({ colours: frame.scheme, font: 'style' })}>Use the colours and fonts it was drawn with</button>
              )}
            </>
          ) : (
            <div className="grid grid-cols-4 gap-x-2 gap-y-3 @md:grid-cols-6" role="radiogroup" aria-label="Pattern">
              {BACKGROUNDS.map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={d.bg === id} onClick={() => set({ bg: id })} className="flex flex-col items-center gap-1.5 text-[0.8rem] font-semibold">
                  <span aria-hidden="true" className="h-11 w-full rounded-xl" style={{ background: bgCss(id, ...d.colours), ...tile(d.bg === id) }} />
                  <span className={d.bg === id ? 'text-primary' : ''}>{label}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
  const coloursBody =
    d.mode === 'style' ? (
      <div className="os-list" role="radiogroup" aria-label="Colours">
        {style.ways.map((w, i) => (
          <label key={w.name} className={`os-check ${d.way === i ? 'on' : ''}`}>
            <input type="radio" name="colourway" checked={d.way === i} onChange={() => set({ way: i })} />
            <Swatch4 colours={[w.P, w.O, w.S, w.A]} size={26} />
            <span className="os-text"><span className="os-title">{w.name}</span></span>
            <span className="os-box os-round" aria-hidden="true">{d.way === i && <span className="size-2.5 rounded-full bg-white" />}</span>
          </label>
        ))}
      </div>
    ) : (
      <>
        <div className="os-list">
          {(['Primary', 'Secondary', 'Accent'] as const).map((label, i) => (
            <label key={label} className="os-row cursor-pointer">
              <span className="os-text">
                <span className="os-title">{label}</span>
                <span className="os-sub">{['Headings, bars, header', 'The background', 'Prices, lines, highlights'][i]}</span>
              </span>
              <span className="text-xs font-semibold tabular-nums text-muted-foreground">{d.colours[i]}</span>
              <input type="color" aria-label={`${label} colour`} value={d.colours[i]} onChange={(e) => {
                const v = normHex(e.target.value)
                if (v) { const c = [...d.colours] as MenuDesign['colours']; c[i] = v; set({ colours: c }) }
              }} className="h-9 w-10 cursor-pointer rounded-full border-0 bg-transparent p-0" />
            </label>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <span className="os-field-label">Or start from a set</span>
          <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
            {SCHEMES.map(([name, a, b, c]) => {
              const on = d.colours[0] === a && d.colours[1] === b && d.colours[2] === c
              return (
                <button key={name} type="button" aria-pressed={on} onClick={() => set({ colours: [a, b, c] })} className="flex w-16 shrink-0 flex-col items-center gap-1 text-center text-[0.72rem] font-semibold leading-tight">
                  <span aria-hidden="true" className="grid size-11 grid-cols-2 overflow-hidden rounded-full" style={tile(on)}>
                    {[a, c, b, a].map((x, i) => <span key={i} style={{ background: x }} />)}
                  </span>
                  <span className={on ? 'text-primary' : ''}>{name}</span>
                </button>
              )
            })}
          </div>
        </div>
      </>
    )
  const fontOptions: [MenuDesign['font'], string, React.CSSProperties][] = [
    ...(d.mode === 'style' ? [['style', `${style.label}’s own`, { fontFamily: menuFont(style.font.hf) }] as [MenuDesign['font'], string, React.CSSProperties]] : []),
    ...(d.mode === 'custom' && frame ? [['style', `${frame.label}’s own`, { fontFamily: menuFont(pairingFont(frame.font ?? 'classic')?.hf ?? 'playfair') }] as [MenuDesign['font'], string, React.CSSProperties]] : []),
    ...PAIRINGS.map((p) => [p[0], p[1], { fontFamily: menuFont(p[2]), fontWeight: Number(p[4]), textTransform: p[6] as React.CSSProperties['textTransform'] }] as [MenuDesign['font'], string, React.CSSProperties]),
  ]
  const fontsBody = (
    <div className="os-list" role="radiogroup" aria-label="Fonts">
      {fontOptions.map(([id, label, css]) => (
        <label key={`${id}-${label}`} className={`os-check ${d.font === id ? 'on' : ''}`}>
          <input type="radio" name="font" checked={d.font === id} onChange={() => set({ font: id })} />
          <span aria-hidden="true" className="w-[5.5rem] shrink-0 truncate text-[1.35rem] leading-none" style={css}>Menu</span>
          <span className="os-text"><span className="os-title">{label}</span></span>
          <span className="os-box os-round" aria-hidden="true">{d.font === id && <span className="size-2.5 rounded-full bg-white" />}</span>
        </label>
      ))}
    </div>
  )
  const layoutBody = (
    <div className="os-list" role="radiogroup" aria-label="Layout">
      {LAYOUTS.map(([id, label, note]) => (
        <OsCheck key={id} round label={label} sub={note} checked={look.layout === id} onChange={() => set({ layout: id })} />
      ))}
    </div>
  )
  const logoBody = (
    <>
      {logoSlot}
      <div className="os-list" role="radiogroup" aria-label="Where your logo goes">
        {LOGO_POS.map(([k, label]) => <OsCheck key={k} round label={label} checked={d.logo === k} onChange={() => set({ logo: k })} />)}
        <OsToggleRow title="White plate behind the logo" sub="For a logo that’s hard to see on your colours" on={d.plate} onChange={(v) => set({ plate: v })} />
      </div>
    </>
  )

  const actions = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <button type="button" className="os-pill-btn !min-h-10 !px-5" disabled={!dirty || saving} onClick={() => onSave(d)}>
        {saving ? 'Saving…' : dirty ? 'Save look' : 'Saved'}
      </button>
      {dirty && <button type="button" className="os-link !text-muted-foreground" onClick={() => setD(initial)}>Undo changes</button>}
      {previewLink && (
        // Round 101: unsaved changes open as a preview of this look (diners still see the saved one)
        onOpenLink ? (
          <button type="button" className="os-link" onClick={() => onOpenLink(dirty ? `${previewLink}?preview=${encodePreview(d)}` : previewLink)}>
            {dirty ? 'Preview on your menu' : 'See what diners see'}
          </button>
        ) : (
          <a className="os-link" href={dirty ? `${previewLink}?preview=${encodePreview(d)}` : previewLink} target="_blank" rel="noopener noreferrer">
            {dirty ? 'Preview on your menu' : 'See what diners see'}
          </a>
        )
      )}
    </div>
  )

  return (
    // Round 102: lays itself out by the room it has (container queries), not the screen size, so it
    // works in a phone page and in the full-screen designer on a computer
    <div className="os-shell !gap-0 !pb-0 @container">
      <div className="grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_400px] @3xl:items-start @6xl:grid-cols-[minmax(0,1fr)_480px]">
        <div className="flex min-w-0 flex-col gap-3">
          {actions}
          <div className="os-list">
            {stepRow('look', 'Look', d.mode === 'style' ? style.label : frame ? frame.label : `${BACKGROUNDS.find((b) => b[0] === d.bg)?.[1] ?? 'Plain'} background`, lookBody)}
            {stepRow('colours', 'Colours', <><Swatch4 colours={colours} size={14} />{d.mode === 'style' ? style.ways[d.way].name : SCHEMES.find(([, a, b, c]) => d.colours[0] === a && d.colours[1] === b && d.colours[2] === c)?.[0] ?? 'Your own'}</>, coloursBody)}
            {stepRow('fonts', 'Fonts', fontName, fontsBody)}
            {stepRow('layout', 'Layout', layoutName, layoutBody)}
            {stepRow('logo', 'Logo', LOGO_POS.find(([k]) => k === d.logo)?.[1] ?? 'Top', logoBody)}
          </div>
          <p className="os-note">Each category’s own look (sizes in columns, colour swatches…) is set in Menu → Category settings.</p>
        </div>

        {/* preview: on top on a phone, beside the steps on a computer */}
        <div className="order-first flex flex-col gap-2 @3xl:sticky @3xl:top-4 @3xl:order-none">
          <div className="flex items-center gap-3">
            <div className="w-48"><OsSegmented label="Preview as" value={paper ? 'paper' : 'phone'} options={[['phone', 'Phone'], ['paper', 'Paper']]} onChange={(v) => setPaper(v === 'paper')} /></div>
            {d.night && (
              <span className="ml-auto flex items-center gap-2 text-sm font-semibold">
                Night
                <OsSwitch on={nightPreview} onChange={setNightPreview} label="Preview night mode" />
              </span>
            )}
          </div>
          {paper ? (
            // the printed menu: a letter page (8.5 × 11 in), drawn to fit
            <div className="overflow-hidden rounded-md bg-white shadow-lg ring-1 ring-black/10">
              <Scaled width={816} height={1056}>
                <MenuView data={data} design={d} look={look} season={season} wide height="1056px" />
              </Scaled>
            </div>
          ) : (
            <div className="overflow-hidden rounded-[28px] border-[8px] border-[#1C1C1E] shadow-lg">
              <MenuView data={data} design={d} look={look} season={season} height="min(640px, 46dvh)" />
            </div>
          )}
          <p className="os-note flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-1 font-semibold text-[#1E6B3C] dark:text-[#7BD49B]"><Check size={13} aria-hidden="true" />Easy to read</span>
            <span>Dishes {t.crText.toFixed(1)}:1 · headings {t.crHead.toFixed(1)}:1 · prices {t.crPrice.toFixed(1)}:1{t.headChanged || t.priceChanged ? ' · a shade was adjusted so it reads well' : ''}</span>
          </p>
        </div>
      </div>
    </div>
  )
}

type Step = 'look' | 'colours' | 'fonts' | 'layout' | 'logo'
