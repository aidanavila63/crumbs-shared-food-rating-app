'use client'
// #374 (Round 150): right after a new account is made, one "A bit about you" screen: your name
// (filled in from Google when there is one) and your birthday (month and day, optional). Asked
// once; both can be changed later in Settings. Google only shares a birthday with an extra
// permission Google has to review, so Crumbs asks here instead.
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { MONTHS, birthdayValue } from '@/lib/birthday'
import { haptic } from '@/lib/motion'
import { isOffline } from '@/lib/offline-drafts'
import { OnGroup, OnboardPage, TopPill } from './onboarding'

/** Accounts made from this day on get the screen; everyone else can add a birthday in Settings. */
const SINCE = '2026-11-28'

/** Round 165: once answered, this phone remembers, so opening Crumbs doesn't wait to ask again. */
const KNOWN = 'crumbs-about-done'
const known = (userId: string) => {
  try {
    return localStorage.getItem(KNOWN) === userId
  } catch {
    return false
  }
}
const remember = (userId: string) => {
  try {
    localStorage.setItem(KNOWN, userId)
  } catch {}
}

type Me = { display_name: string | null; birthday: string | null }

export function useAboutYou(supabase: any, userId: string | undefined, demo: boolean) {
  const [state, setState] = useState<{ needed: boolean | null; me: Me | null }>({ needed: demo ? false : null, me: null })
  useEffect(() => {
    if (demo || !userId) return
    // answered before, or no signal (it can wait): never hold up opening the app
    if (known(userId) || isOffline()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState({ needed: false, me: null })
      return
    }
    let live = true
    supabase
      .from('profiles')
      .select('display_name,birthday,about_asked_at,created_at')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }: any) => {
        if (!live) return
        // before the Round 150 SQL (no column): never block anyone
        if (error || !data) return setState({ needed: false, me: null })
        const needed = !data.about_asked_at && String(data.created_at ?? '') >= SINCE
        if (!needed) remember(userId)
        setState({ needed, me: data })
      })
    return () => {
      live = false
    }
  }, [demo, supabase, userId])
  return { needed: state.needed, me: state.me, done: () => setState((s) => ({ ...s, needed: false })) }
}

export function AboutYouScreen({
  supabase,
  userId,
  me,
  onDone,
  onSignOut,
}: {
  supabase: any
  userId: string
  me: Me | null
  onDone: () => void
  onSignOut: () => void
}) {
  const [name, setName] = useState(me?.display_name ?? '')
  const [month, setMonth] = useState(me?.birthday ? Number(me.birthday.slice(0, 2)) : 0)
  const [day, setDay] = useState(me?.birthday ? Number(me.birthday.slice(3, 5)) : 0)
  const [busy, setBusy] = useState(false)
  const birthday = month && day ? birthdayValue(month, day) : null
  const halfDone = (month || day) && !birthday
  async function save(skip: boolean) {
    const clean = name.replace(/\s+/g, ' ').trim().slice(0, 40)
    if (!skip && !clean) return toast('Add the name your friends know you by')
    setBusy(true)
    const changes: Record<string, unknown> = { about_asked_at: new Date().toISOString() }
    if (!skip) {
      changes.display_name = clean
      changes.birthday = birthday
    }
    const { error } = await supabase.from('profiles').update(changes).eq('id', userId)
    setBusy(false)
    if (error) return toast.error(error.message)
    haptic('success')
    onDone()
  }
  return (
    <OnboardPage right={<TopPill onClick={onSignOut}>Sign out</TopPill>}>
      <div className="flex flex-col gap-3">
        <h1 className="onboard-title">A bit about you</h1>
        <p className="onboard-lead">Your groups see these. You can change them any time in Settings.</p>
      </div>
      <OnGroup label="Your name">
        <input
          className="field"
          aria-label="Your name"
          autoComplete="name"
          maxLength={40}
          placeholder="Maya"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </OnGroup>
      <OnGroup label="Your birthday (optional)">
        <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-2">
          <select className="field min-w-0" aria-label="Birthday month" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            <option value={0}>Month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select className="field min-w-0" aria-label="Birthday day" value={day} onChange={(e) => setDay(Number(e.target.value))}>
            <option value={0}>Day</option>
            {Array.from({ length: 31 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </div>
        <p className="m-0 text-sm text-muted-foreground">
          {halfDone ? 'Pick both the month and a day that month has.' : 'Month and day only. The day before, your groups get a reminder with your favourite places.'}
        </p>
      </OnGroup>
      <button className="primary w-full" disabled={busy || !!halfDone} onClick={() => save(false)}>
        {busy ? 'Saving…' : 'Continue'}
      </button>
      <button className="text-sm text-muted-foreground underline" disabled={busy} onClick={() => save(true)}>
        Skip for now
      </button>
    </OnboardPage>
  )
}
