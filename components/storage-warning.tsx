'use client'
// Round 119: admins see a short warning on Places when the free database or photo storage is
// 80% full, so it's caught before it fills (the meters themselves are in Admin). Checked at most
// once a day per phone.
import { useEffect, useState } from 'react'
import { storageWarning } from '@/lib/storage-warning'

const KEY = 'crumbs-storage-check'
export function StorageWarning({ supabase, admin, demo }: { supabase: any; admin: boolean; demo: boolean }) {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    if (!admin || demo) return
    const today = new Date().toISOString().slice(0, 10)
    let saved: { day?: string; text?: string | null } = {}
    try {
      saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    } catch {}
    if (saved.day === today) {
      queueMicrotask(() => setText(saved.text ?? null))
      return
    }
    let live = true
    supabase.rpc('admin_stats').then(({ data }: any) => {
      const next = storageWarning(data ?? null)
      try {
        localStorage.setItem(KEY, JSON.stringify({ day: today, text: next }))
      } catch {}
      if (live) setText(next)
    })
    return () => {
      live = false
    }
  }, [admin, demo, supabase])
  if (!text) return null
  return (
    <p role="status" className="site-notice site-notice-warn m-0">
      ⚠️ {text}
    </p>
  )
}
