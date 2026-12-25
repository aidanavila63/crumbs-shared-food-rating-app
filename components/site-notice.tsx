'use client'
// Round 77: the line Admin can show everyone (third pass #16), "Crumbs is read-only" while the
// pause is on, and "Update ready. Tap to refresh" when a newer version is live (#5). Looks again
// when Crumbs comes back to the screen (at most every few minutes).
import { useEffect, useState } from 'react'
import { haptic } from '@/lib/motion'
import { updateAction } from '@/lib/update-policy'
import { reloading } from '@/lib/restarts'

const LOOK_EVERY = 5 * 60_000
// Round 165 (Aidan: the whole app reloads while he's using it): a newer version may reload the app by
// itself only while it is still opening (lib/update-policy.ts). After that Crumbs only shows the
// button; the next open uses the new version by itself.
const AUTO_KEY = 'crumbs-auto-update'
const SAVED_KEY = 'crumbs-saved-build'

/** Refresh to the newest version, waiting for the network (not the saved copy; see sw.js). */
export function refreshToNewest() {
  reloading('update')
  try {
    sessionStorage.setItem(AUTO_KEY, String(Date.now()))
  } catch {}
  window.location.replace('/?update=1')
}

/** How long since this phone last reloaded for an update (0 when that can't be kept: never reload). */
function sinceAuto() {
  try {
    return Date.now() - Number(sessionStorage.getItem(AUTO_KEY) ?? 0)
  } catch {
    return 0
  }
}

/** Running the newest version: keep the copy saved on the phone the same, once per version (163). */
function keepSavedCopy() {
  try {
    if (localStorage.getItem(SAVED_KEY) === BUILD_ID) return
    const worker = navigator.serviceWorker?.controller
    if (!worker) return
    worker.postMessage({ type: 'crumbs-save' })
    localStorage.setItem(SAVED_KEY, BUILD_ID)
  } catch {}
}
export const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? 'local'

/** "abc1234 · 16 Nov" for Settings and Admin. */
export function buildLabel() {
  const at = process.env.NEXT_PUBLIC_BUILD_TIME
  const day = at ? new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : null
  return `${BUILD_ID}${day ? ` · ${day}` : ''}`
}

type Setting = { on?: boolean; text?: string; message?: string; level?: 'info' | 'warn' }

export function SiteNotice({ supabase, demo }: { supabase: any; demo: boolean }) {
  const [notice, setNotice] = useState<Setting | null>(null)
  const [pause, setPause] = useState<Setting | null>(null)
  const [update, setUpdate] = useState(false)
  const [hidden, setHidden] = useState<string | null>(null)

  useEffect(() => {
    // tidy the address after a refresh for an update
    if (window.location.search.includes('update=1')) window.history.replaceState(null, '', '/')
  }, [])

  useEffect(() => {
    if (demo) return
    let lookedNotice = 0
    let lookedVersion = 0
    const opened = Date.now() - performance.now()
    let touched = false
    let left = false
    const touch = () => {
      touched = true
    }
    window.addEventListener('pointerdown', touch, { once: true })
    window.addEventListener('keydown', touch, { once: true })
    // The version check runs on its own, so a slow database can't push it past the opening.
    const version = async (now = false) => {
      if (BUILD_ID === 'local' || (!now && Date.now() - lookedVersion < LOOK_EVERY)) return
      lookedVersion = Date.now()
      const live = await fetch('/api/version', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
      if (!live?.build) return
      const action = updateAction({
        live: live.build,
        mine: BUILD_ID,
        sinceOpen: Date.now() - opened,
        touched,
        leftSinceOpen: left,
        sinceAuto: sinceAuto(),
      })
      if (action === 'reload') refreshToNewest()
      else if (action === 'offer') setUpdate(true)
      else if (live.build === BUILD_ID) keepSavedCopy()
    }
    const notices = async () => {
      if (Date.now() - lookedNotice < LOOK_EVERY) return
      lookedNotice = Date.now()
      const { data, error } = await supabase.from('site_settings').select('key,value')
      if (error) return
      setNotice((data ?? []).find((r: any) => r.key === 'notice')?.value ?? null)
      setPause((data ?? []).find((r: any) => r.key === 'pause')?.value ?? null)
    }
    const look = () => {
      if (document.visibilityState !== 'visible') {
        left = true
        return
      }
      version()
      notices()
    }
    // sw.js: opened from the saved copy, and the fresh one has arrived since
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'crumbs-fresh') version(true)
    }
    navigator.serviceWorker?.addEventListener('message', onMessage)
    look()
    try {
      setHidden(sessionStorage.getItem('crumbs-notice-hidden'))
    } catch {}
    document.addEventListener('visibilitychange', look)
    return () => {
      document.removeEventListener('visibilitychange', look)
      navigator.serviceWorker?.removeEventListener('message', onMessage)
      window.removeEventListener('pointerdown', touch)
      window.removeEventListener('keydown', touch)
    }
  }, [demo, supabase])

  const text = notice?.on && notice.text?.trim() ? notice.text.trim() : null
  return (
    <>
      {pause?.on && (
        <div role="status" className="site-notice site-notice-warn">
          {pause.message?.trim() || 'Crumbs is read-only for a few minutes: you can look, but changes will wait.'}
        </div>
      )}
      {text && hidden !== text && (
        <div role="status" className={`site-notice ${notice?.level === 'warn' ? 'site-notice-warn' : ''}`}>
          <span className="min-w-0 flex-1">{text}</span>
          <button
            className="shrink-0 text-xs underline"
            aria-label="Hide this notice"
            onClick={() => {
              setHidden(text)
              try {
                sessionStorage.setItem('crumbs-notice-hidden', text)
              } catch {}
            }}
          >
            Hide
          </button>
        </div>
      )}
      {update && (
        <button
          className="update-ready"
          onClick={() => {
            haptic('tap')
            refreshToNewest()
          }}
        >
          Update ready. Tap to refresh
        </button>
      )}
    </>
  )
}
