'use client'
import { useEffect } from 'react'

/** U18 (Round 92): clear the number on the app icon (and its count) once Crumbs is on screen. */
function clearBadge() {
  if (document.visibilityState !== 'visible') return
  try {
    ;(navigator as any).clearAppBadge?.()?.catch?.(() => {})
    caches
      ?.open('crumbs-badge')
      .then((cache) => cache.delete('/__badge'))
      .catch(() => {})
  } catch {}
}

/** An app left open for days still picks up a newer service worker (Round 163). */
const LOOK_EVERY = 30 * 60_000

export function SwRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {})
    }
    let looked = Date.now()
    const onShow = () => {
      clearBadge()
      if (document.visibilityState !== 'visible' || Date.now() - looked < LOOK_EVERY) return
      looked = Date.now()
      navigator.serviceWorker
        ?.getRegistration()
        .then((registration) => registration?.update())
        .catch(() => {})
    }
    clearBadge()
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])
  return null
}
