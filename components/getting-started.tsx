'use client'
// Round 112: "Getting started" at the top of Places (approved on the diner canvas). Replaces the
// old welcome card: add a place, invite your people, log a visit, put Crumbs on your home screen.
// Each step ticks itself off; the card goes once everything is done or you tap Hide.
import { useState } from 'react'
import { Check } from 'lucide-react'
import { toast } from 'sonner'
import type { Group, Place } from '@/hooks/use-crumbs-data'
import { gettingStarted } from '@/lib/getting-started'
import { invitePath } from '@/lib/invite'

const HOME_KEY = 'crumbs-home-screen'
const hideKey = (groupId: string) => `crumbs-getting-started-hidden:${groupId}`

function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {}
}

/** Opened from the home screen now, or ever on this device. */
function homeScreenNow() {
  if (typeof window === 'undefined') return false
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true
  if (standalone) write(HOME_KEY, '1')
  return standalone || read(HOME_KEY) === '1'
}

export function GettingStarted({
  group,
  places,
  members,
  onAdd,
  onLog,
  onImport,
}: {
  group: Group
  places: Place[]
  members: number
  onAdd: () => void
  onLog: () => void
  /** #369 (Round 142): bring in saved places from Google Maps */
  onImport?: () => void
}) {
  const [hidden, setHidden] = useState(() => typeof window !== 'undefined' && read(hideKey(group.id)) === '1')
  const [homeScreen] = useState(homeScreenNow)
  const [tips, setTips] = useState(false)
  const visits = places.reduce((sum, place) => sum + (place.place_visits?.length ?? 0), 0)
  const start = gettingStarted({
    personal: !!group.is_personal,
    places: places.length,
    members,
    visits,
    homeScreen,
  })
  if (hidden || start.finished) return null

  async function share() {
    const url = `${location.origin}${invitePath(group.join_code)}`
    const text = `Join ${group.name} on Crumbs`
    try {
      if (navigator.share) return await navigator.share({ title: text, text, url })
      await navigator.clipboard.writeText(url)
      toast.success('Invite link copied')
    } catch (error: any) {
      if (error?.name !== 'AbortError') toast(`Code: ${group.join_code}`)
    }
  }

  const button = (label: string, onClick: () => void, primary = false) => (
    <button className={`${primary ? 'primary' : 'secondary'} start-step-button`} onClick={onClick}>
      {label}
    </button>
  )
  const rows = {
    place: {
      title: 'Add your first place',
      sub: onImport ? 'Search, tap the map, or bring in your saved places from Google Maps.' : 'Search, tap the map, or bring in a saved list from your maps app.',
      action: onImport ? (
        <span className="flex flex-col gap-1.5">
          {button('Add', onAdd, true)}
          {button('Import', onImport)}
        </span>
      ) : (
        button('Add', onAdd, true)
      ),
    },
    invite: {
      title: 'Invite your people',
      sub: (
        <>
          Send code <strong className="tracking-widest text-foreground">{group.join_code}</strong>, the
          link or the QR code.
        </>
      ),
      action: button('Share', share),
    },
    visit: {
      title: 'Log a visit and rate it',
      sub: 'Tap + after you eat. Everyone’s scores stay hidden till they rate.',
      action: places.length ? button('Log', onLog) : null,
    },
    home: {
      title: 'Put Crumbs on your home screen',
      sub: tips
        ? 'Open Crumbs in your phone’s browser, tap Share (or the ⋮ menu), then Add to Home Screen. Sign in inside the installed app, since email links open in the browser.'
        : 'Then it opens like an app.',
      action: button(tips ? 'Got it' : 'How', () => setTips((value) => !value)),
    },
  }
  return (
    <section className="start-card" aria-label="Getting started">
      <div className="flex items-center gap-3">
        <span className="text-2xl" aria-hidden="true">
          👋
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-serif text-xl">Getting started</span>
          <span className="block text-sm text-muted-foreground">
            {start.done} of {start.total} done
          </span>
        </span>
        <button
          className="text-sm font-bold text-muted-foreground"
          onClick={() => {
            write(hideKey(group.id), '1')
            setHidden(true)
          }}
        >
          Hide
        </button>
      </div>
      <span className="start-bar" aria-hidden="true">
        <span style={{ width: `${Math.max(4, (start.done / start.total) * 100)}%` }} />
      </span>
      <ol className="start-steps">
        {start.steps.map((step, index) => {
          const row = rows[step.id]
          return (
            <li key={step.id} className={step.done ? 'start-done' : ''}>
              <span className="start-dot" aria-hidden="true">
                {step.done ? <Check size={16} strokeWidth={3} /> : index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="start-title">
                  {row.title}
                  {step.done && <span className="sr-only"> (done)</span>}
                </span>
                <span className="block text-sm leading-5 text-muted-foreground">{row.sub}</span>
              </span>
              {!step.done && row.action}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** No places yet, or the filters hid them all. */
export function EmptyMap({ hasPlaces }: { hasPlaces: boolean }) {
  if (hasPlaces)
    return (
      <div className="empty">
        <p className="font-serif text-xl font-bold">Nothing matches</p>
        <p className="mt-2 text-sm text-muted-foreground">Try a different search or filter.</p>
      </div>
    )
  return (
    <div className="start-empty">
      <span className="text-3xl" aria-hidden="true">
        🍽️
      </span>
      <span className="font-serif text-xl">Your map is empty</span>
      <span className="text-sm text-muted-foreground">Places you add show up here as photo cards.</span>
    </div>
  )
}
