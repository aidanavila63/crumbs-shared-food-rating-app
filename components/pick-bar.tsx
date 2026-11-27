'use client'
// #318 (Round 126): choose several places on Places, then add them to a list, mark them Been or
// delete them together.
import { useState } from 'react'
import { Check, ListPlus, Trash2, X } from 'lucide-react'
import type { List } from '@/hooks/use-crumbs-data'
import { Sheet } from './sheet'
import { DnCard, DnRow } from './diner-ui'

export function PickBar({
  count,
  lists,
  onList,
  onBeen,
  onDelete,
  onDone,
}: {
  count: number
  lists: List[]
  onList: (list: List) => void
  onBeen: () => void
  onDelete: () => void
  onDone: () => void
}) {
  const [choosing, setChoosing] = useState(false)
  const none = count === 0
  return (
    <>
      <div className="pick-bar" role="toolbar" aria-label="Chosen places">
        <span className="pick-count" aria-live="polite">
          {none ? 'Tap places to choose' : `${count} chosen`}
        </span>
        <button className="pick-btn" disabled={none || !lists.length} onClick={() => setChoosing(true)}>
          <ListPlus size={18} aria-hidden="true" />
          List
        </button>
        <button className="pick-btn" disabled={none} onClick={onBeen}>
          <Check size={18} aria-hidden="true" />
          Been
        </button>
        <button className="pick-btn pick-btn-danger" disabled={none} onClick={onDelete}>
          <Trash2 size={18} aria-hidden="true" />
          Delete
        </button>
        <button className="pick-done" aria-label="Done choosing" onClick={onDone}>
          <X size={18} />
        </button>
      </div>
      {choosing && (
        <Sheet label="Add to a list" onClose={() => setChoosing(false)}>
          <h2 className="mb-3 font-serif text-2xl font-bold">Add {count} to a list</h2>
          <DnCard>
            {lists.map((list) => (
              <DnRow
                key={list.id}
                icon={<span aria-hidden="true">{list.emoji}</span>}
                title={list.name}
                right={<span className="text-sm text-muted-foreground">{list.list_places?.length ?? 0}</span>}
                onClick={() => {
                  setChoosing(false)
                  onList(list)
                }}
              />
            ))}
          </DnCard>
        </Sheet>
      )}
    </>
  )
}
