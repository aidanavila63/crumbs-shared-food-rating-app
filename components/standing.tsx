'use client'
// #286 / #290 / #241 / #242 (Round 135): a restaurant's earned standing. Diners see "Founding
// restaurant" and Responsive / Community favourite on the page; owners see their setup checklist
// with a ring, the next step, and "Fill in from your website".
import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { toast } from 'sonner'
import { CHECK_LABEL, TIER_LABEL, nextStep, setupDone, type Standing } from '@/lib/standing'

const DEMO: Standing = {
  claimed: true,
  founding: true,
  tier: 'complete',
  checks: { hours: true, phone: true, logo: false, menu: true },
  dishes: 12,
  tips: 2,
  answered: 1,
}

function useStanding(restaurantId: string, supabase: any, demo: boolean) {
  const [standing, setStanding] = useState<Standing | null>(demo ? DEMO : null)
  useEffect(() => {
    if (demo || !restaurantId) return
    let live = true
    supabase.rpc('restaurant_standing', { target: restaurantId }).then(({ data }: any) => live && setStanding(data ?? null))
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId])
  return [standing, setStanding] as const
}

export function StandingChips({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [standing] = useStanding(restaurantId, supabase, demo)
  if (!standing?.claimed) return null
  const earned = standing.tier === 'responsive' || standing.tier === 'favourite'
  if (!standing.founding && !earned) return null
  return (
    <p className="flex flex-wrap gap-1.5">
      {standing.founding && <span className="standing-chip">🌱 Founding restaurant</span>}
      {earned && (
        <span className="standing-chip">
          {standing.tier === 'favourite' ? '🏅' : '💬'} {TIER_LABEL[standing.tier!]}
        </span>
      )}
    </p>
  )
}

export function OwnerSetup({
  restaurantId,
  website,
  supabase,
  demo,
  onChanged,
}: {
  restaurantId: string
  website: string | null
  supabase: any
  demo: boolean
  onChanged?: () => void
}) {
  const [standing, setStanding] = useStanding(restaurantId, supabase, demo)
  const [busy, setBusy] = useState(false)
  if (!standing?.claimed) return null
  const done = setupDone(standing)
  const next = nextStep(standing)
  async function prefill() {
    setBusy(true)
    try {
      if (demo) return toast('Needs the real database')
      const response = await fetch('/api/site-info', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ restaurantId, utc: -new Date().getTimezoneOffset() }),
      })
      const answer = await response.json().catch(() => ({}))
      if (!response.ok) return toast.error(answer.error ?? 'Couldn’t read your website')
      if (answer.skipped) return toast('Your website was read in the last month')
      if (answer.budget) return toast('Website reading is paused for today. Try tomorrow')
      toast.success(answer.applied?.length ? `Filled in: ${answer.applied.join(', ')}` : 'Nothing new on your website')
      const { data } = await supabase.rpc('restaurant_standing', { target: restaurantId })
      if (data) setStanding(data)
      onChanged?.()
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="os-setup">
      <div className="flex items-center gap-4">
        <span className="setup-ring" style={{ ['--done' as string]: `${Math.round(done * 100)}%` }} aria-hidden="true">
          <span>{Math.round(done * 100)}%</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">
            {TIER_LABEL[standing.tier ?? 'claimed']}
            {standing.founding ? ' · 🌱 Founding restaurant' : ''}
          </span>
          {next && <span className="block text-sm text-muted-foreground">{next}</span>}
        </span>
      </div>
      {done < 1 && (
        <ul className="flex flex-col gap-1 text-sm">
          {Object.entries(standing.checks ?? {}).map(([key, ok]) => (
            <li key={key} className={`flex items-center gap-2 ${ok ? 'text-muted-foreground line-through' : ''}`}>
              <span className={`pick-tick !h-5 !w-5 ${ok ? 'pick-tick-on' : ''}`}>{ok && <Check size={12} strokeWidth={3} />}</span>
              {CHECK_LABEL[key as keyof typeof CHECK_LABEL]}
            </li>
          ))}
        </ul>
      )}
      {done < 1 && website && (
        <button className="secondary !min-h-10 text-sm" disabled={busy} onClick={prefill}>
          {busy ? 'Reading your website…' : 'Fill in from your website'}
        </button>
      )}
    </section>
  )
}
