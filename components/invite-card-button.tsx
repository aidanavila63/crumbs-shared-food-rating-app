'use client'
// #331 (Round 129): the friends picture with the group's name and code, to text to someone.
import { useState } from 'react'
import { ImageIcon } from 'lucide-react'
import { toast } from 'sonner'
import type { Group } from '@/hooks/use-crumbs-data'
import { inviteLink } from '@/lib/invite'

export function InviteCardButton({ group }: { group: Group }) {
  const [busy, setBusy] = useState(false)
  async function send() {
    setBusy(true)
    try {
      const [{ inviteCard, sharePicture }, { FRIENDS }] = await Promise.all([
        import('@/lib/story-card'),
        import('./first-run-art'),
      ])
      const blob = await inviteCard({ art: FRIENDS, group: group.name, code: group.join_code, emoji: group.emoji || '🍽️' })
      const how = await sharePicture(blob, 'join-us-on-crumbs.png', `Join ${group.name} on Crumbs: ${inviteLink(group.join_code)}`)
      if (how === 'saved') toast.success('Picture saved')
    } catch (error: any) {
      if (error?.name !== 'AbortError') toast.error('Couldn’t make the picture')
    } finally {
      setBusy(false)
    }
  }
  return (
    <button className="secondary w-full" disabled={busy} onClick={send}>
      <ImageIcon size={18} className="text-primary" /> {busy ? 'Making the picture…' : 'Send an invite picture'}
    </button>
  )
}
