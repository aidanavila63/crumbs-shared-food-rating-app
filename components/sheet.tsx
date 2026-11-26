'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, X } from 'lucide-react'
import { haptic, motionAllowed } from '@/lib/motion'
import { isTopLayer, pushLayer } from '@/lib/layers'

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
        {!page && <div className="sheet-handle" aria-hidden="true" />}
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
