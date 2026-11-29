'use client'
// #416 (Round 159): gatherings on Home. "Host something" (a potluck, dinner party, BBQ): when and
// where, who's coming (the same I'm in / Maybe / No as plans, so it shows in Plans too), who
// brings what (tap "I'll bring it"), and the whole thing as a plain list the host can copy.
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Copy, PartyPopper, Plus, Trash2 } from 'lucide-react'
import type { Profile } from '@/hooks/use-crumbs-data'
import { haptic } from '@/lib/motion'
import { askConfirm } from '@/lib/ask'
import { gatheringText, itemsFromText, type GatheringItem, type GatheringRsvp } from '@/lib/gathering'
import { Sheet } from './sheet'

type Gathering = { id: string; title: string; starts_at: string | null; at_text: string | null; created_by: string }
type Item = GatheringItem & { plan_id: string; created_by: string }
type Rsvp = GatheringRsvp & { plan_id: string }

const ANSWERS: [Rsvp['answer'], string][] = [['yes', '👍 In'], ['maybe', '🤔 Maybe'], ['no', 'Can’t']]
const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Date to be decided'
const notOn = (m: string) => (/kind|at_text|plan_items|claim_plan_item|schema cache|PGRST20/i.test(m) ? 'Gatherings aren’t switched on yet' : m)

function demoData(userId: string) {
  const g: Gathering = { id: 'demo-gathering', title: 'Friendsgiving potluck', starts_at: new Date(Date.now() + 6 * 86_400_000).toISOString(), at_text: 'At Maya’s', created_by: 'demo-partner' }
  return {
    gatherings: [g],
    rsvps: [{ plan_id: g.id, user_id: 'demo-partner', answer: 'yes' as const }],
    items: [
      { id: 'i1', plan_id: g.id, what: 'Turkey', who: 'demo-partner', created_by: 'demo-partner' },
      { id: 'i2', plan_id: g.id, what: 'Mashed potatoes', who: null, created_by: 'demo-partner' },
      { id: 'i3', plan_id: g.id, what: 'Pie', who: null, created_by: userId },
    ],
  }
}

export function Gatherings({ groupId, userId, names, members, supabase, demo }: {
  groupId: string
  userId?: string
  names: Record<string, string>
  members: Profile[]
  supabase: any
  demo: boolean
}) {
  const start = demo ? demoData(userId ?? 'demo-user') : null
  const [gatherings, setGatherings] = useState<Gathering[]>(start?.gatherings ?? [])
  const [rsvps, setRsvps] = useState<Rsvp[]>(start?.rsvps ?? [])
  const [items, setItems] = useState<Item[]>(start?.items ?? [])
  const [hosting, setHosting] = useState(false)
  const nameOf = (id: string) => (id === userId ? 'You' : (names[id] ?? members.find((m) => m.id === id)?.display_name ?? 'Someone').split(' ')[0])

  const load = useCallback(async () => {
    if (demo) return
    const since = new Date(Date.now() - 86_400_000).toISOString()
    const { data: plans, error } = await supabase
      .from('plans')
      .select('id,title,starts_at,at_text,created_by')
      .eq('group_id', groupId)
      .eq('kind', 'gathering')
      .or(`starts_at.is.null,starts_at.gte.${since}`)
      .order('starts_at', { ascending: true, nullsFirst: false })
    if (error) return
    setGatherings(plans ?? [])
    const ids = (plans ?? []).map((p: Gathering) => p.id)
    if (!ids.length) return
    const [{ data: r }, { data: i }] = await Promise.all([
      supabase.from('plan_rsvps').select('plan_id,user_id,answer').in('plan_id', ids),
      supabase.from('plan_items').select('id,plan_id,what,who,created_by').in('plan_id', ids).order('created_at'),
    ])
    setRsvps(r ?? [])
    setItems(i ?? [])
  }, [demo, supabase, groupId])
  useEffect(() => {
    Promise.resolve().then(load)
    const again = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', again)
    return () => document.removeEventListener('visibilitychange', again)
  }, [load])

  async function answer(g: Gathering, value: Rsvp['answer']) {
    if (!userId) return
    haptic('select')
    setRsvps((cur) => [...cur.filter((r) => !(r.plan_id === g.id && r.user_id === userId)), { plan_id: g.id, user_id: userId, answer: value }])
    if (demo) return
    const { error } = await supabase.from('plan_rsvps').upsert({ plan_id: g.id, user_id: userId, answer: value, updated_at: new Date().toISOString() })
    if (error) toast.error(error.message)
  }
  async function claim(item: Item, mine: boolean) {
    if (!userId) return
    haptic(mine ? 'success' : 'select')
    setItems((cur) => cur.map((i) => (i.id === item.id ? { ...i, who: mine ? userId : null } : i)))
    if (demo) return
    const { error } = await supabase.rpc('claim_plan_item', { item: item.id, mine })
    if (error) {
      toast.error(notOn(error.message ?? ''))
      load()
    }
  }
  async function addItem(g: Gathering, what: string) {
    if (!userId || !what.trim()) return
    const row = { plan_id: g.id, what: what.trim().slice(0, 80), created_by: userId, who: null }
    if (demo) return setItems((cur) => [...cur, { ...row, id: `demo-${Date.now()}` }])
    const { data, error } = await supabase.from('plan_items').insert(row).select('id,plan_id,what,who,created_by').single()
    if (error) return toast.error(error.code === '42501' ? 'Up to 40 things' : notOn(error.message ?? ''))
    setItems((cur) => [...cur, data])
  }
  async function removeItem(item: Item) {
    setItems((cur) => cur.filter((i) => i.id !== item.id))
    if (!demo) await supabase.from('plan_items').delete().eq('id', item.id)
  }
  async function cancel(g: Gathering) {
    if (!(await askConfirm(`Call off ${g.title}?`, { confirm: 'Call it off', danger: true }))) return
    setGatherings((cur) => cur.filter((x) => x.id !== g.id))
    if (!demo) {
      const { error } = await supabase.from('plans').delete().eq('id', g.id)
      if (error) {
        toast.error(error.message)
        load()
      }
    }
  }
  async function copy(g: Gathering) {
    const text = gatheringText(g, rsvps.filter((r) => r.plan_id === g.id), items.filter((i) => i.plan_id === g.id), (id) => (id === userId ? (names[id] ?? 'Me').split(' ')[0] : nameOf(id)))
    try {
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        toast.success('Copied. Paste it anywhere')
      }
    } catch {}
  }

  return (
    <section className="flex flex-col gap-3">
      <button type="button" className="surface flex items-center gap-3 text-left" onClick={() => setHosting(true)}>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-primary">
          <PartyPopper size={22} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-serif text-xl">Host something</span>
          <span className="block text-sm text-muted-foreground">A potluck, dinner party or BBQ: who’s in and who brings what</span>
        </span>
        <Plus size={20} className="text-primary" aria-hidden="true" />
      </button>

      {gatherings.map((g) => {
        const mine = rsvps.find((r) => r.plan_id === g.id && r.user_id === userId)?.answer
        const going = rsvps.filter((r) => r.plan_id === g.id && r.answer === 'yes')
        const maybe = rsvps.filter((r) => r.plan_id === g.id && r.answer === 'maybe')
        const list = items.filter((i) => i.plan_id === g.id)
        const host = g.created_by === userId
        return (
          <article key={g.id} className="surface flex flex-col gap-3">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="m-0 font-serif text-2xl leading-tight">{g.title}</h3>
                <p className="m-0 text-sm text-muted-foreground">{[when(g.starts_at), g.at_text].filter(Boolean).join(' · ')}</p>
                <p className="m-0 text-xs text-muted-foreground">Hosted by {nameOf(g.created_by)}</p>
              </div>
              <button type="button" className="icon-btn shrink-0" aria-label="Copy the list" onClick={() => copy(g)}><Copy size={16} /></button>
              {host && <button type="button" className="icon-btn shrink-0" aria-label={`Call off ${g.title}`} onClick={() => cancel(g)}><Trash2 size={16} /></button>}
            </div>
            <div className="flex gap-2" role="group" aria-label="Are you coming?">
              {ANSWERS.map(([id, label]) => (
                <button key={id} type="button" aria-pressed={mine === id} className={`chip flex-1 justify-center ${mine === id ? 'chip-active' : ''}`} onClick={() => answer(g, id)}>{label}</button>
              ))}
            </div>
            <p className="m-0 text-sm">
              <strong>{going.length} coming</strong>
              {going.length > 0 && <span className="text-muted-foreground">: {going.map((r) => nameOf(r.user_id)).join(', ')}</span>}
              {maybe.length > 0 && <span className="text-muted-foreground"> · maybe {maybe.map((r) => nameOf(r.user_id)).join(', ')}</span>}
            </p>
            <div className="flex flex-col">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">Who brings what</span>
              {list.map((i) => (
                <div key={i.id} className="flex items-center gap-2 border-b border-[var(--border)] py-2 last:border-0">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{i.what}</span>
                    <span className="block text-xs text-muted-foreground">{i.who ? `${nameOf(i.who)} ${i.who === userId ? 'are' : 'is'} bringing it` : 'Nobody yet'}</span>
                  </span>
                  {!i.who ? (
                    <button type="button" className="secondary !min-h-9 shrink-0 !px-3 text-sm" onClick={() => claim(i, true)}>I’ll bring it</button>
                  ) : i.who === userId || host ? (
                    <button type="button" className="shrink-0 text-sm font-semibold text-primary" onClick={() => claim(i, false)}>Take back</button>
                  ) : null}
                  {(i.created_by === userId || host) && !i.who && (
                    <button type="button" className="icon-btn !h-9 !w-9 shrink-0" aria-label={`Remove ${i.what}`} onClick={() => removeItem(i)}><Trash2 size={14} /></button>
                  )}
                </div>
              ))}
              <AddItem onAdd={(what) => addItem(g, what)} />
            </div>
          </article>
        )
      })}

      {hosting && (
        <HostSheet groupId={groupId} userId={userId} supabase={supabase} demo={demo} onClose={() => setHosting(false)}
          onMade={(g, made) => {
            setGatherings((cur) => [...cur, g])
            setItems((cur) => [...cur, ...made])
            if (userId) setRsvps((cur) => [...cur, { plan_id: g.id, user_id: userId, answer: 'yes' }])
            setHosting(false)
          }} />
      )}
    </section>
  )
}

function AddItem({ onAdd }: { onAdd: (what: string) => void }) {
  const [what, setWhat] = useState('')
  return (
    <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); onAdd(what); setWhat('') }}>
      <input className="field min-w-0 flex-1" maxLength={80} placeholder="Add something to bring" aria-label="Add something to bring" value={what} onChange={(e) => setWhat(e.target.value)} />
      <button type="submit" className="secondary shrink-0 !px-3" disabled={!what.trim()} aria-label="Add">
        <Plus size={18} />
      </button>
    </form>
  )
}

function HostSheet({ groupId, userId, supabase, demo, onClose, onMade }: {
  groupId: string
  userId?: string
  supabase: any
  demo: boolean
  onClose: () => void
  onMade: (g: Gathering, items: Item[]) => void
}) {
  const [title, setTitle] = useState('')
  const [at, setAt] = useState('')
  const [where, setWhere] = useState('')
  const [bring, setBring] = useState('')
  const [busy, setBusy] = useState(false)
  async function make() {
    if (!userId) return
    if (!title.trim()) return toast.error('Give it a name')
    const starts = at ? new Date(at).toISOString() : null
    const whats = itemsFromText(bring)
    setBusy(true)
    try {
      let g: Gathering = { id: `demo-g-${Date.now()}`, title: title.trim().slice(0, 80), starts_at: starts, at_text: where.trim().slice(0, 120) || null, created_by: userId }
      let made: Item[] = whats.map((what, i) => ({ id: `demo-i-${Date.now()}-${i}`, plan_id: g.id, what, who: null, created_by: userId }))
      if (!demo) {
        const { data, error } = await supabase
          .from('plans')
          .insert({ group_id: groupId, created_by: userId, title: g.title, starts_at: starts, kind: 'gathering', at_text: g.at_text })
          .select('id,title,starts_at,at_text,created_by')
          .single()
        if (error) throw new Error(notOn(error.message ?? ''))
        g = data
        await supabase.from('plan_rsvps').upsert({ plan_id: g.id, user_id: userId, answer: 'yes', updated_at: new Date().toISOString() })
        if (whats.length) {
          const { data: rows, error: itemsError } = await supabase
            .from('plan_items')
            .insert(whats.map((what) => ({ plan_id: g.id, what, created_by: userId })))
            .select('id,plan_id,what,who,created_by')
          if (itemsError) toast.error(notOn(itemsError.message ?? ''))
          made = rows ?? []
        } else made = []
      }
      haptic('success')
      toast.success('Hosting. Your group can say if they’re in')
      onMade(g, made)
    } catch (error: any) {
      toast.error(error?.message || 'Could not make that')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet label="Host something" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <h2 className="font-serif text-2xl">Host something</h2>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted-foreground">
          What
          <input className="field" autoFocus maxLength={80} placeholder="e.g. Friendsgiving potluck" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted-foreground">
            When
            <input className="field" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted-foreground">
            Where
            <input className="field" maxLength={120} placeholder="At ours" value={where} onChange={(e) => setWhere(e.target.value)} />
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted-foreground">
          Things to bring (one a line, optional)
          <textarea className="field min-h-28" placeholder={'Salad\nDrinks\nDessert'} value={bring} onChange={(e) => setBring(e.target.value)} />
        </label>
        <p className="m-0 text-sm text-muted-foreground">Your group says if they’re in and picks what they’ll bring. It shows in Plans too.</p>
        <button type="button" className="primary" disabled={busy || !title.trim()} onClick={make}>Host it</button>
      </div>
    </Sheet>
  )
}
