// #35 Weather nudges. Uses Open-Meteo (free, no key, no Crumbs storage). Data: CC BY 4.0, Open-Meteo.com.
// Note: Open-Meteo's free API is for non-commercial use; revisit if Crumbs is monetized.

export type Weather = { temp: number; code: number; isDay: boolean }
export type Nudge = { emoji: string; text: string; cuisines: string[] }

const COMFORT = ['ramen', 'pho', 'soup', 'noodle', 'curry', 'hot pot', 'udon', 'stew', 'pasta']
const SUMMER = ['mexican', 'taco', 'ice cream', 'gelato', 'poke', 'salad', 'sushi', 'patio', 'bbq']

const rainy = (code: number) => (code >= 51 && code <= 67) || (code >= 80 && code <= 82)
const snowy = (code: number) => (code >= 71 && code <= 77) || code === 85 || code === 86
const stormy = (code: number) => code >= 95

/** Turns the weather into one short, obviously-weather-based suggestion (or nothing). */
export function weatherNudge(weather: Weather | null): Nudge | null {
  if (!weather) return null
  const t = Math.round(weather.temp)
  if (stormy(weather.code))
    return { emoji: '⛈️', text: 'Stormy out. Somewhere close to home tonight?', cuisines: COMFORT }
  if (snowy(weather.code))
    return { emoji: '❄️', text: 'Snowy. Something warm and cosy?', cuisines: COMFORT }
  if (rainy(weather.code))
    return { emoji: '🌧️', text: 'Rainy tonight. Soup or ramen weather.', cuisines: COMFORT }
  if (t <= 3) return { emoji: '🥶', text: `${t}° out. Hot food weather.`, cuisines: COMFORT }
  if (t >= 26) return { emoji: '☀️', text: `${t}°. Patio, tacos or ice cream?`, cuisines: SUMMER }
  if (weather.code <= 1 && t >= 15)
    return { emoji: '🌤️', text: `${t}° and clear. Nice night to walk to dinner.`, cuisines: [] }
  return null
}

/** Does this place fit the nudge? Looks at cuisine, tags and name. */
export function fitsNudge(
  place: { name: string; cuisine: string | null; tags?: string[] },
  nudge: Nudge,
) {
  if (!nudge.cuisines.length) return false
  const text = `${place.name} ${place.cuisine ?? ''} ${(place.tags ?? []).join(' ')}`.toLowerCase()
  return nudge.cuisines.some((word) => text.includes(word))
}

const CACHE = 'crumbs-weather-cache'

/** Current weather near a point, cached for 30 minutes on this phone. */
export async function currentWeather(lat: number, lng: number): Promise<Weather | null> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`
  try {
    const saved = JSON.parse(sessionStorage.getItem(CACHE) ?? 'null')
    if (saved?.key === key && Date.now() - saved.at < 30 * 60 * 1000) return saved.weather
  } catch {}
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&current=temperature_2m,weather_code,is_day`
  const response = await fetch(url)
  if (!response.ok) return null
  const body = await response.json()
  const weather: Weather = {
    temp: Number(body?.current?.temperature_2m),
    code: Number(body?.current?.weather_code),
    isDay: body?.current?.is_day === 1,
  }
  if (!Number.isFinite(weather.temp) || !Number.isFinite(weather.code)) return null
  try {
    sessionStorage.setItem(CACHE, JSON.stringify({ key, at: Date.now(), weather }))
  } catch {}
  return weather
}

// #324 (Round 127): rain at a plan's time, for "Rain backup" on a patio plan.
export type Hourly = { time: string[]; precipitation_probability: number[]; weather_code: number[] }

/** The forecast hour that holds `when` (Open-Meteo hours are local times like 2026-11-28T19:00). */
export function rainLikely(hourly: Hourly | null, when: Date, utcOffsetSeconds = 0) {
  if (!hourly?.time?.length) return null
  const local = new Date(when.getTime() + utcOffsetSeconds * 1000).toISOString().slice(0, 13)
  const i = hourly.time.findIndex((t) => t.slice(0, 13) === local)
  if (i < 0) return null
  const chance = Number(hourly.precipitation_probability?.[i] ?? 0)
  const code = Number(hourly.weather_code?.[i] ?? 0)
  return chance >= 50 || rainy(code) || stormy(code) ? { chance, snow: snowy(code) } : null
}

export const hasPatio = (place: { tags?: string[] | null; name?: string }) =>
  (place.tags ?? []).some((tag) => /patio|outdoor|rooftop|terrace/i.test(tag))

/** Rain at a plan's time and place (only within the next 2 days, when forecasts are any good). */
export async function rainForPlan(lat: number, lng: number, startsAt: string) {
  const when = new Date(startsAt)
  const ahead = when.getTime() - Date.now()
  if (!(ahead > 0 && ahead < 48 * 3600 * 1000)) return null
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&hourly=precipitation_probability,weather_code&forecast_days=3&timezone=auto`
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const body = await response.json()
    return rainLikely(body?.hourly ?? null, when, Number(body?.utc_offset_seconds ?? 0))
  } catch {
    return null
  }
}
