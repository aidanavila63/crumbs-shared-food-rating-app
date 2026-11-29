'use client'
// #408 (Round 159): My order on a table menu: what you've added (change how many), the total,
// "Show the server" (big text to hold up), and "Log visit with these" (Quick log opens with the
// dishes ticked and the total as the spend). Kept on this phone; nothing goes to the kitchen.
import { useState } from 'react'
import { Minus, Plus, X } from 'lucide-react'
import type { OrderLine } from '@/lib/my-order'
import { Sheet } from './sheet'

const money = (n: number) => `$${n.toFixed(2)}`

export function MyOrder({ name, lines, total, unpriced, onChange, onClear, onLog, onClose }: {
  name: string
  lines: (OrderLine & { id: string })[]
  total: number
  unpriced: boolean
  onChange: (id: string, by: number) => void
  onClear: () => void
  onLog?: () => void
  onClose: () => void
}) {
  const [server, setServer] = useState(false)
  if (server)
    return (
      <div role="dialog" aria-label="My order, for the server" className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-white p-6 text-[#111]">
        <button type="button" className="icon-btn self-end" aria-label="Close" onClick={() => setServer(false)}><X /></button>
        <p className="m-0 text-xl font-semibold text-[#555]">Hi! We’d like:</p>
        <ul className="m-0 mt-4 flex list-none flex-col gap-4 p-0">
          {lines.map((l) => (
            <li key={l.id} className="text-[34px] font-extrabold leading-tight">
              {l.n > 1 && <span className="text-[#7B2D5B]">{l.n} × </span>}{l.name}
            </li>
          ))}
        </ul>
      </div>
    )
  return (
    <Sheet label="My order" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="font-serif text-2xl">My order</h2>
          <p className="m-0 text-sm text-muted-foreground">At {name}. Only on this phone, nothing is sent to the kitchen.</p>
        </div>
        <div className="flex flex-col">
          {lines.map((l) => (
            <div key={l.id} className="flex items-center gap-3 border-b border-[var(--border)] py-2.5 last:border-0">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{l.name}</span>
                {l.price !== null && <span className="block text-sm text-muted-foreground">{l.sized ? 'from ' : ''}{money(l.price)}{l.n > 1 ? ' each' : ''}{l.sized ? ' (tell your server the size)' : ''}</span>}
              </span>
              <button type="button" className="icon-btn !h-9 !w-9" aria-label={`One less ${l.name}`} onClick={() => onChange(l.id, -1)}><Minus size={16} /></button>
              <span className="w-5 text-center font-bold" aria-label={`${l.n} of ${l.name}`}>{l.n}</span>
              <button type="button" className="icon-btn !h-9 !w-9" aria-label={`One more ${l.name}`} onClick={() => onChange(l.id, 1)}><Plus size={16} /></button>
            </div>
          ))}
          {!lines.length && <p className="text-sm text-muted-foreground">Nothing yet. Tap + Add on a dish.</p>}
        </div>
        {total > 0 && (
          <p className="m-0 flex justify-between text-lg font-bold">
            <span>Total</span><span>{unpriced ? 'from ' : ''}{money(total)}</span>
          </p>
        )}
        <p className="m-0 text-xs text-muted-foreground">Before tax and tip. Prices from the restaurant’s menu on Crumbs.</p>
        {lines.length > 0 && (
          <>
            <button type="button" className="primary" onClick={() => setServer(true)}>Show the server</button>
            {onLog && <button type="button" className="secondary" onClick={onLog}>Log visit with these</button>}
            <button type="button" className="self-center text-sm font-semibold text-primary" onClick={onClear}>Clear my order</button>
          </>
        )}
      </div>
    </Sheet>
  )
}
