'use client'
// Round 152: a Crumbs web page (the table menu, the print page) opened inside the app as its own
// screen with a Back button, instead of a new tab. A new tab in the phone app has no way back.
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft } from 'lucide-react'
import { haptic } from '@/lib/motion'
import { isTopLayer, pushLayer } from '@/lib/layers'

export function PageFrame({
  src,
  title,
  back = 'Back',
  onClose,
}: {
  /** a Crumbs path; ?embed=1 is added so the page leaves out its own Back */
  src: string
  title: string
  back?: string
  onClose: () => void
}) {
  useEffect(() => {
    haptic('tap')
    const me = {}
    const release = pushLayer(me)
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && isTopLayer(me) && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      release()
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])
  const url = `${src}${src.includes('?') ? '&' : '?'}embed=1`
  return createPortal(
    <div className="page-frame" role="dialog" aria-modal="true" aria-label={title}>
      <header className="page-head !m-0">
        <button type="button" className="page-back" onClick={onClose}>
          <ChevronLeft size={22} aria-hidden="true" />
          <span>{back}</span>
        </button>
        <h2 className="page-title">{title}</h2>
        <span />
      </header>
      <iframe src={url} title={title} className="page-frame-body" />
    </div>,
    document.body,
  )
}
