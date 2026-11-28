'use client'
// #364 (Round 139): the group's rankings. A board for each kind of food and each cuisine: the top
// three on a podium, the rest with bars, and arrows for what moved since you last looked
// (remembered on this phone).
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { Place } from '@/hooks/use-crumbs-data'
import { groupBoards, rankMoves, type Board } from '@/lib/boards'
import { formatScore, type Scale } from '@/lib/ratings'
import { Photo, placePhoto, OutOf } from './photo-first'
import { foodEmoji } from '@/lib/food-emoji'

const KEY = (groupId: string) => `crumbs-boards-${groupId}`

function readSeen(groupId: string): Record<string, string[]> {
  try {
    return JSON.parse(localStorage.getItem(KEY(groupId)) ?? '{}')
  } catch {
    return {}
  }
}

export function GroupBoards({
  groupId,
  places,
  scale,
  onSelect,
}: {
  groupId: string
  places: Place[]
  scale: Scale
  onSelect: (place: Place) => void
}) {
  const boards = useMemo(() => groupBoards(places), [places])
  const [family, setFamily] = useState<'food' | 'cuisine'>(() => (boards.some((b) => b.family === 'food') ? 'food' : 'cuisine'))
  const shown = boards.filter((b) => b.family === family)
  const [picked, setPicked] = useState<string | null>(null)
  const board = shown.find((b) => b.id === picked) ?? shown[0]
  // what each board looked like the last time you opened it (read once per visit)
  const [seen] = useState(() => (typeof window === 'undefined' ? {} : readSeen(groupId)))
  useEffect(() => {
    if (!board) return
    try {
      const all = readSeen(groupId)
      all[board.id] = board.rows.map((r) => r.key)
      localStorage.setItem(KEY(groupId), JSON.stringify(all))
    } catch {}
  }, [board, groupId])

  if (!boards.length)
    return (
      <div className="surface flex flex-col items-center gap-2 py-8 text-center">
        <p className="text-4xl" aria-hidden="true">
          🏆
        </p>
        <h2 className="font-serif text-2xl">Rankings start here</h2>
        <p className="max-w-xs text-sm text-muted-foreground">
          Rate two of the same thing (two ramens, two Thai places) and your group gets its first board.
        </p>
      </div>
    )

  return (
    <div className="flex flex-col gap-3">
      <div className="board-family" role="radiogroup" aria-label="Rank by">
        {(['food', 'cuisine'] as const).map((f) => (
          <button
            key={f}
            role="radio"
            aria-checked={family === f}
            disabled={!boards.some((b) => b.family === f)}
            className={family === f ? 'board-family-on' : ''}
            onClick={() => {
              setFamily(f)
              setPicked(null)
            }}
          >
            {f === 'food' ? 'Foods' : 'Cuisines'}
          </button>
        ))}
      </div>
      <div className="board-chips" role="tablist" aria-label="Boards">
        {shown.map((b) => (
          <button
            key={b.id}
            role="tab"
            aria-selected={b.id === board?.id}
            className={`chip chip-sm ${b.id === board?.id ? 'chip-active' : ''}`}
            onClick={() => setPicked(b.id)}
          >
            <span aria-hidden="true">{b.emoji}</span> {b.label}
            <span className="opacity-70"> {b.rows.length}</span>
          </button>
        ))}
      </div>
      {board && <BoardCard key={board.id} board={board} before={seen[board.id] ?? null} scale={scale} onSelect={onSelect} />}
    </div>
  )
}

function Move({ move }: { move: number | 'new' | undefined }) {
  if (move === undefined) return null
  if (move === 'new') return <span className="board-move board-new">New</span>
  return (
    <span className={`board-move ${move > 0 ? 'board-up' : 'board-down'}`} aria-label={move > 0 ? `Up ${move}` : `Down ${-move}`}>
      {move > 0 ? '▲' : '▼'}
      {Math.abs(move)}
    </span>
  )
}

function BoardCard({
  board,
  before,
  scale,
  onSelect,
}: {
  board: Board
  before: string[] | null
  scale: Scale
  onSelect: (place: Place) => void
}) {
  const moves = rankMoves(before, board.rows.map((r) => r.key))
  const top = board.rows.slice(0, 3)
  const rest = board.rows.slice(3)
  const best = board.rows[0]?.score || 5
  const order = [1, 0, 2].filter((i) => top[i])
  return (
    <section className="board-card">
      <header className="board-head">
        <span className="board-emoji" aria-hidden="true">
          {board.emoji}
        </span>
        <span>
          <h2 className="font-serif text-2xl leading-tight">
            {board.family === 'food' ? `Best ${board.label.toLowerCase()}` : `Best ${board.label}`}
          </h2>
          <p className="text-sm text-muted-foreground">
            {board.rows.length} {board.family === 'food' ? 'dishes' : 'places'} ranked by your group
          </p>
        </span>
      </header>
      <div className="board-podium">
        {order.map((i) => {
          const row = top[i]
          return (
            <button
              key={row.key}
              className={`board-pod board-pod-${i + 1}`}
              style={{ '--rise': `${[520, 260, 60][i]}ms` } as CSSProperties}
              onClick={() => onSelect(row.place)}
            >
              <span className="board-pod-top">
                <Photo
                  path={row.photo ?? placePhoto(row.place)}
                  seed={row.title}
                  emoji={board.family === 'food' ? board.emoji : foodEmoji(row.place.cuisine, row.title)}
                  alt=""
                  className="board-pod-photo"
                />
                {i === 0 && (
                  <span className="board-crown" aria-hidden="true">
                    👑
                  </span>
                )}
                <span className="board-pod-title">{row.title}</span>
                {board.family === 'food' && <span className="board-pod-sub">{row.sub}</span>}
                <span className="board-pod-score">
                  <OutOf value={formatScore(row.score, scale)} />
                </span>
                <Move move={moves[row.key]} />
              </span>
              <span className="board-pod-block" aria-hidden="true">
                {i + 1}
              </span>
            </button>
          )
        })}
      </div>
      {rest.length > 0 && (
        <ol className="board-rest" start={4}>
          {rest.map((row, i) => (
            <li key={row.key} style={{ animationDelay: `${700 + i * 70}ms` }}>
              <button className="board-row" onClick={() => onSelect(row.place)}>
                <span className="board-n">{i + 4}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{row.title}</span>
                  <span className="board-bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(8, (row.score / best) * 100)}%`, animationDelay: `${800 + i * 70}ms` }} />
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{row.sub}</span>
                </span>
                <Move move={moves[row.key]} />
                <span className="shrink-0 text-sm font-semibold">
                  <OutOf value={formatScore(row.score, scale)} />
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
