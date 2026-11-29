// #416 (Round 159): gatherings (a potluck, dinner party, BBQ). The plain list a host can copy and
// paste anywhere: when and where, who's coming, and who brings what.
export type GatheringItem = { id: string; what: string; who: string | null }
export type GatheringRsvp = { user_id: string; answer: 'yes' | 'maybe' | 'no' }

export function gatheringText(
  g: { title: string; starts_at: string | null; at_text: string | null },
  rsvps: GatheringRsvp[],
  items: GatheringItem[],
  nameOf: (id: string) => string,
  locale?: string,
) {
  const when = g.starts_at
    ? new Date(g.starts_at).toLocaleString(locale, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : 'Date to be decided'
  const lines = [g.title, [when, g.at_text].filter(Boolean).join(' · ')]
  const of = (a: GatheringRsvp['answer']) => rsvps.filter((r) => r.answer === a).map((r) => nameOf(r.user_id))
  const yes = of('yes'), maybe = of('maybe')
  lines.push(`Coming (${yes.length}): ${yes.join(', ') || 'nobody yet'}`)
  if (maybe.length) lines.push(`Maybe (${maybe.length}): ${maybe.join(', ')}`)
  if (items.length) {
    lines.push('', 'Bringing:')
    for (const i of items) lines.push(`- ${i.what}: ${i.who ? nameOf(i.who) : 'nobody yet'}`)
  }
  return lines.join('\n')
}

/** One item per line, trimmed, no repeats (case aside), up to 40. */
export function itemsFromText(text: string) {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of text.split('\n')) {
    const what = raw.replace(/^[-*•\s]+/, '').trim().slice(0, 80)
    if (!what || seen.has(what.toLowerCase())) continue
    seen.add(what.toLowerCase())
    out.push(what)
    if (out.length === 40) break
  }
  return out
}
