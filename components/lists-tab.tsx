'use client'
import { EmptyCard, ListsArt } from './empty-art'
import { NearbyOffList, centreOf } from './nearby-off-list'
import { listEmoji } from '@/lib/group-look'
import { useShowScore } from './score-input'
import { Photo, placePhoto, placeEmoji } from './photo-first'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ReorderList } from './reorder-list'
import { moved, orderedIds } from '@/lib/list-order'
import { undoableDelete } from '@/lib/undoable'
import type { Group, List, Place } from '@/hooks/use-crumbs-data'
import { ShareList } from './share-list'
import { TripPanel } from './trip-panel'
import { smartLists } from '@/lib/smart-lists'
import { useGems } from '@/hooks/use-gems'
import { haptic } from '@/lib/motion'
import { placeAverage } from './place-card'
import { askConfirm, askText } from '@/lib/ask'
export function ListsTab({
  lists,
  places,
  userId,
  groupId,
  demo,
  supabase,
  onLists,
  onShowOnMap,
  onSelect,
  trips = true,
  groups = [],
  onPlaceAdded,
}: {
  /** a place saved from "Not on your list yet" */
  onPlaceAdded?: (place: Place) => void
  /** #136 your other groups (copy a list there) */
  groups?: Group[]
  /** #29 group setting: trips on lists */
  trips?: boolean
  lists: List[]
  places: Place[]
  userId?: string
  groupId?: string
  demo: boolean
  supabase: any
  onLists: (lists: List[]) => void
  onShowOnMap?: (listId: string) => void
  onSelect?: (place: Place) => void
}) {
  const show = useShowScore()
  const gems = useGems(places, supabase, demo)
  const smart = useMemo(() => smartLists(places, 2, { gems }), [places, gems])
  const [smartId, setSmartId] = useState<string | null>(null)
  const openSmart = smart.find((list) => list.id === smartId) ?? null
  const [listQuery, setListQuery] = useState('')
  const [onlyInList, setOnlyInList] = useState(false)
  const [order, setOrder] = useState<'Newest' | 'A–Z' | 'Biggest'>('Newest')
  const placesById = useMemo(() => new Map(places.map((place) => [place.id, place])), [places])
  const ordered = useMemo(() => {
    if (order === 'A–Z') return [...lists].sort((a, b) => a.name.localeCompare(b.name))
    if (order === 'Biggest')
      return [...lists].sort((a, b) => (b.list_places?.length ?? 0) - (a.list_places?.length ?? 0))
    return lists
  }, [lists, order])
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('♡')
  const [activeId, setActiveId] = useState<string | null>(null)
  const active = lists.find((list) => list.id === activeId) ?? null
  async function create() {
    if (!name.trim()) return
    if (demo) {
      onLists([
        ...lists,
        { id: crypto.randomUUID(), group_id: groupId!, name, emoji, list_places: [] },
      ])
    } else {
      const { data, error } = await supabase
        .from('lists')
        .insert({ group_id: groupId, name: name.trim(), emoji, created_by: userId })
        .select('*,list_places(place_id)')
        .single()
      if (error) return toast.error(error.message)
      onLists([...lists, data])
    }
    setName('')
    toast.success('List created')
  }
  async function rename(list: List) {
    const next = await askText('Rename list', list.name)
    if (!next || next === list.name) return
    if (!demo) {
      const { error } = await supabase.from('lists').update({ name: next }).eq('id', list.id)
      if (error) return toast.error(error.message)
    }
    onLists(lists.map((item) => (item.id === list.id ? { ...item, name: next } : item)))
  }
  function remove(list: List) {
    const before = lists
    undoableDelete({
      id: list.id,
      message: `Deleted ${list.name}`,
      hide: () => {
        onLists(lists.filter((item) => item.id !== list.id))
        setActiveId(null)
      },
      restore: () => onLists(before),
      commit: async () => {
        if (demo) return null
        const { error } = await supabase.from('lists').delete().eq('id', list.id)
        return error
      },
    })
  }
  // #322 (Round 126): put a list in order
  async function reorder(list: List, from: number, to: number) {
    const ids = moved(orderedIds(list.list_places), from, to)
    const before = new Map((list.list_places ?? []).map((entry) => [entry.place_id, entry.position]))
    const changed = ids.filter((id, index) => before.get(id) !== index)
    onLists(
      lists.map((item) =>
        item.id === list.id
          ? { ...item, list_places: ids.map((place_id, position) => ({ place_id, position })) }
          : item,
      ),
    )
    if (demo || !changed.length) return
    const results = await Promise.all(
      changed.map((place_id) =>
        supabase.from('list_places').update({ position: ids.indexOf(place_id) }).match({ list_id: list.id, place_id }),
      ),
    )
    const failed = results.find((result: any) => result.error)
    if (failed) toast.error(`Couldn’t save the order: ${failed.error.message}`)
  }
  async function toggle(list: List, place: Place) {
    const has = list.list_places?.some((item) => item.place_id === place.id)
    if (!demo) {
      const query = has
        ? supabase.from('list_places').delete().match({ list_id: list.id, place_id: place.id })
        : supabase
            .from('list_places')
            .insert({ list_id: list.id, place_id: place.id, added_by: userId })
      const { error } = await query
      if (error) return toast.error(error.message)
    }
    onLists(
      lists.map((item) =>
        item.id === list.id
          ? {
              ...item,
              list_places: has
                ? item.list_places?.filter((entry) => entry.place_id !== place.id)
                : [...(item.list_places ?? []), { place_id: place.id }],
            }
          : item,
      ),
    )
  }
  return (
    <section className="flex flex-col gap-4">
      {/* Round 107: the big "Lists" title above says it; this is just the new-list row */}
      <div className="pf-group py-3">
        <div className="flex gap-2">
          <input
            aria-label="New list name"
            onKeyDown={(event) => event.key === 'Enter' && create()}
            className="field"
            placeholder="Date night"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <input
            className="field field-emoji"
            aria-label="List emoji"
            value={emoji}
            maxLength={2}
            onChange={(event) => setEmoji(event.target.value)}
          />
          <button className="primary min-w-16" onClick={create}>
            Add
          </button>
        </div>
      </div>
      {!active && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Smart lists
          </p>
          <div className="smart-row">
            {smart.map((list) => (
              <button
                key={list.id}
                aria-pressed={smartId === list.id}
                className={`smart-card ${smartId === list.id ? 'smart-card-active' : ''}`}
                onClick={() => {
                  haptic('tap')
                  setSmartId(smartId === list.id ? null : list.id)
                }}
              >
                <span className="text-2xl" aria-hidden="true">
                  {list.emoji}
                </span>
                <span className="text-sm font-bold">{list.name}</span>
                <span className="text-xs text-muted-foreground">{list.places.length} places</span>
              </button>
            ))}
          </div>
          {openSmart && (
            <div key={openSmart.id} className="surface preview-pop flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">{openSmart.hint}</p>
              {openSmart.places.length ? (
                openSmart.places.map((place) => (
                  <button
                    key={place.id}
                    className="surface-soft flex items-center justify-between gap-3 text-left"
                    onClick={() => onSelect?.(place)}
                  >
                    <span className="min-w-0 truncate font-semibold">{place.name}</span>
                    <span className="shrink-0 font-serif text-lg text-primary">
                      {show(placeAverage(place))}
                    </span>
                  </button>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">Nothing here yet.</p>
              )}
            </div>
          )}
        </div>
      )}
      {!active && lists.length > 1 && (
        <div className="chip-row">
          {(['Newest', 'A–Z', 'Biggest'] as const).map((item) => (
            <button
              key={item}
              aria-pressed={order === item}
              className={`chip chip-sm ${order === item ? 'chip-active' : ''}`}
              onClick={() => setOrder(item)}
            >
              {item}
            </button>
          ))}
        </div>
      )}
      {active ? (
        <div className="surface">
          <button className="text-sm text-primary" onClick={() => setActiveId(null)}>
            Back to lists
          </button>
          <h2 className="mt-3 font-serif text-2xl font-bold">
            {active.emoji} {active.name}
          </h2>
          {trips && (
            <TripPanel
              list={active}
              lists={lists}
              places={places}
              supabase={supabase}
              demo={demo}
              onLists={onLists}
              onShowOnMap={onShowOnMap ?? (() => {})}
            />
          )}
          {(active.list_places?.length ?? 0) > 1 && active.kind !== 'crawl' && (
            <div className="mt-4 flex flex-col gap-2">
              <h3 className="card-heading">In order</h3>
              <ReorderList
                items={orderedIds(active.list_places)
                  .map((id) => places.find((place) => place.id === id))
                  .filter((place): place is Place => !!place)}
                label={(place) => place.name}
                onMove={(from, to) => reorder(active, from, to)}
                render={(place, index) => (
                  <button className="flex w-full min-w-0 items-center gap-2 text-left" onClick={() => onSelect?.(place)}>
                    <span className="reorder-num">{index + 1}</span>
                    <span className="min-w-0 truncate font-semibold">{place.name}</span>
                  </button>
                )}
              />
            </div>
          )}
          <div className="mt-4 flex gap-2">
            <input
              className="field"
              aria-label="Search places for this list"
              placeholder="Search places"
              value={listQuery}
              onChange={(event) => setListQuery(event.target.value)}
            />
            <button
              aria-pressed={onlyInList}
              className={`chip shrink-0 ${onlyInList ? 'chip-active' : ''}`}
              onClick={() => setOnlyInList(!onlyInList)}
            >
              In list
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-2">
            {[...places]
              .filter(
                (place) =>
                  (!onlyInList || active.list_places?.some((item) => item.place_id === place.id)) &&
                  `${place.name} ${place.cuisine ?? ''}`
                    .toLowerCase()
                    .includes(listQuery.trim().toLowerCase()),
              )
              .sort(
                (a, b) =>
                  Number(!!active.list_places?.some((item) => item.place_id === b.id)) -
                  Number(!!active.list_places?.some((item) => item.place_id === a.id)),
              )
              .map((place) => (
                <button
                  className="surface-soft flex min-h-11 items-center justify-between text-left"
                  key={place.id}
                  onClick={() => toggle(active, place)}
                >
                  <span>{place.name}</span>
                  <span>
                    {active.list_places?.some((item) => item.place_id === place.id)
                      ? 'Added'
                      : 'Add'}
                  </span>
                </button>
              ))}
          </div>
          {onPlaceAdded && groupId && (
            <div className="mt-4">
              <NearbyOffList
                center={
                  centreOf(
                    places.filter((p) => active.list_places?.some((i) => i.place_id === p.id)),
                  ) ?? centreOf(places)
                }
                places={places}
                supabase={supabase}
                demo={demo}
                groupId={groupId}
                userId={userId}
                addLabel="Add to list"
                onAdded={(place) => {
                  onPlaceAdded(place)
                  toggle(active, place)
                }}
              />
            </div>
          )}
          <ShareList listId={active.id} userId={userId} supabase={supabase} demo={demo} />
          <div className="mt-5 flex gap-6 text-sm">
            <button className="text-primary" onClick={() => rename(active)}>
              Rename list
            </button>
            <button className="text-destructive" onClick={() => remove(active)}>
              Delete list
            </button>
          </div>
          {groups.filter((g) => g.id !== groupId).length > 0 && (
            <div className="mt-4 flex flex-col gap-2">
              <p className="text-sm font-semibold">Copy this list to another group</p>
              <div className="chip-row">
                {groups
                  .filter((g) => g.id !== groupId)
                  .map((g) => (
                    <button
                      key={g.id}
                      className="chip chip-sm"
                      onClick={async () => {
                        if (
                          !(await askConfirm(`Copy “${active.name}” to ${g.name}?`, {
                            body: 'Places they don’t have are added as Want to try (no ratings or notes).',
                            confirm: 'Copy',
                          }))
                        )
                          return
                        if (demo) return toast.success(`Copied to ${g.name}`)
                        const { error } = await supabase.rpc('copy_list', {
                          source: active.id,
                          target_group: g.id,
                        })
                        if (error) return toast.error(error.message)
                        haptic('success')
                        toast.success(`Copied to ${g.name}`)
                      }}
                    >
                      {listEmoji(g.emoji) ? `${listEmoji(g.emoji)} ` : ''}
                      {g.name}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        // Round 107: lists as photo cards in two columns, each with a few of its places' photos
        <div className="pf-lists">
          {ordered.map((list) => {
            const inList = (list.list_places ?? [])
              .map((item) => placesById.get(item.place_id))
              .filter((place): place is Place => !!place)
            const pics = [0, 1, 2].map((i) => inList[i])
            return (
              <button
                className="pf-list"
                key={list.id}
                onClick={() => setActiveId(list.id)}
                aria-label={`Open ${list.name}`}
              >
                <span className="pf-list-collage" aria-hidden="true">
                  {pics.map((place, i) => (
                    <Photo
                      key={i}
                      path={place ? placePhoto(place) : null}
                      seed={place?.name ?? `${list.name}${i}`}
                      emoji={place ? placeEmoji(place) : ''}
                      alt=""
                      className={i === 0 ? 'pf-list-main' : ''}
                    />
                  ))}
                  {listEmoji(list.emoji) && <span className="pf-list-emoji">{listEmoji(list.emoji)}</span>}
                </span>
                <span className="pf-list-name">{list.name}</span>
                <span className="pf-list-sub">
                  {list.list_places?.length ?? 0} place{(list.list_places?.length ?? 0) === 1 ? '' : 's'}
                </span>
              </button>
            )
          })}
        </div>
      )}
      {!lists.length && !active && (
        <EmptyCard
          art={<ListsArt />}
          title="Make a list for your next craving"
          action={{
            label: 'Name your first list',
            onClick: () => document.querySelector<HTMLInputElement>('[aria-label="New list name"]')?.focus(),
          }}
        >
          Keep date nights, cheap eats and brunch spots together.
        </EmptyCard>
      )}
    </section>
  )
}
