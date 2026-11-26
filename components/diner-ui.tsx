'use client'
// Round 105: the diner side's building blocks, in the public restaurant page's look — white
// rounded cards with a serif title, and plain rows inside them instead of grids of boxed buttons.
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

/** A white card with a serif title (and an optional count or note beside it). */
export function DnCard({
  title,
  aside,
  children,
  className = '',
}: {
  title?: ReactNode
  aside?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`dn-card ${className}`}>
      {title && (
        <div className="dn-card-head">
          <h3 className="dn-card-title">{title}</h3>
          {aside && <span className="dn-card-aside">{aside}</span>}
        </div>
      )}
      {children}
    </section>
  )
}

/** One row in a card: a plain icon, a title and a line under it, then a chevron (or `right`). */
export function DnRow({
  icon,
  title,
  sub,
  right,
  onClick,
  label,
}: {
  icon?: ReactNode
  title: ReactNode
  sub?: ReactNode
  right?: ReactNode
  onClick?: () => void
  label?: string
}) {
  const inner = (
    <>
      {icon && (
        <span className="dn-row-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="dn-row-text">
        <span className="dn-row-title">{title}</span>
        {sub && <span className="dn-row-sub">{sub}</span>}
      </span>
      {right ?? (onClick && <ChevronRight size={18} className="dn-row-chev" aria-hidden="true" />)}
    </>
  )
  return onClick ? (
    <button type="button" className="dn-row" onClick={onClick} aria-label={label}>
      {inner}
    </button>
  ) : (
    <div className="dn-row">{inner}</div>
  )
}

/** A quiet number badge for a row (open votes and the like). */
export function DnBadge({ n }: { n: number }) {
  return <span className="dn-badge">{n}</span>
}
