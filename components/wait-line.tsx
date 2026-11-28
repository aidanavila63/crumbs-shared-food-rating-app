'use client'
// #248 (Round 133): the restaurant's live wait on its page (in the app and the public page), and the
// owner's four buttons.
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { WAIT_CHOICES, waitText, type Wait } from '@/lib/wait'
import { haptic } from '@/lib/motion'
import { Check } from 'lucide-react'
import { OsGroup, OsRow } from './owner-ui'

// the sample shows About 15 min wait; the time is set when it first shows
const demoWait = (): Wait => ({ status: '15', until: new Date(Date.now() + 100 * 60e3).toISOString() })

export function WaitLine({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [wait, setWait] = useState<Wait | null>(() => (demo ? demoWait() : null))
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (demo || !restaurantId) return
    let live = true
    supabase.rpc('restaurant_wait', { target: restaurantId }).then(({ data }: any) => live && setWait(data ?? null))
    const tick = setInterval(() => setNow(Date.now()), 60e3)
    return () => {
      live = false
      clearInterval(tick)
    }
  }, [demo, supabase, restaurantId])
  const text = waitText(wait, now)
  if (!text) return null
  return (
    <p className={`wait-line ${wait?.status === 'full' ? 'wait-full' : ''}`}>
      <span aria-hidden="true">{wait?.status === 'full' ? '🚫' : '🕒'}</span> {text}
    </p>
  )
}

const inTwoHours = () => new Date(Date.now() + 7200e3).toISOString()

export function OwnerWait({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [wait, setWait] = useState<Wait | null>(null)
  useEffect(() => {
    if (demo) return
    supabase.rpc('restaurant_wait', { target: restaurantId }).then(({ data }: any) => setWait(data ?? null))
  }, [demo, supabase, restaurantId])
  async function set(status: Wait['status'] | null) {
    haptic('select')
    if (demo) return setWait(status ? { status, until: inTwoHours() } : null)
    const { data, error } = await supabase.rpc('set_wait', { target: restaurantId, status })
    if (error) return toast.error(/set_wait|schema cache/i.test(error.message) ? 'Live wait isn’t switched on yet' : error.message)
    setWait(status ? { status, until: data } : null)
    toast.success(status ? 'Shown on your page for 2 hours' : 'Cleared')
  }
  const [now, setNow] = useState(0)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const first = setTimeout(tick, 0)
    const every = setInterval(tick, 60e3)
    return () => {
      clearTimeout(first)
      clearInterval(every)
    }
  }, [wait])
  const current = now ? waitText(wait, now) : null
  // Round 153: a list to pick from (no grid of boxed buttons), with what's showing now on top
  const until = wait?.until && current ? new Date(wait.until).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : null
  return (
    <div className="flex flex-col gap-5">
      <OsGroup label="Right now" note="Shows on your page for 2 hours.">
        {WAIT_CHOICES.map((choice) => {
          const on = wait?.status === choice.status && !!current
          return (
            <OsRow
              key={choice.status}
              title={choice.label}
              sub={on && until ? `Showing until ${until}` : undefined}
              onClick={() => set(choice.status)}
              right={on ? <Check size={18} className="text-primary" aria-label="Showing" /> : null}
            />
          )
        })}
        {current && <OsRow title="Clear it" danger onClick={() => set(null)} right={null} />}
      </OsGroup>
    </div>
  )
}
