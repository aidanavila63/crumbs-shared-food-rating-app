// #374 (Round 144): birthdays (month and day only). Whose is coming up in the next few days.
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "MM-DD" or null. */
export function birthdayValue(month: number, day: number) {
  if (!month || !day) return null
  const max = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
  if (day < 1 || day > max) return null
  return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Days from `today` until the next birthday on "MM-DD" (0 = today). Feb 29 counts on Feb 28 in other years. */
export function daysUntil(birthday: string, today: Date) {
  const [m, d] = birthday.split('-').map(Number)
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  for (const year of [start.getFullYear(), start.getFullYear() + 1]) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
    const day = m === 2 && d === 29 && !leap ? 28 : d
    const date = new Date(year, m - 1, day)
    if (date >= start) return Math.round((date.getTime() - start.getTime()) / 864e5)
  }
  return 365
}

/** Members (not you) with a birthday in the next `within` days, soonest first. */
export function comingBirthdays<T extends { id: string; birthday?: string | null }>(members: T[], me: string | undefined, today: Date, within = 3) {
  return members
    .filter((m) => m.id !== me && m.birthday)
    .map((m) => ({ member: m, days: daysUntil(m.birthday!, today) }))
    .filter((x) => x.days <= within)
    .sort((a, b) => a.days - b.days)
}

export const whenText = (days: number) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`)
