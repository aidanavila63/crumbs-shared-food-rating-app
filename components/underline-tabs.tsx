'use client'
// Round 83 (D3/D4/D5): underline tabs — plain words with a line under the one you're on.
import { useLayoutEffect, useRef, useState } from 'react'
import { haptic } from '@/lib/motion'

export function UnderlineTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  className = '',
  seg = false,
}: {
  tabs: { id: T; label: string; count?: number }[]
  value: T
  onChange: (id: T) => void
  label: string
  className?: string
  /** Round 106: the owner tools' sliding switch — a pill that slides behind the picked one */
  seg?: boolean
}) {
  const row = useRef<HTMLDivElement>(null)
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null)
  useLayoutEffect(() => {
    const measure = () => {
      const el = row.current?.querySelector<HTMLElement>('[aria-selected="true"]')
      if (el) setBar({ left: el.offsetLeft, width: el.offsetWidth })
    }
    measure()
    // Round 106: follow the row's width (a place panel opening beside it on a computer)
    if (!row.current || typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(measure)
    watch.observe(row.current)
    return () => watch.disconnect()
  }, [value, tabs.length, seg])
  return (
    <div ref={row} className={`${seg ? 'utabs seg-tabs' : 'utabs'} ${className}`} role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          className={value === t.id ? 'utab utab-on' : 'utab'}
          onClick={() => {
            if (t.id === value) return
            haptic('tap')
            onChange(t.id)
          }}
        >
          {t.label}
          {t.count !== undefined && <span className="utab-count">{t.count}</span>}
        </button>
      ))}
      {bar && (
        <span
          className="utab-bar"
          style={{ transform: `translateX(${bar.left}px)`, width: bar.width }}
          aria-hidden="true"
        />
      )}
    </div>
  )
}
