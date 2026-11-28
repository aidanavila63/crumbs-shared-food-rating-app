'use client'
// Round 152: on a shared page (a restaurant, a profile) opened from inside Crumbs, the top-right
// button goes back to where you were. Opened from a link outside Crumbs, it opens Crumbs.
import { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { cameFromCrumbs } from '@/lib/back'

const noop = () => () => {}

export function BackOrOpen() {
  const back = useSyncExternalStore(noop, cameFromCrumbs, () => false)
  if (back)
    return (
      <button type="button" className="onboard-pill" onClick={() => window.history.back()}>
        <ChevronLeft size={16} aria-hidden="true" /> Back
      </button>
    )
  return (
    <Link href="/" className="onboard-pill">
      Open Crumbs
    </Link>
  )
}
