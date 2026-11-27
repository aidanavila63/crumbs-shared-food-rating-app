'use client'
// #333 (Round 125): while Wrapped is open, a card at the top of Places opens it. ✕ hides it for
// this Wrapped (the year, or the first half) on this phone.
import { useState } from 'react'
import { X } from 'lucide-react'
import type { Place } from '@/hooks/use-crumbs-data'
import { wrappedYears } from '@/lib/wrapped'
import { wrappedCard } from '@/lib/season'

const KEY = 'crumbs-wrapped-card'

export function WrappedCard({ places, onOpen }: { places: Place[]; onOpen: () => void }) {
  const card = wrappedCard(wrappedYears(places))
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(KEY)
    } catch {
      return null
    }
  })
  if (!card || hidden === card.key) return null
  return (
    <div className="surface wrap-teaser wrap-card">
      <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={onOpen}>
        <span className="text-3xl" aria-hidden="true">
          🎁
        </span>
        <span className="min-w-0">
          <span className="block font-serif text-2xl font-bold">{card.title}</span>
          <span className="block text-sm opacity-90">Wrapped is ready. Tap to watch it.</span>
        </span>
      </button>
      <button
        className="wrap-card-x"
        aria-label="Hide"
        onClick={() => {
          try {
            localStorage.setItem(KEY, card.key)
          } catch {}
          setHidden(card.key)
        }}
      >
        <X size={16} />
      </button>
    </div>
  )
}
