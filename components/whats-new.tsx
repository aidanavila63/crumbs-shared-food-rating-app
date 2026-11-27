'use client'
// U19 (Round 87): a "What's new" card after an update, once per batch. Bump WHATS_NEW.id and the
// lines whenever there's something worth telling people about.
import { useState, useSyncExternalStore } from 'react'
import { Sparkles, X } from 'lucide-react'

export const WHATS_NEW = {
  id: '2026-11-r120',
  lines: [
    'A fresh look: a warm off-white page, big titles, and a tab bar that floats',
    'Want to try is a row of photo cards; places you’ve been show “4.5 /5” with a round photo',
    'A place opens on a big photo with its name over it, round buttons (Menu where Share was; Share is under More) and your group’s scores as tiles',
    'Lists show a few photos from the places in them',
    'Tonight? is a big photo card; Decide together, the group feed, Memories, Log a visit, the map and recipes all show photos too',
    'Home cooking: search with a + to add a meal, Surprise me and Shopping list, Want to cook as photo cards',
    'Your profile pages (Achievements, Passport, Stats, Settings) open with a back button, and badges are a tidy list now',
    'One + button to log a visit, add a place or a home meal; Decide’s tools open as their own pages',
    'Toronto places show their latest health inspection from Toronto Public Health (under Hours & info)',
    'Places without a photo show a food emoji, and a place with no photo has an Add a photo button',
    'Dark mode looks right in the new design',
    'New welcome, sign-in and first-run screens, and a Getting started card on Places for new groups',
    'Shared restaurant pages and public profiles match the rest of the app',
    'Wrapped has a new look for this year',
    'Settings › Accessibility: text size, bold text, higher contrast, solid backgrounds and underlined links',
  ],
}

const KEY = 'crumbs-whats-new'
const subscribe = () => () => {}
function readSeen() {
  try {
    return localStorage.getItem(KEY) === WHATS_NEW.id
  } catch {
    return true
  }
}

export function WhatsNew() {
  // The server can't see this phone's storage, so it draws nothing; the phone then checks.
  const stored = useSyncExternalStore(subscribe, readSeen, () => true)
  const [closed, setClosed] = useState(false)
  const seen = stored || closed
  if (seen) return null
  return (
    <div className="surface rise-panel flex flex-col gap-2" role="status">
      <div className="flex items-center justify-between gap-2">
        <h2 className="card-heading flex items-center gap-2">
          <Sparkles size={18} className="text-primary" aria-hidden="true" /> What’s new
        </h2>
        <button
          className="icon-btn"
          aria-label="Got it"
          onClick={() => {
            try {
              localStorage.setItem(KEY, WHATS_NEW.id)
            } catch {}
            setClosed(true)
          }}
        >
          <X size={16} />
        </button>
      </div>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
        {WHATS_NEW.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  )
}
