'use client'
// #353 (Round 137): plans in your calendar. A private link your calendar app checks every few
// hours, with every plan in your groups (not the ones you said no to).
import { useState } from 'react'
import { CalendarPlus, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { feedLinks } from '@/lib/calendar-feed'
import { siteOrigin } from '@/lib/site'

export function CalendarLink({ supabase, demo }: { supabase: any; demo: boolean }) {
  const [token, setToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function get(reset = false) {
    if (demo) return setToken('00000000-0000-4000-8000-000000000000')
    setBusy(true)
    const { data, error } = await supabase.rpc('my_calendar_token', { reset })
    setBusy(false)
    if (error) return toast.error(error.message)
    setToken(data)
    if (reset) toast.success('New link. The old one stops working')
  }
  async function stop() {
    if (!demo) await supabase.rpc('stop_calendar')
    setToken(null)
    toast.success('Calendar link turned off')
  }
  const links = token ? feedLinks(siteOrigin(), token) : null
  async function copy() {
    if (!links) return
    try {
      await navigator.clipboard.writeText(links.https)
      toast.success('Copied. Paste it in your calendar app as a subscription')
    } catch {
      toast(links.https)
    }
  }
  return (
    <section className="surface settings-card">
      <h3 className="settings-heading">Plans in your calendar</h3>
      <p className="text-sm text-muted-foreground">
        Your groups&apos; plans show in your phone&apos;s calendar and update by themselves. Anyone with the link can see
        them, so keep it to yourself.
      </p>
      {!links ? (
        <button className="secondary !min-h-10 self-start text-sm" disabled={busy} onClick={() => get()}>
          <CalendarPlus size={16} aria-hidden="true" /> Get my calendar link
        </button>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <a className="primary !min-h-10 text-sm" href={links.webcal}>
              Apple or phone calendar
            </a>
            <a className="secondary !min-h-10 text-sm" href={links.google} target="_blank" rel="noreferrer">
              Google Calendar
            </a>
            <button className="secondary !min-h-10 text-sm" onClick={copy}>
              <Copy size={14} aria-hidden="true" /> Copy link
            </button>
          </div>
          <p className="flex gap-3 text-xs">
            <button className="link-btn" onClick={() => get(true)}>
              Make a new link
            </button>
            <button className="link-btn" onClick={stop}>
              Turn off
            </button>
          </p>
        </div>
      )}
    </section>
  )
}
