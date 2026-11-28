'use client'
// #351 / #302 (Round 132): the suggestion box. Send an idea or a problem; see where each one you
// sent is (New, Planned, Building, Shipped, Not now). Owners' ones are tagged Owner for the admin.
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { haptic } from '@/lib/motion'

export const STATUS: Record<string, string> = {
  new: 'Sent',
  planned: 'Planned',
  building: 'Being built',
  shipped: 'Shipped',
  not_now: 'Not now',
}

type Sent = { id: string; body: string; status?: string; created_at: string }

export function SuggestionBox({
  supabase,
  demo,
  kind = 'general',
  page,
  title = 'Suggestions and problems',
  placeholder = 'Something broken, confusing or that you’d love?',
}: {
  supabase: any
  demo: boolean
  kind?: 'general' | 'owner'
  page: string
  title?: string
  placeholder?: string
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [mine, setMine] = useState<Sent[]>([])
  useEffect(() => {
    if (demo) return
    let live = true
    supabase
      .from('feedback')
      .select('id,body,status,created_at')
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data, error }: any) => {
        // before the Round 124 SQL there's no status column; ask again without it
        if (error)
          return supabase
            .from('feedback')
            .select('id,body,created_at')
            .order('created_at', { ascending: false })
            .limit(10)
            .then(({ data: plain }: any) => live && setMine(plain ?? []))
        if (live) setMine(data ?? [])
      })
    return () => {
      live = false
    }
  }, [demo, supabase])

  async function send() {
    const body = text.trim()
    if (!body) return
    setBusy(true)
    let error: any = null
    let row: Sent = { id: crypto.randomUUID(), body, status: 'new', created_at: new Date().toISOString() }
    if (!demo) {
      const result = await supabase
        .from('feedback')
        .insert({ body: body.slice(0, 2000), page, kind })
        .select('id,body,status,created_at')
        .single()
      error = result.error
      // older database: no kind column yet
      if (error && /kind|status|schema cache/i.test(error.message ?? '')) {
        const plain = await supabase.from('feedback').insert({ body: body.slice(0, 2000), page }).select('id,body,created_at').single()
        error = plain.error
        if (plain.data) row = plain.data
      } else if (result.data) row = result.data
    }
    setBusy(false)
    if (error) return toast.error(error.message)
    setText('')
    setMine((current) => [row, ...current].slice(0, 10))
    haptic('success')
    toast.success('Sent. You can see where it is here.')
  }

  return (
    <section className="surface settings-card">
      <h3 className="settings-heading">{title}</h3>
      <textarea
        className="field"
        aria-label={title}
        placeholder={placeholder}
        maxLength={2000}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <button className="primary" disabled={!text.trim() || busy} onClick={send}>
        {busy ? 'Sending…' : 'Send'}
      </button>
      {mine.length > 0 && (
        <div className="flex flex-col">
          <span className="mt-1 text-sm font-semibold">What you’ve sent</span>
          {mine.map((item) => (
            <div key={item.id} className="flex items-start gap-3 border-b border-border/60 py-2 last:border-0">
              <span className="min-w-0 flex-1 text-sm">{item.body}</span>
              <span className={`tag shrink-0 ${item.status === 'shipped' ? 'tag-good' : ''}`}>
                {STATUS[item.status ?? 'new'] ?? 'Sent'}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
