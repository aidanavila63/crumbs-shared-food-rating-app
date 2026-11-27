'use client'
// #339 (Round 130): Data saver. On when switched on in Settings › Accessibility, or when the phone
// asks sites to save data (Android's Data Saver, Chrome's Lite mode). Photos in lists then stay as
// their colour and emoji; a place's own page still loads its photo.
import { useSyncExternalStore } from 'react'

function on() {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
  return document.documentElement.dataset.saver === 'on' || !!nav.connection?.saveData
}

function watch(change: () => void) {
  const observer = new MutationObserver(change)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-saver'] })
  return () => observer.disconnect()
}

export const useDataSaver = () => useSyncExternalStore(watch, on, () => false)
