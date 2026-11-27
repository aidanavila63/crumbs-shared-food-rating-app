'use client'
// #322 (Round 126): a list you put in order. Drag a row by its handle, or use the arrows (they
// also work with a screen reader or a keyboard).
import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react'
import { haptic } from '@/lib/motion'

export function ReorderList<T extends { id: string }>({
  items,
  label,
  render,
  onMove,
}: {
  items: T[]
  label: (item: T) => string
  render: (item: T, index: number) => ReactNode
  onMove: (from: number, to: number) => void
}) {
  // y: where the finger went down; h: one row's height
  const [drag, setDrag] = useState<{ index: number; dy: number; y: number; h: number } | null>(null)
  const target = drag ? Math.max(0, Math.min(items.length - 1, drag.index + Math.round(drag.dy / drag.h))) : -1
  return (
    <ol className="reorder">
      {items.map((item, index) => {
        const dragging = drag?.index === index
        // rows between the dragged row and where it would land slide over to make room
        const shift =
          drag && !dragging
            ? index > drag.index && index <= target
              ? -drag.h
              : index < drag.index && index >= target
                ? drag.h
                : 0
            : 0
        return (
          <li
            key={item.id}
            className={`reorder-row ${dragging ? 'reorder-row-drag' : ''}`}
            style={{ transform: `translateY(${dragging ? drag.dy : shift}px)` }}
          >
            <span
              className="reorder-handle"
              aria-hidden="true"
              onPointerDown={(event) => {
                const row = (event.currentTarget.closest('li') as HTMLElement | null)?.offsetHeight
                event.currentTarget.setPointerCapture(event.pointerId)
                haptic('select')
                setDrag({ index, dy: 0, y: event.clientY, h: row || 56 })
              }}
              onPointerMove={(event) => drag && setDrag({ ...drag, dy: event.clientY - drag.y })}
              onPointerUp={() => {
                if (drag && target !== drag.index) onMove(drag.index, target)
                setDrag(null)
              }}
              onPointerCancel={() => setDrag(null)}
            >
              <GripVertical size={18} />
            </span>
            <span className="min-w-0 flex-1">{render(item, index)}</span>
            <button
              className="reorder-arrow"
              aria-label={`Move ${label(item)} up`}
              disabled={index === 0}
              onClick={() => onMove(index, index - 1)}
            >
              <ChevronUp size={16} />
            </button>
            <button
              className="reorder-arrow"
              aria-label={`Move ${label(item)} down`}
              disabled={index === items.length - 1}
              onClick={() => onMove(index, index + 1)}
            >
              <ChevronDown size={16} />
            </button>
          </li>
        )
      })}
    </ol>
  )
}
