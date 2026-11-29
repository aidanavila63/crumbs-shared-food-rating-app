'use client'
// #280 / #284 (Round 136): ask about a place (anyone signed in can answer; the restaurant's answer
// is marked and goes on top), and menu wishes (tap what you'd like added; totals show from 3).
import { useEffect, useState } from 'react'
import { BadgeCheck, MessageCircleQuestion, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { WISHES, cleanQuestion, sortQuestions, type Question, type Wish } from '@/lib/asks'
import { notifyMates } from '@/lib/push'

const DEMO_QUESTIONS: Question[] = [
  {
    id: 'dq1',
    body: 'Is the patio dog-friendly?',
    user_id: 'demo-maya',
    created_at: '2026-11-20T18:00:00Z',
    restaurant_answers: [
      { id: 'da1', body: 'Yes, water bowls at the door.', by_owner: true, user_id: null, created_at: '2026-11-21T10:00:00Z' },
    ],
  },
  { id: 'dq2', body: 'Do they take reservations for 8?', user_id: 'demo-sam', created_at: '2026-11-24T18:00:00Z', restaurant_answers: [] },
]

const SELECT = 'id,body,user_id,created_at,restaurant_answers(id,body,by_owner,user_id,created_at)'

export function useQuestions(restaurantId: string, supabase: any, demo: boolean) {
  const [list, setList] = useState<Question[]>(demo ? DEMO_QUESTIONS : [])
  useEffect(() => {
    if (demo) return
    let live = true
    const ask = (select: string) =>
      supabase
        .from('restaurant_questions')
        .select(select)
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false })
        .limit(30)
    // #402 (Round 155): with the pinned flag; before that SQL runs, without it
    Promise.resolve(ask(`${SELECT},pinned`))
      .then(async ({ data, error }: any) => (error ? (await ask(SELECT)).data : data))
      .then((data: any) => live && setList(data ?? []))
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId])
  return [sortQuestions(list), setList] as const
}

export function AnswerBox({
  question,
  supabase,
  demo,
  onAnswered,
  label = 'Answer',
  asOwner = false,
}: {
  question: Question
  supabase: any
  demo: boolean
  onAnswered: (q: Question) => void
  label?: string
  /** on the owner tools: the database marks it as the restaurant's; this shows it the same way at once */
  asOwner?: boolean
}) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  async function send() {
    const body = text.trim().slice(0, 300)
    if (!body) return
    let answer = { id: crypto.randomUUID(), body, by_owner: asOwner, user_id: 'me', created_at: new Date().toISOString() }
    if (!demo) {
      const { data, error } = await supabase
        .from('restaurant_answers')
        .insert({ question_id: question.id, body })
        .select('id,body,by_owner,user_id,created_at')
        .single()
      if (error) return toast.error(error.message)
      answer = data
      notifyMates({ type: 'question_answered', answer: data.id })
    }
    onAnswered({ ...question, restaurant_answers: [...question.restaurant_answers, answer] })
    setText('')
    setOpen(false)
  }
  if (!open)
    return (
      <button className="link-btn self-start text-sm" onClick={() => setOpen(true)}>
        {label}
      </button>
    )
  return (
    <div className="flex gap-2">
      <input
        className="field min-w-0 flex-1"
        autoFocus
        maxLength={300}
        value={text}
        aria-label={`Answer: ${question.body}`}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && send()}
      />
      <button className="primary !min-h-10 shrink-0 text-sm" disabled={!text.trim()} onClick={send}>
        Send
      </button>
    </div>
  )
}

export function PlaceQuestions({
  restaurantId,
  userId,
  supabase,
  demo,
}: {
  restaurantId: string
  userId: string | null
  supabase: any
  demo: boolean
}) {
  const [list, setList] = useQuestions(restaurantId, supabase, demo)
  const [asking, setAsking] = useState(false)
  const [text, setText] = useState('')
  const [all, setAll] = useState(false)
  const replace = (q: Question) => setList((xs) => xs.map((x) => (x.id === q.id ? q : x)))
  async function ask() {
    const body = cleanQuestion(text)
    if (!body) return toast('Write a few more words')
    let q: Question = { id: crypto.randomUUID(), body, user_id: userId, created_at: new Date().toISOString(), restaurant_answers: [] }
    if (!demo) {
      const { data, error } = await supabase
        .from('restaurant_questions')
        .insert({ restaurant_id: restaurantId, body })
        .select(SELECT)
        .single()
      if (error) return toast.error(error.message)
      q = data
    }
    setList((xs) => [q, ...xs])
    setText('')
    setAsking(false)
    toast.success('Asked. Members and the restaurant can answer')
  }
  async function remove(q: Question) {
    setList((xs) => xs.filter((x) => x.id !== q.id))
    if (!demo) await supabase.from('restaurant_questions').delete().eq('id', q.id)
  }
  const shown = all ? list : list.slice(0, 3)
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 font-serif text-xl font-bold">
        <MessageCircleQuestion size={18} className="text-primary" aria-hidden="true" />
        Questions
      </h3>
      {shown.map((q) => (
        <div key={q.id} className="surface-soft flex flex-col gap-1.5 text-sm">
          <div className="flex items-start justify-between gap-2">
            <strong className="min-w-0">
              {q.pinned && <span className="faq-tag">FAQ</span>}
              {q.body}
            </strong>
            {q.user_id === userId && (
              <button aria-label="Delete your question" className="icon-btn shrink-0" onClick={() => remove(q)}>
                <Trash2 size={14} />
              </button>
            )}
          </div>
          {q.restaurant_answers.map((a) => (
            <p key={a.id} className={a.by_owner ? 'owner-reply' : 'text-muted-foreground'}>
              {a.by_owner && (
                <span className="mr-1 inline-flex items-center gap-1 font-semibold text-primary">
                  <BadgeCheck size={13} aria-hidden="true" /> The restaurant:
                </span>
              )}
              {a.body}
            </p>
          ))}
          {!q.restaurant_answers.length && <p className="text-xs text-muted-foreground">No answer yet</p>}
          <AnswerBox question={q} supabase={supabase} demo={demo} onAnswered={replace} />
        </div>
      ))}
      {list.length > 3 && !all && (
        <button className="link-btn self-start text-sm" onClick={() => setAll(true)}>
          All {list.length} questions
        </button>
      )}
      {asking ? (
        <div className="flex gap-2">
          <input
            className="field min-w-0 flex-1"
            autoFocus
            maxLength={200}
            placeholder="Is the patio dog-friendly?"
            aria-label="Your question"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && ask()}
          />
          <button className="primary !min-h-10 shrink-0 text-sm" onClick={ask}>
            Ask
          </button>
        </div>
      ) : (
        <button className="secondary !min-h-10 self-start text-sm" onClick={() => setAsking(true)}>
          Ask a question
        </button>
      )}
    </section>
  )
}

export function MenuWishes({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [mine, setMine] = useState<Set<Wish>>(new Set(demo ? (['vegan'] as Wish[]) : []))
  const [totals, setTotals] = useState<Partial<Record<Wish, number>>>(demo ? { vegan: 6, late: 4 } : {})
  useEffect(() => {
    if (demo) return
    let live = true
    Promise.all([
      supabase.from('restaurant_wishes').select('wish').eq('restaurant_id', restaurantId),
      supabase.rpc('restaurant_wish_totals', { target: restaurantId }),
    ]).then(([own, sums]: any[]) => {
      if (!live) return
      setMine(new Set((own.data ?? []).map((r: any) => r.wish)))
      setTotals(sums.data ?? {})
    })
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId])
  async function toggle(wish: Wish) {
    const on = !mine.has(wish)
    setMine((s) => {
      const next = new Set(s)
      if (on) next.add(wish)
      else next.delete(wish)
      return next
    })
    if (totals[wish]) setTotals((t) => ({ ...t, [wish]: (t[wish] ?? 0) + (on ? 1 : -1) }))
    if (demo) return
    const { error } = on
      ? await supabase.from('restaurant_wishes').insert({ restaurant_id: restaurantId, wish })
      : await supabase.from('restaurant_wishes').delete().eq('restaurant_id', restaurantId).eq('wish', wish)
    if (error) toast.error(error.message)
  }
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-serif text-xl font-bold">Wish they had</h3>
      <p className="text-sm text-muted-foreground">The restaurant sees how many people want each one, never who.</p>
      <div className="flex flex-wrap gap-1.5">
        {WISHES.map(([id, label]) => (
          <button
            key={id}
            aria-pressed={mine.has(id)}
            className={`chip chip-sm ${mine.has(id) ? 'chip-active' : ''}`}
            onClick={() => toggle(id)}
          >
            {label}
            {totals[id] ? <span className="ml-1 opacity-70">{totals[id]}</span> : null}
          </button>
        ))}
      </div>
    </section>
  )
}
