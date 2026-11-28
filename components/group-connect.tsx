'use client'
// #386 (Round 147): bring another group to Crumbs. Share a link; when someone makes their own
// group from it and logs a first visit, both groups get the Connected badge (Group settings ›
// badge) and a line on the Group tab.
import { useEffect, useState } from 'react'
import { Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { bringGroupLink } from '@/lib/group-from'
import { siteOrigin } from '@/lib/site'

export type Connection = { brought: number; waiting: number; from: string | null; active: boolean }

export function useGroupConnections(groupId: string, supabase: any, demo: boolean) {
  const [c, setC] = useState<Connection | null>(demo ? { brought: 1, waiting: 1, from: null, active: false } : null)
  useEffect(() => {
    if (demo || !supabase || !groupId) return
    let live = true
    supabase.rpc('group_connections', { target: groupId }).then(({ data }: any) => live && setC(data ?? null))
    return () => {
      live = false
    }
  }, [demo, supabase, groupId])
  return c
}

export function BringAGroup({ groupId, groupName, supabase, demo }: { groupId: string; groupName: string; supabase: any; demo: boolean }) {
  const c = useGroupConnections(groupId, supabase, demo)
  async function share() {
    const url = bringGroupLink(siteOrigin(), groupId)
    const text = `Start your own group on Crumbs. ${groupName} uses it to keep track of where we eat.`
    try {
      if (navigator.share) return await navigator.share({ title: 'Crumbs', text, url })
      await navigator.clipboard.writeText(`${text} ${url}`)
      toast.success('Link copied')
    } catch (error: any) {
      if (error?.name !== 'AbortError') toast(url)
    }
  }
  return (
    <section className="connect-card">
      {c?.from && c.active && <p className="connect-from">🤝 Brought to Crumbs by {c.from}</p>}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Bring another group to Crumbs</span>
        <span className="block text-sm text-muted-foreground">
          {c?.brought
            ? `You've brought ${c.brought} group${c.brought === 1 ? '' : 's'}${c.waiting ? ` (${c.waiting} more on the way)` : ''}. Both of you have the Connected badge.`
            : c?.waiting
              ? `${c.waiting} group${c.waiting === 1 ? ' is' : 's are'} set up. The Connected badge unlocks after their first visit.`
              : 'Friends with their own crew? When they start a group from your link and log a visit, both groups get the Connected badge.'}
        </span>
      </span>
      <button className="secondary !min-h-10 shrink-0 text-sm" onClick={share}>
        <Share2 size={14} aria-hidden="true" /> Share
      </button>
    </section>
  )
}
