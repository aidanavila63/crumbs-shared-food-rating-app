'use client'
// O6 (Round 95): hand over or share a restaurant page. Managers invite someone by their Crumbs
// handle; they accept on their profile; anyone running the page can take someone off or leave
// (the last one leaving makes the page unclaimed again).
// #404 (Round 158): what each person can do (Menu, Specials & news, Hours, Live wait, Questions &
// tips, Numbers, Team, Page details), picked when inviting and changed any time; Take off revokes.
// Someone always keeps everything, and you can only hand out what you can do yourself.
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { UserMinus, UserPlus } from 'lucide-react'
import { haptic } from '@/lib/motion'
import { askConfirm } from '@/lib/ask'
import { AREAS, AREA_IDS, areasText, canDo, cleanAreas, type Area } from '@/lib/team'
import { OsCheck, OsField, OsGroup, OsPageHead, OsRow, OsToggleRow } from './owner-ui'
import { Sheet } from './sheet'

type Person = { id: string; name: string; handle: string | null; me?: boolean; can?: Area[] | null }
type Team = { managers: Person[]; invites: Person[]; mine?: Area[] | null }
const notReady = (error: any) => /owner_team|owner_invite|owner_set_permissions|schema cache|PGRST202/i.test(error?.message ?? '')

/** Everything, or a list of areas: the checkboxes for one person. */
function AreaPicker({ value, onChange, mine }: { value: Area[] | null; onChange: (v: Area[] | null) => void; mine: Area[] | null }) {
  const all = value === null
  return (
    <>
      {mine === null && (
        <OsGroup>
          <OsToggleRow title="Everything" sub={all ? 'The same as you, including the team' : 'Only what’s ticked below'} on={all}
            onChange={(on) => onChange(on ? null : ['menu'])} />
        </OsGroup>
      )}
      {!all && (
        <OsGroup label="What they can do">
          {AREAS.filter(([id]) => canDo(mine, id)).map(([id, label, sub]) => (
            <OsCheck key={id} label={label} sub={sub} checked={value!.includes(id)}
              onChange={(on) => onChange(cleanAreas(on ? [...value!, id] : value!.filter((a) => a !== id)) ?? [...AREA_IDS])} />
          ))}
        </OsGroup>
      )}
    </>
  )
}

export function OwnerTeam({
  restaurantId,
  name,
  supabase,
  demo,
  onLeft,
}: {
  restaurantId: string
  name: string
  supabase: any
  demo: boolean
  onLeft: () => void
}) {
  const [team, setTeam] = useState<Team | null>(
    demo ? { managers: [{ id: 'me', name: 'Jordan', handle: 'jordan', me: true, can: null }, { id: 'sam', name: 'Sam Lee', handle: 'samcooks', can: ['menu', 'wait'] }], invites: [], mine: null } : null,
  )
  const [handle, setHandle] = useState('')
  const [inviteCan, setInviteCan] = useState<Area[] | null>(['menu', 'specials', 'wait'])
  const [open, setOpen] = useState<Person | null>(null)
  const [draft, setDraft] = useState<Area[] | null>(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    if (demo) return
    const { data, error } = await supabase.rpc('owner_team', { target: restaurantId })
    if (!error) setTeam(data)
  }, [demo, supabase, restaurantId])
  useEffect(() => {
    Promise.resolve().then(load)
  }, [load])
  if (!team) return null
  const mine = (team.mine ?? null) as Area[] | null
  const canTeam = canDo(mine, 'team')

  async function invite() {
    const who = handle.trim()
    if (!who) return
    if (inviteCan && !inviteCan.length) return toast.error('Tick at least one thing they can do')
    if (demo) return toast('Not available in demo mode')
    setBusy(true)
    const { data, error } = await supabase.rpc('owner_invite_manager', { target: restaurantId, who, areas: inviteCan })
    setBusy(false)
    if (error) return toast.error(notReady(error) ? 'This isn’t switched on yet' : error.message)
    haptic('success')
    toast.success(`Invited ${data?.name ?? 'them'}. They say yes on their profile`)
    setHandle('')
    load()
  }
  async function savePerson() {
    if (!open) return
    if (draft && !draft.length) return toast.error('Tick at least one thing they can do')
    setBusy(true)
    try {
      if (!demo) {
        const { error } = await supabase.rpc('owner_set_permissions', { target: restaurantId, person: open.id, areas: draft })
        if (error) throw new Error(notReady(error) ? 'Permissions aren’t switched on yet' : error.message)
      }
      setTeam((t) => t && { ...t, managers: t.managers.map((m) => (m.id === open.id ? { ...m, can: draft } : m)) })
      haptic('success')
      toast.success('Saved')
      setOpen(null)
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that')
    } finally {
      setBusy(false)
    }
  }
  async function remove(person: Person, invite = false) {
    const last = person.me && team!.managers.length === 1
    const question = person.me
      ? last
        ? `Leave ${name}? You’re the only one running it, so it goes back to being unclaimed.`
        : `Leave ${name}? The others keep running it.`
      : invite
        ? `Cancel the invite to ${person.name}?`
        : `Take ${person.name} off ${name}? They lose access straight away.`
    if (!(await askConfirm(question, { confirm: person.me ? 'Leave' : invite ? 'Cancel invite' : 'Take off', danger: true }))) return
    if (demo) return toast('Not available in demo mode')
    const { error } = await supabase.rpc('owner_remove_manager', { target: restaurantId, person: person.id })
    if (error) return toast.error(error.message)
    toast.success(person.me ? `You left ${name}` : invite ? 'Invite cancelled' : `${person.name} is off ${name}`)
    setOpen(null)
    if (person.me) onLeft()
    else load()
  }

  return (
    <>
      <OsGroup label="Who runs this page" note={canTeam ? 'Tap someone to change what they can do, or take them off.' : undefined}>
        {team.managers.map((p) => (
          <OsRow key={p.id} title={`${p.me ? 'You' : p.name}${p.handle ? ` · @${p.handle}` : ''}`} sub={areasText(p.can)}
            onClick={p.me ? () => remove(p) : canTeam ? () => { setOpen(p); setDraft(p.can ?? null) } : undefined}
            right={p.me ? <span className="os-value">Leave</span> : canTeam ? undefined : null} />
        ))}
        {team.invites.map((p) => (
          <OsRow key={p.id} title={`${p.name}${p.handle ? ` · @${p.handle}` : ''}`} sub={`Invited · ${areasText(p.can)}`}
            onClick={canTeam ? () => remove(p, true) : undefined} right={canTeam ? <span className="os-value">Cancel</span> : null} />
        ))}
      </OsGroup>

      {canTeam && (
        <section className="flex flex-col gap-3">
          <h3 className="font-serif text-xl font-bold">Invite someone</h3>
          <p className="os-note !px-0">By their Crumbs handle (Profile › Public profile). They say yes on their profile.</p>
          <OsField label="Their handle">
            <input className="field" placeholder="@handle" value={handle} onChange={(e) => setHandle(e.target.value)} />
          </OsField>
          <AreaPicker value={inviteCan} onChange={setInviteCan} mine={mine} />
          <button type="button" className="primary" disabled={busy || !handle.trim()} onClick={invite}>
            <UserPlus size={18} /> Invite
          </button>
        </section>
      )}

      {open && (
        <Sheet label={open.name} page onClose={() => setOpen(null)}>
          <div className="os-shell !gap-5 !pb-4">
            <OsPageHead title={open.name} action={<button type="button" className="os-pill-btn" disabled={busy} onClick={savePerson}>Save</button>} />
            <AreaPicker value={draft} onChange={setDraft} mine={mine} />
            <OsGroup>
              <OsRow icon={<UserMinus size={18} className="text-[#B3261E]" />} title="Take off this page" sub="They lose access straight away" danger onClick={() => remove(open)} right={null} />
            </OsGroup>
          </div>
        </Sheet>
      )}
    </>
  )
}

type Invite = { restaurant_id: string; name: string; by: string }

/** On your profile: "Maya invited you to help run Hana Ramen" → Yes / No thanks. */
export function ManagerInvites({ supabase, demo }: { supabase: any; demo: boolean }) {
  const [invites, setInvites] = useState<Invite[]>([])
  useEffect(() => {
    if (demo) return
    let live = true
    Promise.resolve(supabase.rpc('my_manager_invites'))
      .then(({ data, error }: any) => live && !error && Array.isArray(data) && setInvites(data))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [demo, supabase])
  if (!invites.length) return null
  async function answer(invite: Invite, yes: boolean) {
    const { error } = await supabase.rpc('answer_manager_invite', { target: invite.restaurant_id, yes })
    if (error) return toast.error(error.message)
    setInvites((all) => all.filter((i) => i.restaurant_id !== invite.restaurant_id))
    if (yes) {
      haptic('success')
      toast.success(`You help run ${invite.name} now. It’s under Your restaurants`)
      setTimeout(() => window.location.reload(), 1200)
    }
  }
  return (
    <div className="flex flex-col gap-2">
      {invites.map((i) => (
        <div key={i.restaurant_id} className="surface flex flex-col gap-2 text-sm">
          <p>
            <strong>{i.by}</strong> invited you to help run <strong>{i.name}</strong> on Crumbs.
          </p>
          <div className="flex gap-2">
            <button className="primary flex-1 !min-h-10 text-sm" onClick={() => answer(i, true)}>
              Yes
            </button>
            <button className="secondary flex-1 !min-h-10 text-sm" onClick={() => answer(i, false)}>
              No thanks
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
