'use client'
// #11 Reactions + comments on ratings and feed items, and #45 the group feed itself.
// One small store per group, shared through context so any card can show a reaction bar.
import { loadBlocked, onBlocksChange, withoutBlocked } from '@/lib/blocks'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { notifyMates } from '@/lib/push'

export type Reaction = { id: string; target: string; user_id: string; emoji: string }
export type Comment = {
  id: string
  target: string
  user_id: string
  body: string
  created_at: string
}
export type Activity = {
  id: string
  group_id: string
  actor: string | null
  kind:
    'place_added' | 'rated' | 'visited' | 'meal_added' | 'cooked' | 'joined' | 'planned' | string
  place_id: string | null
  meal_id: string | null
  detail: Record<string, any>
  created_at: string
}

export const REACTION_EMOJI = ['❤️', '😋', '🔥', '😂', '👀']

const demoNow = Date.now()
const demoActivity = (groupId: string): Activity[] => [
  {
    id: 'a1',
    group_id: groupId,
    actor: 'demo-partner',
    kind: 'rated',
    place_id: 'demo-taco',
    meal_id: null,
    detail: { score: 5 },
    created_at: new Date(demoNow - 2 * 36e5).toISOString(),
  },
  {
    id: 'a2',
    group_id: groupId,
    actor: 'demo-user',
    kind: 'cooked',
    place_id: null,
    meal_id: 'demo-meal-1',
    detail: {},
    created_at: new Date(demoNow - 26 * 36e5).toISOString(),
  },
  {
    id: 'a3',
    group_id: groupId,
    actor: 'demo-partner',
    kind: 'place_added',
    place_id: 'demo-place',
    meal_id: null,
    detail: { status: 'Want to try' },
    created_at: new Date(demoNow - 3 * 864e5).toISOString(),
  },
]

export function useSocialStore({
  groupId,
  userId,
  supabase,
  demo,
  v4,
}: {
  groupId?: string
  userId?: string
  supabase: any
  demo: boolean
  v4: boolean
}) {
  const [reactions, setReactions] = useState<Reaction[]>([])
  const [comments, setComments] = useState<Comment[]>([])
  const [activity, setActivity] = useState<Activity[]>([])
  const enabled = !!groupId && (demo || v4)

  const load = useCallback(async () => {
    if (!groupId) return
    if (demo) {
      setActivity(demoActivity(groupId))
      setReactions([{ id: 'r1', target: 'activity:a1', user_id: 'demo-user', emoji: '🔥' }])
      setComments([
        {
          id: 'c1',
          target: 'activity:a1',
          user_id: 'demo-user',
          body: 'Told you the al pastor was the move',
          created_at: new Date(demoNow - 36e5).toISOString(),
        },
      ])
      return
    }
    if (!v4) return
    const [r, c, a] = await Promise.all([
      supabase
        .from('reactions')
        .select('id,target,user_id,emoji')
        .eq('group_id', groupId)
        .limit(2000),
      // E19: the newest 1,000 (it used to be the oldest 1,000 once a group had more)
      supabase
        .from('comments')
        .select('id,target,user_id,body,created_at')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false })
        .limit(1000),
      supabase
        .from('activity')
        .select('*')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false })
        .limit(80),
    ])
    if (!r.error) setReactions(r.data ?? [])
    if (!c.error) setComments([...(c.data ?? [])].reverse())
    if (!a.error) setActivity(a.data ?? [])
  }, [demo, groupId, supabase, v4])

  useEffect(() => {
    setReactions([])
    setComments([])
    setActivity([])
    if (!enabled) return
    load()
    if (demo) return
    // Live: reactions/comments/feed arrive as your mates add them. E19 (Round 77): each change is
    // applied as it comes (it used to reload all three lists, up to 3,000 rows, every time).
    const apply =
      <T extends { id: string }>(set: (fn: (current: T[]) => T[]) => void, keep = Infinity, newestFirst = false) =>
      (payload: any) => {
        const row = payload.new as T | undefined
        const gone = payload.old as { id?: string } | undefined
        set((current) => {
          if (payload.eventType === 'DELETE') return current.filter((x) => x.id !== gone?.id)
          if (!row?.id) return current
          const rest = current.filter((x) => x.id !== row.id)
          const next = newestFirst ? [row, ...rest] : [...rest, row]
          return next.length > keep ? (newestFirst ? next.slice(0, keep) : next.slice(-keep)) : next
        })
      }
    const channel = supabase
      .channel(`social-${groupId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reactions', filter: `group_id=eq.${groupId}` },
        apply(setReactions as any),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'comments', filter: `group_id=eq.${groupId}` },
        apply(setComments as any, 1000),
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'activity', filter: `group_id=eq.${groupId}` },
        apply(setActivity as any, 80, true),
      )
      .subscribe()
    const quietly = () => {
      load()
    }
    window.addEventListener('crumbs:refresh', quietly)
    return () => {
      window.removeEventListener('crumbs:refresh', quietly)
      supabase.removeChannel(channel)
    }
  }, [demo, enabled, groupId, load, supabase])

  const toggleReaction = useCallback(
    async (target: string, emoji: string) => {
      if (!userId || !groupId) return
      const existing = reactions.find(
        (r) => r.target === target && r.user_id === userId && r.emoji === emoji,
      )
      const before = reactions
      if (existing) setReactions((current) => current.filter((r) => r.id !== existing.id))
      else
        setReactions((current) => [
          ...current,
          { id: crypto.randomUUID(), target, user_id: userId, emoji },
        ])
      if (demo) return
      const { error } = existing
        ? await supabase.from('reactions').delete().eq('id', existing.id)
        : await supabase
            .from('reactions')
            .insert({ group_id: groupId, target, user_id: userId, emoji })
      if (error) {
        setReactions(before)
        toast.error(error.message)
      } else if (!existing) {
        // Round 91: tell whoever it belongs to (once a minute per thing, at most)
        notifyMates({ type: 'reaction', groupId, target, emoji })
      }
    },
    [demo, groupId, reactions, supabase, userId],
  )

  const addComment = useCallback(
    async (target: string, body: string) => {
      const text = body.trim().slice(0, 500)
      if (!text || !userId || !groupId) return false
      const row: Comment = {
        id: crypto.randomUUID(),
        target,
        user_id: userId,
        body: text,
        created_at: new Date().toISOString(),
      }
      setComments((current) => [...current, row])
      if (demo) return true
      const { data, error } = await supabase
        .from('comments')
        .insert({ group_id: groupId, target, user_id: userId, body: text })
        .select('id,target,user_id,body,created_at')
        .single()
      if (error) {
        setComments((current) => current.filter((c) => c.id !== row.id))
        toast.error(error.message)
        return false
      }
      setComments((current) => current.map((c) => (c.id === row.id ? data : c)))
      return true
    },
    [demo, groupId, supabase, userId],
  )

  const removeComment = useCallback(
    async (id: string) => {
      const before = comments
      setComments((current) => current.filter((c) => c.id !== id))
      if (demo) return
      const { error } = await supabase.from('comments').delete().eq('id', id)
      if (error) {
        setComments(before)
        toast.error(error.message)
      }
    },
    [comments, demo, supabase],
  )

  // #349 (Round 132): hide what people you blocked add
  const [blocked, setBlockedSet] = useState<Set<string>>(new Set())
  useEffect(() => {
    let live = true
    const refresh = () => loadBlocked(supabase, demo).then((set) => live && setBlockedSet(new Set(set)))
    refresh()
    const stop = onBlocksChange(refresh)
    return () => {
      live = false
      stop()
    }
  }, [supabase, demo])
  const shownReactions = useMemo(() => withoutBlocked(reactions, blocked, (r) => r.user_id), [reactions, blocked])
  const shownComments = useMemo(() => withoutBlocked(comments, blocked, (c) => c.user_id), [comments, blocked])
  const shownActivity = useMemo(() => withoutBlocked(activity, blocked, (a) => a.actor), [activity, blocked])

  return useMemo(
    () => ({
      enabled,
      userId,
      groupId,
      reactions: shownReactions,
      comments: shownComments,
      activity: shownActivity,
      toggleReaction,
      addComment,
      removeComment,
      reload: load,
    }),
    [
      enabled,
      userId,
      groupId,
      shownReactions,
      shownComments,
      shownActivity,
      toggleReaction,
      addComment,
      removeComment,
      load,
    ],
  )
}

export type SocialStore = ReturnType<typeof useSocialStore>

export const SocialContext = createContext<SocialStore | null>(null)
export const useSocial = () => useContext(SocialContext)
