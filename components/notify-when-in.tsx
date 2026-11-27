'use client'
// Round 118: on "You're on the list", turn on notifications so the phone says "You're in Crumbs"
// the moment you're approved (the message itself is sent by /api/notify, access_answered).
import { useEffect, useState } from 'react'
import { BellRing, Check } from 'lucide-react'
import { toast } from 'sonner'
import { enablePush, pushIsOn, pushSupported } from '@/lib/push'

export function NotifyWhenIn({ supabase, userId }: { supabase: any; userId: string }) {
  const [state, setState] = useState<'unknown' | 'off' | 'on' | 'busy'>('unknown')
  useEffect(() => {
    let live = true
    if (!pushSupported()) return
    pushIsOn()
      .then((on) => live && setState(on ? 'on' : 'off'))
      .catch(() => live && setState('off'))
    return () => {
      live = false
    }
  }, [])
  if (state === 'unknown') return null
  if (state === 'on')
    return (
      <p className="m-0 flex items-center justify-center gap-2 text-sm font-semibold text-muted-foreground">
        <Check size={16} aria-hidden="true" /> You’ll get a notification when you’re in
      </p>
    )
  return (
    <button
      className="secondary flex w-full items-center justify-center gap-2"
      disabled={state === 'busy'}
      onClick={async () => {
        setState('busy')
        try {
          await enablePush(supabase, userId)
          setState('on')
        } catch (error: any) {
          setState('off')
          toast.error(error?.message || 'Couldn’t turn on notifications')
        }
      }}
    >
      <BellRing size={17} aria-hidden="true" />
      {state === 'busy' ? 'Turning on…' : 'Notify me when I’m in'}
    </button>
  )
}
