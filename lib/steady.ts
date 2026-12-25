// Round 165: background updates must not be noticeable. Everything that didn't change keeps the
// same object, so React leaves it alone (no redraw, no scroll jump, no effects running again).
// Pure helpers: tests/steady.test.ts.

/** Same contents? (plain data from the database: objects, lists, text, numbers) */
export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const x = a as Record<string, unknown>
  const y = b as Record<string, unknown>
  const keys = Object.keys(x)
  return (
    keys.length === Object.keys(y).length &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(y, key) && same(x[key], y[key]))
  )
}

/** The next list, reusing every row that didn't change, and the old list itself if nothing did. */
export function steady<T extends { id: string }>(prev: T[], next: T[]): T[] {
  if (prev === next) return prev
  const before = new Map(prev.map((row) => [row.id, row]))
  const rows = next.map((row) => {
    const old = before.get(row.id)
    return old && same(old, row) ? old : row
  })
  return rows.length === prev.length && rows.every((row, i) => row === prev[i]) ? prev : rows
}

/**
 * Is this error "that table, column or function isn't there yet" (its SQL hasn't been run), rather
 * than a request that failed this once? Only the first kind may switch a feature off.
 */
export function notInstalled(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  return (
    /^(42P01|42703|42883|PGRST20[0-5])$/.test(error.code ?? '') ||
    /does not exist|schema cache/i.test(error.message ?? '')
  )
}
