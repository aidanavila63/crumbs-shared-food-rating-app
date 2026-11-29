// #408 (Round 159): My order on a table menu. Tap + on dishes to build what you'll order, show it
// to your server in big text, then log the visit with those dishes. Kept on this phone only (one
// order per restaurant, gone the next day); nothing is sent to the kitchen.
export type Order = { day: string; items: Record<string, number> }
/** sized: the dish has a price per size (the first size's price is used) */
export type OrderLine = { name: string; price: number | null; n: number; sized?: boolean }

const key = (restaurantId: string) => `crumbs-order-${restaurantId}`
const PENDING = 'crumbs-pending-order'
const HOURS_2 = 2 * 60 * 60 * 1000

export function readOrder(raw: string | null, today: string): Order {
  try {
    const o = raw ? (JSON.parse(raw) as Order) : null
    if (o && o.day === today && o.items && typeof o.items === 'object') return { day: today, items: o.items }
  } catch {}
  return { day: today, items: {} }
}

export function changeOrder(order: Order, id: string, by: number): Order {
  const n = Math.max(0, Math.min(20, (order.items[id] ?? 0) + by))
  const items = { ...order.items }
  if (n) items[id] = n
  else delete items[id]
  return { ...order, items }
}

export const orderCount = (order: Order) => Object.values(order.items).reduce((a, b) => a + b, 0)

/** The order as lines, in menu order, with the total. unpriced: the total isn't exact (a dish has
 * no price, or a price per size and the smallest is counted). */
export function orderLines(order: Order, dishes: { id: string; name: string; price: number | null; sized?: boolean }[]) {
  const lines: (OrderLine & { id: string })[] = []
  for (const d of dishes) if (order.items[d.id]) lines.push({ id: d.id, name: d.name, price: d.price, n: order.items[d.id], ...(d.sized ? { sized: true } : {}) })
  const total = lines.reduce((sum, l) => sum + (l.price ?? 0) * l.n, 0)
  return { lines, total: Math.round(total * 100) / 100, unpriced: lines.some((l) => l.price === null || l.sized) }
}

export function loadOrder(restaurantId: string, today: string) {
  try {
    return readOrder(localStorage.getItem(key(restaurantId)), today)
  } catch {
    return { day: today, items: {} }
  }
}
export function saveOrder(restaurantId: string, order: Order) {
  try {
    if (orderCount(order)) localStorage.setItem(key(restaurantId), JSON.stringify(order))
    else localStorage.removeItem(key(restaurantId))
  } catch {}
}

/** Log visit with these dishes: the dishes wait (2 hours) for Quick log to pick them up. */
export function rememberOrderForLog(lines: OrderLine[], now = Date.now()) {
  try {
    localStorage.setItem(PENDING, JSON.stringify({ at: now, lines }))
  } catch {}
}
export function takeOrderForLog(now = Date.now()): OrderLine[] | null {
  try {
    const raw = localStorage.getItem(PENDING)
    if (!raw) return null
    localStorage.removeItem(PENDING)
    const { at, lines } = JSON.parse(raw) as { at: number; lines: OrderLine[] }
    return now - at < HOURS_2 && Array.isArray(lines) && lines.length ? lines : null
  } catch {
    return null
  }
}
