'use client'
// #399 (Round 158): the bill-folder card's page. Two things: log this visit on Crumbs (the same
// link as the table menu's Log visit), and a private note to the restaurant (stars and a few
// words) that only its team reads, without your name. Signed-out people sign in first; what they
// typed is kept on the phone until they're back.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, Lock, Star } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase'
import { isDemo } from '@/lib/demo'
import { logLink, rememberPendingAdd } from '@/lib/pending-add'
import { photoUrl } from '@/lib/photos'
import { restaurantPath, type PublicRestaurant } from '@/lib/public-page'
import { SignInForm } from './sign-in-form'
import { Wordmark } from './wordmark'

const draftKey = (id: string) => `crumbs-note-${id}`

export function ThanksPage({ data }: { data: PublicRestaurant }) {
  const [stars, setStars] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [signing, setSigning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const path = data.city && data.slug ? restaurantPath(data.city, data.slug) : '/'
  useEffect(() => {
    // a note typed before signing in comes back
    try {
      const raw = localStorage.getItem(draftKey(data.id))
      if (raw) {
        const d = JSON.parse(raw) as { stars: number | null; note: string }
        setTimeout(() => {
          setStars(d.stars ?? null)
          setNote(d.note ?? '')
        }, 0)
      }
    } catch {}
    if (isDemo()) {
      setTimeout(() => setSignedIn(true), 0)
      return
    }
    createClient().auth.getUser().then(({ data: auth }) => setSignedIn(!!auth.user))
  }, [data.id])
  function keep(next: { stars?: number | null; note?: string }) {
    const d = { stars: next.stars !== undefined ? next.stars : stars, note: next.note ?? note }
    if (next.stars !== undefined) setStars(next.stars)
    if (next.note !== undefined) setNote(next.note)
    try {
      localStorage.setItem(draftKey(data.id), JSON.stringify(d))
    } catch {}
  }
  async function send() {
    if (!note.trim()) return toast.error('Write a few words')
    if (!signedIn) return setSigning(true)
    setBusy(true)
    try {
      if (!isDemo()) {
        const { error } = await createClient().rpc('send_restaurant_note', { target: data.id, note_stars: stars, note: note.trim() })
        if (error) throw new Error(/send_restaurant_note|schema cache|PGRST20/i.test(error.message ?? '') ? 'This isn’t switched on yet' : error.message)
      }
      try {
        localStorage.removeItem(draftKey(data.id))
      } catch {}
      setSent(true)
    } catch (error: any) {
      toast.error(error?.message || 'Could not send that')
    } finally {
      setBusy(false)
    }
  }
  const logo = photoUrl(data.logo_path)

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 pb-10 pt-[max(2rem,env(safe-area-inset-top))]">
      <header className="flex flex-col items-center gap-3 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logo && <img src={logo} alt="" className="size-16 rounded-2xl object-cover" />}
        <p className="m-0 text-sm font-semibold uppercase tracking-[0.14em] text-primary">Thanks for coming</p>
        <h1 className="m-0 font-serif text-4xl leading-tight">{data.name}</h1>
      </header>

      <button type="button" className="primary !min-h-14 text-base" onClick={() => { rememberPendingAdd(data.id, true); window.location.href = logLink(data.id) }}>
        <Check size={20} /> Log this visit on Crumbs
      </button>

      {/* only a restaurant on Crumbs (claimed) has a team to read it; the demo shows it too */}
      {(data.claimed || isDemo()) && (
        <section className="surface flex flex-col gap-3">
          <h2 className="m-0 font-serif text-2xl">Tell them privately</h2>
          {sent ? (
            <p className="m-0 text-[15px]">Sent. Only {data.name}’s team reads it, and they don’t see your name.</p>
          ) : (
            <>
              <div className="flex justify-center gap-2" role="radiogroup" aria-label="How was it?">
                {[1, 2, 3, 4, 5].map((i) => (
                  <button key={i} type="button" role="radio" aria-checked={stars === i} aria-label={`${i} out of 5`}
                    className="flex size-11 items-center justify-center rounded-full" onClick={() => keep({ stars: stars === i ? null : i })}>
                    <Star size={30} className={stars !== null && i <= stars ? 'fill-[#E9A23B] text-[#E9A23B]' : 'text-[#C9C3B8]'} />
                  </button>
                ))}
              </div>
              <textarea className="field min-h-28" maxLength={600} placeholder="What went well, or what could be better" value={note}
                aria-label={`A note to ${data.name}`} onChange={(e) => keep({ note: e.target.value })} />
              <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground"><Lock size={13} aria-hidden="true" /> Only the restaurant’s team reads it. Not your name.</p>
              {signing && !signedIn ? (
                <div className="flex flex-col gap-2">
                  <p className="m-0 text-sm text-muted-foreground">Sign in to send it. You’ll come back here with your note kept.</p>
                  <SignInForm supabase={createClient()} next={`${path}/thanks`} />
                </div>
              ) : (
                <button type="button" className="secondary" disabled={busy || !note.trim()} onClick={send}>
                  {busy ? 'Sending…' : 'Send'}
                </button>
              )}
            </>
          )}
        </section>
      )}

      <footer className="mt-auto flex flex-col items-center gap-3 text-sm">
        <Link href={`${path}/menu`} className="font-semibold text-primary">See the menu</Link>
        <Link href="/" aria-label="Crumbs"><Wordmark height={22} /></Link>
      </footer>
    </main>
  )
}
