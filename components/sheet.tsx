'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, X } from 'lucide-react'
import { haptic, motionAllowed } from '@/lib/motion'
import { isTopLayer, pushLayer } from '@/lib/layers'

/** Not far enough to close: slide back up. */
function letGo(sheet: HTMLElement) {
  const from = sheet.style.transform
  sheet.style.transform = ''
  if (from && motionAllowed())
    sheet.animate?.([{ transform: from }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' })
}

/**
 * Accessible bottom sheet: dialog semantics, Escape to close (top layer only), scroll lock,
 * focus restore. Closing with ✕, the backdrop or Escape slides it away first.
 */
export function Sheet({
  label,
  onClose,
  page = false,
  children,
}: {
  label: string
  onClose: () => void
  /** Round 105: a full page on a phone, a panel down the right side on a computer (the list
   *  beside it stays usable). */
  page?: boolean
  children: React.ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const [closing, setClosing] = useState(false)
  const done = useRef(false)
  // Round 167: pull the sheet down by its handle to close it
  const drag = useRef<{ y: number; at: number } | null>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  const close = useCallback(() => {
    if (done.current) return
    done.current = true
    haptic('tap')
    if (!motionAllowed()) return onCloseRef.current()
    setClosing(true)
    setTimeout(() => onCloseRef.current(), 200)
  }, [])
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const me = {}
    const release = pushLayer(me)
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && isTopLayer(me) && close()
    window.addEventListener('keydown', onKey)
    return () => {
      release()
      window.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [close])
  return (
    <div
      className={`sheet-backdrop ${page ? 'sheet-page-backdrop' : ''} ${closing ? 'sheet-closing' : ''}`}
      onPointerDown={(event) => event.target === event.currentTarget && close()}
    >
      <section
        ref={ref}
        className={`sheet ${page ? 'sheet-page' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        {!page && (
          <div
            className="sheet-grip"
            aria-hidden="true"
            onPointerDown={(event) => {
              drag.current = { y: event.clientY, at: event.timeStamp }
              event.currentTarget.setPointerCapture(event.pointerId)
            }}
            onPointerMove={(event) => {
              const from = drag.current
              if (from && ref.current) ref.current.style.transform = `translateY(${Math.max(0, event.clientY - from.y)}px)`
            }}
            onPointerUp={(event) => {
              const from = drag.current
              const sheet = ref.current
              drag.current = null
              if (!from || !sheet) return
              const down = event.clientY - from.y
              if (down > 110 || (down > 24 && down / Math.max(1, event.timeStamp - from.at) > 0.5)) {
                sheet.style.setProperty('--drop', '100%')
                return close()
              }
              letGo(sheet)
            }}
            onPointerCancel={() => {
              drag.current = null
              if (ref.current) letGo(ref.current)
            }}
          >
            <span className="sheet-handle" />
          </div>
        )}
        {/* Round 106: a page has "‹ Back" at the top on a phone, like the owner tools' pages */}
        {page && (
          <header className="page-head sheet-page-head">
            <button type="button" className="page-back" onClick={close}>
              <ChevronLeft size={22} aria-hidden="true" />
              <span>Back</span>
            </button>
          </header>
        )}
        {children}
      </section>
      {/* Always there, wherever you've scrolled to (outside the sheet so it never scrolls away). */}
      <button
        type="button"
        className={`overlay-close sheet-close ${page ? 'sheet-page-close' : ''}`}
        aria-label={`Close ${label}`}
        onClick={close}
      >
        <X size={26} strokeWidth={2.5} />
      </button>
    </div>
  )
}
