'use client'
// #236–#238 (Round 134): "Tell the owner". On an unclaimed place you've been to, send the owner a
// fixed message from your own phone: the place's Crumbs numbers (only with 3+ groups) and the link
// to claim its free page. Once per restaurant every 14 days, whoever sends it.
import { useEffect, useState } from 'react'
import { Store } from 'lucide-react'
import { toast } from 'sonner'
import type { PublicRestaurant } from '@/lib/public-page'
import { siteOrigin } from '@/lib/site'
import { ownerMessage } from '@/lib/tell-owner'

export function TellOwner({ restaurant, supabase, demo }: { restaurant: PublicRestaurant; supabase: any; demo: boolean }) {
  const [state, setState] = useState<string | null>(demo && !restaurant.claimed ? 'ok' : null)
  useEffect(() => {
    if (demo || restaurant.claimed) return
    supabase.rpc('tell_owner_check', { target: restaurant.id }).then(({ data }: any) => setState(data ?? null))
  }, [demo, supabase, restaurant.id, restaurant.claimed])
  if (state !== 'ok') return null
  async function send() {
    const text = ownerMessage(restaurant, siteOrigin())
    if (!demo) {
      const { error } = await supabase.rpc('record_owner_nudge', { target: restaurant.id })
      if (error) {
        setState('recent')
        return toast(/recent/.test(error.message) ? 'Someone told them in the last 2 weeks' : error.message)
      }
    }
    setState('sent')
    try {
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        toast.success('Copied. Paste it in a message or their Instagram DMs')
      }
    } catch {}
  }
  return (
    <button className="surface-soft flex w-full items-center gap-3 text-left" onClick={send}>
      <Store size={20} className="shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Tell the owner</span>
        <span className="block text-sm text-muted-foreground">They can claim this page for free. Sent from your phone.</span>
      </span>
    </button>
  )
}
