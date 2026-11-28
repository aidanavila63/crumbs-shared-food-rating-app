'use client'
// #365 / #368 (Round 140): the spot at the top of Decide takes turns. Tonight's pick, a quick
// poll for the group (now and then, or whenever one is open), a patio when it's warm and clear,
// and a favourite you haven't been back to. Swipe sideways for the others; which one leads
// changes each day.
import { useEffect, useMemo, useRef, useState } from 'react'
import { BarChart3, Cake, Moon, Sun, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import type { Place, Profile } from '@/hooks/use-crumbs-data'
import { againPick, favouritesOf, lateNightPicks, nightOut, patioPick, patioWeather, pollDay, pollIdea, spotDay, spotOrder, type SpotKind } from '@/lib/spot'
import { comingBirthdays, whenText } from '@/lib/birthday'
import { openStatus } from '@/lib/place-info'
import { currentWeather, type Weather } from '@/lib/weather'
import { ROUGH, locate } from '@/lib/location'
import { haptic } from '@/lib/motion'
import { notifyMates } from '@/lib/push'
import { weatherNudgesOn } from './weather-nudge'
import { TonightCard } from './tonight-card'
import { Photo, placePhoto, placeEmoji } from './photo-first'

type Poll = {
  id: string
  group_id: string
  question: string
  options: string[]
  created_by: string | null
  created_at: string
  closes_at: string
  group_poll_votes: { user_id: string; choice: number }[]
}

const POLL_SELECT = 'id,group_id,question,options,created_by,created_at,closes_at,group_poll_votes(user_id,choice)'
const hoursLeft = (closes: string) => Math.max(0, Math.ceil((new Date(closes).getTime() - Date.now()) / 36e5))

function useOpenPoll(groupId: string, supabase: any, demo: boolean) {
  const [poll, setPoll] = useState<Poll | null>(null)
  const [loaded, setLoaded] = useState(demo)
  useEffect(() => {
    if (demo || !supabase || !groupId) return
    let live = true
    supabase
      .from('group_polls')
      .select(POLL_SELECT)
      .eq('group_id', groupId)
      .gt('closes_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .then(({ data }: any) => {
        if (!live) return
        setPoll(data?.[0] ?? null)
        setLoaded(true)
      })
    return () => {
      live = false
    }
  }, [demo, supabase, groupId])
  return { poll, setPoll, loaded }
}

function useWeather(home: { lat: number; lng: number } | null, on: boolean) {
  const [weather, setWeather] = useState<Weather | null>(null)
  useEffect(() => {
    if (!on || !weatherNudgesOn()) return
    let cancelled = false
    const load = (lat: number, lng: number) =>
      currentWeather(lat, lng)
        .then((w) => !cancelled && setWeather(w))
        .catch(() => {})
    if (home) load(home.lat, home.lng)
    else locate({ maxAge: ROUGH, ask: false }).then((fix) => fix && !cancelled && load(fix.lat, fix.lng))
    return () => {
      cancelled = true
    }
  }, [home, on])
  return weather
}

export function DecideSpot({
  places,
  members,
  groupId,
  userId,
  names,
  supabase,
  demo,
  weatherOn,
  home,
  onOpen,
}: {
  places: Place[]
  members: Profile[]
  groupId: string
  userId?: string
  names: Record<string, string>
  supabase: any
  demo: boolean
  weatherOn: boolean
  home: { lat: number; lng: number } | null
  onOpen: (place: Place) => void
}) {
  const day = spotDay()
  const { poll, setPoll } = useOpenPoll(groupId, supabase, demo)
  const weather = useWeather(home, weatherOn)
  const patio = useMemo(() => (patioWeather(weather) ? patioPick(places, day) : null), [weather, places, day])
  const again = useMemo(() => againPick(places, day), [places, day])
  // #374 / #380 (Round 144)
  const birthday = useMemo(() => comingBirthdays(members, userId, new Date())[0] ?? null, [members, userId])
  const birthdayPlaces = useMemo(() => (birthday ? favouritesOf(places, birthday.member.id) : []), [birthday, places])
  const late = useMemo(() => (nightOut() ? lateNightPicks(places, (p) => openStatus(p.opening_hours)?.open ?? null) : []), [places])
  const solo = members.length < 2
  const order = useMemo(() => {
    const available: SpotKind[] = ['tonight']
    if (!solo && (poll || pollDay(day))) available.push('poll')
    if (patio) available.push('patio')
    if (again) available.push('again')
    if (birthday) available.push('birthday')
    if (late.length) available.push('late')
    return spotOrder(available, day, !!poll)
  }, [solo, poll, day, patio, again, birthday, late])

  const track = useRef<HTMLDivElement>(null)
  const [count, setCount] = useState(0)
  const [at, setAt] = useState(0)
  // slots that render nothing (Tonight hidden for today) don't count
  useEffect(() => {
    const el = track.current
    if (!el) return
    const measure = () => setCount(el.querySelectorAll(':scope > .spot-slot:not(:empty)').length)
    const watch = new MutationObserver(measure)
    watch.observe(el, { childList: true, subtree: true })
    const first = requestAnimationFrame(measure)
    return () => {
      cancelAnimationFrame(first)
      watch.disconnect()
    }
  }, [order])
  function onScroll() {
    const el = track.current
    if (!el) return
    const slots = [...el.querySelectorAll<HTMLElement>(':scope > .spot-slot:not(:empty)')]
    const left = el.scrollLeft
    const i = slots.findIndex((s) => Math.abs(s.offsetLeft - el.offsetLeft - left) < s.offsetWidth / 2)
    if (i >= 0 && i !== at) setAt(i)
  }

  return (
    <div className="spot">
      <div ref={track} className="spot-track" onScroll={onScroll}>
        {order.map((kind) => (
          <div key={kind} className="spot-slot">
            {kind === 'tonight' && <TonightCard places={places} members={members} onOpen={onOpen} home={home} />}
            {kind === 'poll' && (
              <PollCard
                poll={poll}
                places={places}
                day={day}
                groupId={groupId}
                userId={userId}
                names={names}
                supabase={supabase}
                demo={demo}
                onPoll={setPoll}
              />
            )}
            {kind === 'patio' && patio && weather && <PatioCard place={patio} temp={Math.round(weather.temp)} onOpen={onOpen} />}
            {kind === 'again' && again && <AgainCard place={again.place} months={again.months} onOpen={onOpen} />}
            {kind === 'birthday' && birthday && (
              <ListCard
                icon={<Cake size={14} aria-hidden="true" />}
                label={`Birthday ${whenText(birthday.days)}`}
                title={`It's ${birthday.member.display_name}'s birthday ${whenText(birthday.days)} 🎂`}
                sub={birthdayPlaces.length ? 'Their favourites here:' : 'Pick somewhere they’ll love.'}
                places={birthdayPlaces}
                onOpen={onOpen}
              />
            )}
            {kind === 'late' && (
              <ListCard
                icon={<Moon size={14} aria-hidden="true" />}
                label="Night out"
                title="Still open tonight"
                sub="From your list and places you rate 4 or more."
                places={late}
                onOpen={onOpen}
                dark
              />
            )}
          </div>
        ))}
      </div>
      {count > 1 && (
        <div className="spot-dots" aria-hidden="true">
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className={i === at ? 'spot-dot-on' : ''} />
          ))}
        </div>
      )}
    </div>
  )
}

function PollCard({
  poll,
  places,
  day,
  groupId,
  userId,
  names,
  supabase,
  demo,
  onPoll,
}: {
  poll: Poll | null
  places: Place[]
  day: number
  groupId: string
  userId?: string
  names: Record<string, string>
  supabase: any
  demo: boolean
  onPoll: (poll: Poll | null) => void
}) {
  const [skip, setSkip] = useState(0)
  const [writing, setWriting] = useState(false)
  const idea = useMemo(() => pollIdea(places, day, skip), [places, day, skip])
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])

  async function ask(q: string, opts: string[]) {
    const clean = opts.map((o) => o.trim().slice(0, 40)).filter(Boolean)
    const text = q.trim().slice(0, 120)
    if (text.length < 3 || clean.length < 2) return toast('Add a question and two answers')
    haptic('success')
    const row = { group_id: groupId, question: text, options: clean.slice(0, 4) }
    if (demo) {
      onPoll({ ...row, id: crypto.randomUUID(), created_by: userId ?? null, created_at: new Date().toISOString(), closes_at: new Date(Date.now() + 864e5).toISOString(), group_poll_votes: [] })
      return
    }
    const { data, error } = await supabase.from('group_polls').insert(row).select(POLL_SELECT).single()
    if (error) return toast.error(error.message)
    onPoll(data)
    setWriting(false)
    notifyMates({ type: 'poll', poll: data.id })
  }
  async function vote(choice: number) {
    if (!poll || !userId) return
    haptic('select')
    const votes = [...poll.group_poll_votes.filter((v) => v.user_id !== userId), { user_id: userId, choice }]
    onPoll({ ...poll, group_poll_votes: votes })
    if (demo) return
    const { error } = await supabase.from('group_poll_votes').upsert({ poll_id: poll.id, choice }, { onConflict: 'poll_id,user_id' })
    if (error) toast.error(error.message)
  }
  async function end() {
    if (!poll) return
    onPoll(null)
    if (!demo) await supabase.from('group_polls').delete().eq('id', poll.id)
  }

  if (poll) {
    const total = poll.group_poll_votes.length
    const mine = poll.group_poll_votes.find((v) => v.user_id === userId)?.choice
    const top = Math.max(0, ...poll.options.map((_, i) => poll.group_poll_votes.filter((v) => v.choice === i).length))
    return (
      <div className="spot-card spot-poll">
        <p className="spot-label">
          <BarChart3 size={14} aria-hidden="true" /> {poll.created_by === userId ? 'You asked' : `${names[poll.created_by ?? ''] ?? 'Someone'} asked`}
        </p>
        <p className="spot-title">{poll.question}</p>
        <div className="flex flex-col gap-2">
          {poll.options.map((option, i) => {
            const votes = poll.group_poll_votes.filter((v) => v.choice === i)
            const share = total ? votes.length / total : 0
            return (
              <button key={i} className={`poll-option ${mine === i ? 'poll-mine' : ''} ${total && votes.length === top ? 'poll-lead' : ''}`} aria-pressed={mine === i} onClick={() => vote(i)}>
                <span className="poll-fill" style={{ width: `${mine === undefined ? 0 : share * 100}%` }} aria-hidden="true" />
                <span className="relative flex-1 text-left font-semibold">{option}</span>
                {mine !== undefined && (
                  <span className="relative text-sm">
                    {votes.map((v) => (names[v.user_id] ?? '?').slice(0, 1).toUpperCase()).join(' ')} {Math.round(share * 100)}%
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <p className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {mine === undefined ? 'Vote to see results' : `${total} vote${total === 1 ? '' : 's'}`} · closes in {hoursLeft(poll.closes_at)} h
          </span>
          {poll.created_by === userId && (
            <button className="link-btn" onClick={end}>
              End poll
            </button>
          )}
        </p>
      </div>
    )
  }
  return (
    <div className="spot-card spot-poll">
      <p className="spot-label">
        <BarChart3 size={14} aria-hidden="true" /> Ask the group
      </p>
      {writing ? (
        <div className="flex flex-col gap-2">
          <input className="field" maxLength={120} placeholder="Where should we go Friday?" aria-label="Question" value={question} onChange={(e) => setQuestion(e.target.value)} />
          {options.map((o, i) => (
            <input
              key={i}
              className="field"
              maxLength={40}
              placeholder={`Answer ${i + 1}`}
              aria-label={`Answer ${i + 1}`}
              value={o}
              onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))}
            />
          ))}
          <div className="flex gap-2">
            {options.length < 4 && (
              <button className="secondary !min-h-10 text-sm" onClick={() => setOptions([...options, ''])}>
                Add an answer
              </button>
            )}
            <button className="primary !min-h-10 flex-1 text-sm" onClick={() => ask(question, options)}>
              Ask
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="spot-title">{idea.question}</p>
          <p className="text-sm text-muted-foreground">Everyone gets one tap to answer. It closes in a day.</p>
          <div className="mt-3 flex gap-2">
            <button className="primary !min-h-10 flex-1 text-sm" onClick={() => ask(idea.question, idea.options)}>
              Ask the group
            </button>
            <button className="secondary !min-h-10 text-sm" onClick={() => setSkip(skip + 1)}>
              Another
            </button>
            <button className="secondary !min-h-10 text-sm" onClick={() => setWriting(true)}>
              Write one
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function PatioCard({ place, temp, onOpen }: { place: Place; temp: number; onOpen: (place: Place) => void }) {
  return (
    <button className="spot-card spot-photo-card" onClick={() => onOpen(place)}>
      <Photo path={placePhoto(place)} seed={place.name} emoji={placeEmoji(place)} alt="" className="spot-photo" />
      <span className="spot-photo-text">
        <span className="spot-label spot-label-light">
          <Sun size={14} aria-hidden="true" /> {temp}° and clear
        </span>
        <span className="spot-title text-white">Patio at {place.name}?</span>
        <span className="text-sm text-white/85">{place.status === 'Want to try' ? 'On your list, with a patio.' : 'You liked it, and it has a patio.'}</span>
      </span>
    </button>
  )
}

function AgainCard({ place, months, onOpen }: { place: Place; months: number; onOpen: (place: Place) => void }) {
  return (
    <button className="spot-card spot-photo-card" onClick={() => onOpen(place)}>
      <Photo path={placePhoto(place)} seed={place.name} emoji={placeEmoji(place)} alt="" className="spot-photo" />
      <span className="spot-photo-text">
        <span className="spot-label spot-label-light">
          <Undo2 size={14} aria-hidden="true" /> Been a while
        </span>
        <span className="spot-title text-white">Back to {place.name}?</span>
        <span className="text-sm text-white/85">You loved it. Last time was {months} months ago.</span>
      </span>
    </button>
  )
}

function ListCard({
  icon,
  label,
  title,
  sub,
  places,
  onOpen,
  dark = false,
}: {
  icon: React.ReactNode
  label: string
  title: string
  sub: string
  places: Place[]
  onOpen: (place: Place) => void
  dark?: boolean
}) {
  return (
    <div className={`spot-card ${dark ? 'spot-night' : 'spot-party'}`}>
      <p className={`spot-label ${dark ? 'spot-label-light' : ''}`}>
        {icon} {label}
      </p>
      <p className="spot-title">{title}</p>
      <p className={`text-sm ${dark ? 'text-white/80' : 'text-muted-foreground'}`}>{sub}</p>
      <div className="mt-1 flex flex-col gap-2">
        {places.map((p) => (
          <button key={p.id} className="spot-row" onClick={() => onOpen(p)}>
            <Photo path={placePhoto(p)} seed={p.name} emoji={placeEmoji(p)} alt="" className="spot-row-photo" />
            <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
            <span className="text-xs opacity-75">{p.cuisine}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
