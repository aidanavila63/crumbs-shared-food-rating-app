'use client'
// Round 103: the owner tools' building blocks — settings-style rows, groups, switches, checkboxes,
// a sliding choice, and the header of a page you open from the list. Styles: .os-* in polish.css.
// Instead of grids of boxed buttons: one row opens a list, a few choices slide, several are ticked.
import { useSyncExternalStore } from 'react'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { haptic } from '@/lib/motion'

/** Is the window at least this wide (a computer)? Follows resizing. */
export function useWide(query = '(min-width: 1024px)'): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

export function OsGroup({ label, note, children }: { label?: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="os-group">
      {label && <h3 className="os-label">{label}</h3>}
      <div className="os-list">{children}</div>
      {note && <p className="os-note">{note}</p>}
    </section>
  )
}

/** A row: icon, title, a quiet line under it, and a chevron (or whatever goes on the right). */
export function OsRow({
  icon,
  title,
  sub,
  right,
  onClick,
  href,
  current,
  danger,
}: {
  icon?: React.ReactNode
  title: React.ReactNode
  sub?: React.ReactNode
  right?: React.ReactNode
  onClick?: () => void
  href?: string
  current?: boolean
  danger?: boolean
}) {
  const inner = (
    <>
      {icon && <span className="os-icon" aria-hidden="true">{icon}</span>}
      <span className="os-text">
        <span className={`os-title ${danger ? 'os-danger' : ''}`}>{title}</span>
        {sub && <span className="os-sub">{sub}</span>}
      </span>
      {right !== undefined ? right : (onClick || href) && <ChevronRight size={17} className="os-chev" aria-hidden="true" />}
    </>
  )
  if (href)
    return (
      <a className="os-row" href={href} target="_blank" rel="noopener noreferrer">
        {inner}
      </a>
    )
  if (onClick)
    return (
      <button type="button" className={`os-row ${current ? 'os-current' : ''}`} aria-current={current ? 'page' : undefined} onClick={() => { haptic('tap'); onClick() }}>
        {inner}
      </button>
    )
  return <div className="os-row">{inner}</div>
}

/** The value shown on the right of a row that opens a list: "Popular ›". */
export const OsValue = ({ children }: { children: React.ReactNode }) => (
  <span className="os-value">
    {children}
    <ChevronRight size={17} className="os-chev" aria-hidden="true" />
  </span>
)

export function OsSwitch({ on, onChange, label, disabled }: { on: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      className={`os-switch ${on ? 'on' : ''}`}
      onClick={(e) => {
        e.stopPropagation()
        haptic('tap')
        onChange(!on)
      }}
    >
      <span />
    </button>
  )
}

/** A row with a switch on the right (the whole row toggles it). */
export function OsToggleRow({ icon, title, sub, on, onChange, disabled }: { icon?: React.ReactNode; title: string; sub?: React.ReactNode; on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <div className="os-row">
      {icon && <span className="os-icon" aria-hidden="true">{icon}</span>}
      <span className="os-text">
        <span className="os-title">{title}</span>
        {sub && <span className="os-sub">{sub}</span>}
      </span>
      <OsSwitch on={on} onChange={onChange} label={title} disabled={disabled} />
    </div>
  )
}

/** A real checkbox drawn as a rounded square (round = a checkmark circle, for picking from a list). */
export function OsCheck({ checked, onChange, label, sub, round, dot }: { checked: boolean; onChange: (v: boolean) => void; label: React.ReactNode; sub?: React.ReactNode; round?: boolean; dot?: string }) {
  return (
    <label className={`os-check ${checked ? 'on' : ''}`}>
      <input type="checkbox" checked={checked} onChange={(e) => { haptic('tap'); onChange(e.target.checked) }} />
      {dot && <span className="os-dot" style={{ background: dot }} aria-hidden="true" />}
      {!round && <span className="os-box" aria-hidden="true">{checked && <Check size={14} strokeWidth={3.2} />}</span>}
      <span className="os-text">
        <span className="os-title">{label}</span>
        {sub && <span className="os-sub">{sub}</span>}
      </span>
      {round && <span className="os-box os-round" aria-hidden="true">{checked && <Check size={13} strokeWidth={3.2} />}</span>}
    </label>
  )
}

/** A few choices in one sliding control (None / Mild / Medium / Hot). */
export function OsSegmented<T extends string | number>({ options, value, onChange, label }: { options: [T, string][]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="os-seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => { haptic('tap'); onChange(v) }}>
          {text}
        </button>
      ))}
    </div>
  )
}

/** The top of a page opened from the list: ‹ back, its title, and an action on the right. */
export function OsPageHead({ back, onBack, title, action }: { back?: string; onBack?: () => void; title: string; action?: React.ReactNode }) {
  return (
    <header className="os-head">
      {onBack ? (
        <button type="button" className="os-back" onClick={() => { haptic('tap'); onBack() }}>
          <ChevronLeft size={22} aria-hidden="true" />
          <span>{back ?? 'Back'}</span>
        </button>
      ) : (
        <span />
      )}
      <h2 className="os-page-title">{title}</h2>
      <span className="os-head-action">{action}</span>
    </header>
  )
}

/** A field with its label above it. */
export function OsField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="os-field">
      <span className="os-field-label">{label}</span>
      {children}
    </label>
  )
}
