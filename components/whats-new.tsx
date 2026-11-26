'use client'
// U19 (Round 87): a "What's new" card after an update, once per batch. Bump WHATS_NEW.id and the
// lines whenever there's something worth telling people about.
import { useState, useSyncExternalStore } from 'react'
import { Sparkles, X } from 'lucide-react'

export const WHATS_NEW = {
  id: '2026-11-r106',
  lines: [
    'One + button: log a visit, add a place or a home meal',
    'Your places split into Want to try and Been, with quick All · Been · Want to try · Pinned',
    'A place opens as its own page: tap Your group, At a glance, Menu, Photos or Hours to open them',
    'Sliding switches for Places / Lists / Home and the other tabs; Decide’s tools open as their own pages',
    'Decide is simpler: rows instead of a grid of buttons',
    'On a computer: a sidebar, and a place opens beside your list',
    'Restaurant owners: a cleaner owner area, menus with their own days and seasons, a calmer look designer',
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
