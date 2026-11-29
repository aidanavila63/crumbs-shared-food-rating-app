'use client'
// #280 / #282 / #284 (Round 136): owner tools for questions, photo requests and menu wishes.
import { useEffect, useState } from 'react'
import { Pin, PinOff, Trash2 } from 'lucide-react'
import { haptic } from '@/lib/motion'
import { refreshPublicPages } from '@/lib/refresh-public'
import { toast } from 'sonner'
import { WISH_LABEL, wishOrder, type Question, type Wish } from '@/lib/asks'
import type { RestaurantPost } from '@/lib/posts'
import { notifyMates } from '@/lib/push'
import { AnswerBox, useQuestions } from './place-asks'

export function OwnerQuestions({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [list, setList] = useQuestions(restaurantId, supabase, demo)
  const replace = (q: Question) => setList((xs) => xs.map((x) => (x.id === q.id ? q : x)))
  const open = list.filter((q) => !q.restaurant_answers.some((a) => a.by_owner))
  const done = list.filter((q) => q.restaurant_answers.some((a) => a.by_owner))
  // #402 (Round 155): pin an answered question to the top of your page as an FAQ
  async function pin(q: Question, on: boolean) {
    if (!demo) {
      const { error } = await supabase.rpc('owner_pin_question', { question: q.id, pin: on })
      if (error) return toast.error(/owner_pin_question|schema cache/i.test(error.message ?? '') ? 'Pinning isn’t switched on yet' : error.message)
      refreshPublicPages('restaurant')
    }
    haptic('select')
    replace({ ...q, pinned: on })
    toast.success(on ? 'Pinned to the top of your page' : 'Unpinned')
  }
  if (!list.length) return <p className="os-note">No questions yet. They show here when members ask about your place.</p>
  return (
    <div className="flex flex-col gap-3">
      {open.length > 0 && <p className="os-note">{open.length} waiting for your answer. Yours shows on top, marked as the restaurant.</p>}
      {[...open, ...done].map((q) => (
        <div key={q.id} className="surface-soft flex flex-col gap-1.5 text-sm">
          <strong>
            {q.pinned && <span className="faq-tag">FAQ</span>}
            {q.body}
          </strong>
          {q.restaurant_answers.map((a) => (
            <p key={a.id} className={a.by_owner ? 'owner-reply' : 'text-muted-foreground'}>
              {a.by_owner ? 'You: ' : ''}
              {a.body}
            </p>
          ))}
          {!q.restaurant_answers.some((a) => a.by_owner) && (
            <AnswerBox question={q} supabase={supabase} demo={demo} onAnswered={replace} label="Answer as the restaurant" asOwner />
          )}
          {q.restaurant_answers.some((a) => a.by_owner) && (
            <button type="button" className="os-link !min-h-9 self-start" onClick={() => pin(q, !q.pinned)}>
              {q.pinned ? <PinOff size={15} /> : <Pin size={15} />}
              {q.pinned ? 'Unpin from your FAQ' : 'Pin to your FAQ'}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

const MONTH = 30 * 864e5
const monthAgo = () => new Date(Date.now() - MONTH).toISOString()

export function OwnerPhotoAsk({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [asks, setAsks] = useState<RestaurantPost[]>([])
  const [dish, setDish] = useState('')
  useEffect(() => {
    if (demo) return
    let live = true
    supabase
      .from('restaurant_posts')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('kind', 'photo_request')
      .gte('created_at', monthAgo())
      .order('created_at', { ascending: false })
      .then(({ data }: any) => live && setAsks(data ?? []))
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId])
  async function ask() {
    const title = dish.trim().slice(0, 80)
    if (!title) return toast('Which dish?')
    const row = { restaurant_id: restaurantId, kind: 'photo_request', title }
    let saved = { id: crypto.randomUUID(), created_at: new Date().toISOString(), body: null, weekdays: null, starts_on: null, ends_on: null, ...row } as RestaurantPost
    if (!demo) {
      const { data, error } = await supabase.from('restaurant_posts').insert(row).select('*').single()
      if (error) return toast.error(error.message)
      saved = data
      notifyMates({ type: 'restaurant_post', post: data.id })
    }
    setAsks((xs) => [saved, ...xs])
    setDish('')
    toast.success('Asked. People who visited in the last month get one notification')
  }
  async function remove(p: RestaurantPost) {
    setAsks((xs) => xs.filter((x) => x.id !== p.id))
    if (!demo) await supabase.from('restaurant_posts').delete().eq('id', p.id)
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="os-note">
        Ask for photos of a dish. It shows on your page for 30 days, and people who logged a visit in the last month get
        one notification (one request a week).
      </p>
      <div className="flex gap-2">
        <input
          className="field min-w-0 flex-1"
          placeholder="e.g. Spicy miso ramen"
          aria-label="Dish"
          maxLength={80}
          value={dish}
          onChange={(e) => setDish(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && ask()}
        />
        <button className="primary !min-h-10 shrink-0 text-sm" onClick={ask}>
          Ask
        </button>
      </div>
      {asks.map((p) => (
        <div key={p.id} className="surface-soft flex items-center justify-between gap-2 text-sm">
          <span>📸 {p.title}</span>
          <button aria-label={`Stop asking for ${p.title}`} className="icon-btn shrink-0" onClick={() => remove(p)}>
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}

export function OwnerWishes({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [totals, setTotals] = useState<Partial<Record<Wish, number>> | null>(demo ? { vegan: 9, late: 5, kids: 2 } : null)
  useEffect(() => {
    if (demo) return
    supabase.rpc('restaurant_wish_totals', { target: restaurantId }).then(({ data }: any) => setTotals(data ?? {}))
  }, [demo, supabase, restaurantId])
  if (!totals) return null
  const rows = wishOrder(totals)
  if (!rows.length) return <p className="os-note">No wishes yet. Members tap what they&apos;d like you to add, and the totals show here.</p>
  const top = rows[0][1]
  return (
    <div className="flex flex-col gap-2">
      <p className="os-note">How many members want each one. Names are never shown.</p>
      {rows.map(([wish, n]) => (
        <div key={wish} className="flex items-center gap-3 text-sm">
          <span className="w-40 shrink-0">{WISH_LABEL[wish]}</span>
          <span className="h-2 flex-1 rounded-full bg-muted">
            <span className="block h-2 rounded-full bg-primary" style={{ width: `${(n / top) * 100}%` }} />
          </span>
          <strong className="w-6 text-right">{n}</strong>
        </div>
      ))}
    </div>
  )
}
