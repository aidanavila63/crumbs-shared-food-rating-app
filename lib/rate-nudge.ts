// #317 (Round 124): the daily job asks about visits logged "yesterday" in Toronto time.
export function yesterdayInToronto(now = Date.now()) {
  return new Date(now - 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Toronto' })
}

/** #374 (Round 144) */
export function tomorrowInToronto(now = Date.now()) {
  return new Date(now + 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Toronto' })
}
