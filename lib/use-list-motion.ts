'use client'
// Round 167: when a list changes (a new place, a filter, someone's rating moving a row), rows glide to
// their new spot and new ones fade in, instead of jumping. Only transform and opacity move, so it
// stays smooth on a phone, and nothing runs when animations are off.
import { useLayoutEffect, useRef } from 'react'
import { motionAllowed } from './motion.ts'

type Spot = { x: number; y: number }
/** Long lists just change: moving hundreds of rows at once isn't clearer. */
const MOST = 60
const FAR = 700

/** What a row should do. Pure: tests/round167.test.ts */
export function rowMove(before: Spot | undefined, now: Spot): 'enter' | 'stay' | { x: number; y: number } {
  if (!before) return 'enter'
  const x = before.x - now.x
  const y = before.y - now.y
  if (Math.abs(x) < 1 && Math.abs(y) < 1) return 'stay'
  return Math.abs(y) > FAR ? 'enter' : { x, y }
}

/** Put the ref on the list; `ids` says what's in it, in order. */
export function useListMotion<T extends HTMLElement>(ids: string) {
  const ref = useRef<T>(null)
  const spots = useRef<WeakMap<Element, Spot> | null>(null)
  useLayoutEffect(() => {
    const list = ref.current
    if (!list) return
    const rows = [...list.children]
    const from = list.getBoundingClientRect()
    const before = spots.current
    const after = new WeakMap<Element, Spot>()
    const moves = rows.map((row) => {
      const box = row.getBoundingClientRect()
      const now = { x: box.left - from.left, y: box.top - from.top }
      after.set(row, now)
      return rowMove(before?.get(row), now)
    })
    spots.current = after
    // the first time, the page's own opening animation is enough
    if (!before || rows.length > MOST || !motionAllowed()) return
    rows.forEach((row, i) => {
      const move = moves[i]
      if (move === 'stay') return
      row.animate?.(
        move === 'enter'
          ? [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }]
          : [{ transform: `translate(${move.x}px, ${move.y}px)` }, { transform: 'none' }],
        { duration: move === 'enter' ? 260 : 320, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      )
    })
  }, [ids])
  return ref
}
