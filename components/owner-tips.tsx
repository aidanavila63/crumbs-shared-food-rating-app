'use client'
// #278 / #281 (Round 133): the restaurant's team sees members' tips about their place (Good to
// know), replies in public (short), and can heart one, which tells whoever wrote it. They never
// see who wrote a tip.
import { useEffect, useState } from 'react'
import { Heart } from 'lucide-react'
import { toast } from 'sonner'
import { timeAgo } from './social'
import { haptic } from '@/lib/motion'

type Tip = { id: string; kind: string; body: string | null; created_at: string; owner_reply?: string | null; owner_heart?: boolean }
const KIND: Record<string, string> = { entrance: 'Entrance', parking: 'Parking', deal: 'Deal', storefront: 'Storefront' }
const DEMO: Tip[] = [
  { id: 't1', kind: 'parking', body: 'Free street parking after 6 on the side street', created_at: new Date().toISOString() },
  { id: 't2', kind: 'deal', body: 'Half-price gyoza on Tuesdays', created_at: new Date().toISOString(), owner_heart: true },
]

export function OwnerTips({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [tips, setTips] = useState<Tip[] | null>(demo ? DEMO : null)
  const [editing, setEditing] = useState<string | null>(null)
  const [text, setText] = useState('')
  useEffect(() => {
    if (demo) return
    supabase
      .from('restaurant_tips')
      .select('id,kind,body,created_at,owner_reply,owner_heart')
      .eq('restaurant_id', restaurantId)
      .not('body', 'is', null)
      .order('created_at', { ascending: false })
      .limit(40)
      .then(({ data, error }: any) => setTips(error ? [] : (data ?? [])))
  }, [demo, supabase, restaurantId])

  async function answer(tip: Tip, change: { reply?: string; heart?: boolean }) {
    if (!demo) {
      const { error } = await supabase.rpc('owner_answer_tip', {
        tip: tip.id,
        reply: change.reply ?? null,
        heart: change.heart ?? null,
      })
      if (error) return toast.error(/owner_answer_tip|schema cache/i.test(error.message) ? 'Replies aren’t switched on yet' : error.message)
      // a new heart tells the tip's author
      if (change.heart)
        fetch('/api/notify', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ type: 'owner_heart', tip: tip.id }),
        }).catch(() => {})
    }
    setTips((current) =>
      current?.map((t) =>
        t.id === tip.id
          ? {
              ...t,
              ...(change.reply !== undefined ? { owner_reply: change.reply.trim() || null } : {}),
              ...(change.heart !== undefined ? { owner_heart: change.heart } : {}),
            }
          : t,
      ) ?? null,
    )
    return true
  }

  if (!tips) return <div className="skeleton h-32" />
  if (!tips.length) return <p className="os-note">No tips from members yet. They show here when someone adds one.</p>
  return (
    <div className="flex flex-col gap-3">
      <p className="os-note">Tips members added to your page. Replies show under the tip for everyone. You never see who wrote one.</p>
      {tips.map((tip) => (
        <div key={tip.id} className="surface-soft flex flex-col gap-2">
          <p className="text-sm">
            <span className="font-semibold">{KIND[tip.kind] ?? 'Tip'}:</span> {tip.body}
            <span className="text-xs text-muted-foreground"> · {timeAgo(tip.created_at)}</span>
          </p>
          {tip.owner_reply && editing !== tip.id && <p className="owner-reply">You: {tip.owner_reply}</p>}
          {editing === tip.id ? (
            <form
              className="flex flex-col gap-2"
              onSubmit={async (event) => {
                event.preventDefault()
                if (await answer(tip, { reply: text })) setEditing(null)
              }}
            >
              <textarea
                className="field text-sm"
                aria-label="Your reply"
                maxLength={280}
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
              <div className="flex gap-2">
                <button className="primary flex-1">{text.trim() ? 'Post reply' : 'Remove reply'}</button>
                <button type="button" className="secondary" onClick={() => setEditing(null)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="flex gap-2">
              <button
                className="secondary !min-h-9 text-sm"
                onClick={() => {
                  setText(tip.owner_reply ?? '')
                  setEditing(tip.id)
                }}
              >
                {tip.owner_reply ? 'Edit reply' : 'Reply'}
              </button>
              <button
                className={`secondary !min-h-9 text-sm ${tip.owner_heart ? '!text-primary' : ''}`}
                aria-pressed={!!tip.owner_heart}
                onClick={() => {
                  haptic('tap')
                  answer(tip, { heart: !tip.owner_heart })
                }}
              >
                <Heart size={15} fill={tip.owner_heart ? 'currentColor' : 'none'} aria-hidden="true" />
                {tip.owner_heart ? 'Liked' : 'Like'}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
