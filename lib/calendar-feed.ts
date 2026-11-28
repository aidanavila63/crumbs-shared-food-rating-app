// #353 (Round 137): your groups' plans as a calendar subscription (one .ics with every plan).
import { icsDate, icsText } from './decide.ts'

export type FeedPlan = {
  id: string
  title: string
  starts_at: string
  note: string | null
  booked_under: string | null
  booking_ref: string | null
  party: number | null
  group: string | null
  place: string | null
  address: string | null
}

/** Long lines are folded at 74 characters, as calendar apps expect. */
const fold = (line: string) => line.replace(/(.{74})(?=.)/gu, '$1\r\n ')

export function feedIcs(plans: FeedPlan[], now = new Date()) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Crumbs//Plans feed//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Crumbs plans',
    'REFRESH-INTERVAL;VALUE=DURATION:PT3H',
    'X-PUBLISHED-TTL:PT3H',
  ]
  for (const plan of plans) {
    if (!plan.starts_at) continue
    const start = new Date(plan.starts_at)
    const end = new Date(start.getTime() + 2 * 36e5)
    const booking = [
      plan.booked_under ? `Booked under ${plan.booked_under}` : null,
      plan.booking_ref ? `Ref ${plan.booking_ref}` : null,
      plan.party ? `${plan.party} people` : null,
    ]
      .filter(Boolean)
      .join(' · ')
    const description = [plan.group ? `With ${plan.group}` : null, booking || null, plan.note].filter(Boolean).join('\n')
    lines.push(
      'BEGIN:VEVENT',
      `UID:${plan.id}@crumbs`,
      `DTSTAMP:${icsDate(now)}`,
      `DTSTART:${icsDate(start)}`,
      `DTEND:${icsDate(end)}`,
      `SUMMARY:${icsText(plan.title + (plan.place ? ` · ${plan.place}` : ''))}`,
      ...(plan.address ? [`LOCATION:${icsText(plan.address)}`] : []),
      ...(description ? [`DESCRIPTION:${icsText(description)}`] : []),
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}

/** The token from "<token>.ics", or null. */
export function feedToken(file: string) {
  const match = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(\.ics)?$/i.exec(file)
  return match ? match[1].toLowerCase() : null
}

/** The links to add it: webcal for Apple and most phones, and Google's own add page. */
export function feedLinks(origin: string, token: string) {
  const https = `${origin}/api/calendar/${token}.ics`
  const webcal = https.replace(/^https?:/, 'webcal:')
  return { https, webcal, google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` }
}
