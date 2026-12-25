'use client'
import { SuggestionBox } from './suggestion-box'
import { BlockedCard } from './block-button'
import { CalendarLink } from './calendar-link'
import { BirthdayField } from './birthday-field'
import { buildLabel } from './site-notice'
import { WHY, restarts } from '@/lib/restarts'
import { useState } from 'react'
import { FileUp, LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { askConfirm } from '@/lib/ask'
import type { Group, List, Place, Profile } from '@/hooks/use-crumbs-data'
import { canVibrate, haptic, setMotionPrefs, useMotionPrefs } from '@/lib/motion'
import { ACCENTS, TEXT_SIZES, setThemePrefs, useThemePrefs, type ThemeMode } from '@/lib/theme'
import { Switch } from './switch'
import { WEATHER_KEY, weatherNudgesOn } from './weather-nudge'
import { PreferencesCard } from './preferences-card'
import { NotificationsToggle } from './notifications-toggle'
import { AllergenSetting } from './allergen-setting'
import { LocationSwitchRow } from './location-setting'
import { YourDataCard } from './your-data-card'
import { LegalLinks } from './legal-page'
import { ImportPlaces } from './import-places'
import { Overlay } from './overlay'
import { Guidebook, Walkthrough } from './guidebook'
import { setTourDone } from '@/lib/guidebook'

// #73: which notifications you get. Missing = on.
const NOTIFY_TYPES = [
  ['rating', 'Ratings', 'Maya rated Hana Ramen 5★'],
  ['place', 'New places', 'Maya added Baan Thai'],
  ['dish', 'Dish scores', 'Maya gave Tonkotsu 92/100'],
  ['craving', 'Cravings and polls', 'Maya asked: Thai or sushi tonight?'],
  ['mention', 'Mentions', 'Maya mentioned you in a comment'],
  ['reaction', 'Reactions', 'Maya reacted ❤️ to your rating of Hana Ramen'],
  ['restaurant', 'From places you saved', 'Hana Ramen: Half-price gyoza on Tuesdays'],
  ['plan', 'Plan reminders', 'Coming up: Friday dinner at Hana Ramen'],
  ['rate', 'Rate yesterday’s visit', 'How was Hana Ramen?'],
  ['join', 'Joining', 'Sam asked to join · Maya let you in'],
] as const

type Home = { lat: number; lng: number } | null

/** Settings, Pokémon GO style: grouped cards, switches, round ✕ to close (from the Overlay). */
export function SettingsPanel({
  profile,
  userId,
  group,
  supabase,
  demo,
  home,
  onHome,
  onProfile,
  onGroup,
  onSignOut,
  members = [],
  v4 = false,
  onReload = () => {},
  places = [],
  lists = [],
  onImported = () => {},
}: {
  /** #87 import: what the group already has (to skip duplicates) */
  places?: Place[]
  lists?: List[]
  onImported?: (added: Place[], newLists: List[]) => void
  profile: Profile | null
  userId?: string
  group: Group
  supabase: any
  demo: boolean
  home: Home
  onHome: (home: Home) => void
  onProfile: (changes: Partial<Profile>) => void
  onGroup: (group: Group) => void
  onSignOut: () => void
  members?: Profile[]
  v4?: boolean
  onReload?: () => void
}) {
  const [guide, setGuide] = useState(false)
  const [recent] = useState(() => (typeof window === 'undefined' ? [] : restarts()))
  const [tour, setTour] = useState(false)
  const prefs = useMotionPrefs()
  const theme = useThemePrefs()
  const themes: ThemeMode[] = ['auto', 'light', 'dark']
  // Only rendered after a tap (inside the Settings overlay), so reading navigator here is safe.
  const [vibrates] = useState(canVibrate)
  const [displayName, setDisplayName] = useState(profile?.display_name || '')
  const [saving, setSaving] = useState<'name' | null>(null)
  const [importing, setImporting] = useState(false)
  const [weatherOn, setWeatherOn] = useState(weatherNudgesOn)
  const notify = profile?.notify ?? {}
  const muted: string[] = Array.isArray(notify.muted) ? notify.muted : []
  const quiet: { from: number; to: number } | null =
    notify.quiet && typeof notify.quiet === 'object' && Number.isFinite(notify.quiet.from) ? notify.quiet : null

  async function setNotify(key: string, on: unknown) {
    if (!userId) return
    const next = { ...notify, [key]: on }
    onProfile({ notify: next })
    if (demo) return
    const { error } = await supabase.from('profiles').update({ notify: next }).eq('id', userId)
    if (error) {
      onProfile({ notify })
      toast.error(error.message)
    }
  }

  async function saveName() {
    const next = displayName.trim()
    if (!next || !userId) return
    setSaving('name')
    const { error } = demo
      ? { error: null }
      : await supabase.from('profiles').update({ display_name: next }).eq('id', userId)
    setSaving(null)
    if (error) return toast.error(error.message)
    onProfile({ display_name: next })
    toast.success('Name updated')
  }

  return (
    <div className="stagger flex flex-col gap-4">
      <button className="surface guide-row" onClick={() => setGuide(true)}>
        <span className="guide-row-icon" aria-hidden="true">
          📖
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Guidebook</span>
          <span className="block text-sm text-muted-foreground">
            How everything works + tips & tricks
          </span>
        </span>
        <span className="text-muted-foreground">›</span>
      </button>
      {guide && (
        <Guidebook
          onClose={() => setGuide(false)}
          onReplay={() => {
            setGuide(false)
            setTourDone(false)
            setTour(true)
          }}
        />
      )}
      {tour && <Walkthrough onDone={() => setTour(false)} />}
      <section className="surface settings-card">
        <h3 className="settings-heading">Look &amp; feel</h3>
        <div className="flex flex-col gap-2">
          <span className="font-semibold">Theme</span>
          <div className="segmented segmented-3" role="radiogroup" aria-label="Theme">
            <span
              className="segmented-thumb"
              aria-hidden="true"
              style={{ transform: `translateX(${themes.indexOf(theme.theme) * 100}%)` }}
            />
            {themes.map((mode) => (
              <button
                key={mode}
                role="radio"
                aria-checked={theme.theme === mode}
                className={theme.theme === mode ? 'segmented-active' : ''}
                onClick={() => {
                  haptic('tap')
                  setThemePrefs({ theme: mode })
                }}
              >
                {mode === 'auto' ? 'Auto' : mode === 'light' ? 'Light' : 'Dark'}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-semibold">Accent colour</span>
          <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Accent colour">
            {ACCENTS.map((accent) => (
              <button
                key={accent.id}
                role="radio"
                aria-checked={theme.accent === accent.id}
                aria-label={accent.label}
                title={accent.label}
                className={`swatch ${theme.accent === accent.id ? 'swatch-on' : ''}`}
                style={{ background: accent.swatch }}
                onClick={() => {
                  haptic('select')
                  setThemePrefs({ accent: accent.id })
                }}
              />
            ))}
          </div>
        </div>
        <div className="settings-row">
          <span>
            <span className="font-semibold">Weather nudges</span>
            <span className="block text-sm text-muted-foreground">
              “Rainy tonight, soup weather” on Decide &amp; Plan. Uses your Home or allowed
              location.
            </span>
          </span>
          <Switch
            label="Weather nudges"
            checked={weatherOn}
            onChange={(on) => {
              setWeatherOn(on)
              try {
                localStorage.setItem(WEATHER_KEY, on ? 'on' : 'off')
              } catch {}
            }}
          />
        </div>
        <LocationSwitchRow />
      </section>
      {/* Round 120: Accessibility (text size, animations and vibration moved here from Look & feel) */}
      <section className="surface settings-card" aria-labelledby="a11y-heading">
        <h3 id="a11y-heading" className="settings-heading">
          Accessibility
        </h3>
        <div className="flex flex-col gap-2">
          <span className="font-semibold">Text size</span>
          <div className="segmented segmented-4" role="radiogroup" aria-label="Text size">
            <span
              className="segmented-thumb"
              aria-hidden="true"
              style={{
                transform: `translateX(${TEXT_SIZES.findIndex((t) => t.id === (theme.text ?? 'default')) * 100}%)`,
              }}
            />
            {TEXT_SIZES.map((size) => (
              <button
                key={size.id}
                role="radio"
                aria-checked={(theme.text ?? 'default') === size.id}
                className={(theme.text ?? 'default') === size.id ? 'segmented-active' : ''}
                onClick={() => {
                  haptic('tap')
                  setThemePrefs({ text: size.id })
                }}
              >
                {size.label}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row">
          <span>
            <span className="font-semibold">Bold text</span>
            <span className="block text-sm text-muted-foreground">Thicker letters everywhere.</span>
          </span>
          <Switch
            label="Bold text"
            checked={!!theme.bold}
            onChange={(on) => setThemePrefs({ bold: on })}
          />
        </div>
        <div className="settings-row">
          <span>
            <span className="font-semibold">Higher contrast</span>
            <span className="block text-sm text-muted-foreground">Darker grey text and clear outlines around cards.</span>
          </span>
          <Switch
            label="Higher contrast"
            checked={!!theme.contrast}
            onChange={(on) => setThemePrefs({ contrast: on })}
          />
        </div>
        <div className="settings-row">
          <span>
            <span className="font-semibold">Reduce transparency</span>
            <span className="block text-sm text-muted-foreground">Solid backgrounds instead of see-through, frosted ones.</span>
          </span>
          <Switch
            label="Reduce transparency"
            checked={!!theme.solid}
            onChange={(on) => setThemePrefs({ solid: on })}
          />
        </div>
        <div className="settings-row">
          <span>
            <span className="font-semibold">Underline links</span>
            <span className="block text-sm text-muted-foreground">Links stand out without relying on colour.</span>
          </span>
          <Switch
            label="Underline links"
            checked={!!theme.underline}
            onChange={(on) => setThemePrefs({ underline: on })}
          />
        </div>
        <div className="settings-row">
          <span>
            <span className="font-semibold">Easier-to-read font</span>
            <span className="block text-sm text-muted-foreground">
              Atkinson Hyperlegible: letters that are harder to mix up.
            </span>
          </span>
          <Switch
            label="Easier-to-read font"
            checked={!!theme.readable}
            onChange={(on) => setThemePrefs({ readable: on })}
          />
        </div>
        <div className="settings-row">
          <span>
            <span className="font-semibold">Data saver</span>
            <span className="block text-sm text-muted-foreground">
              Photos in lists stay as colours. A place’s own page still shows its photo.
            </span>
          </span>
          <Switch label="Data saver" checked={!!theme.saver} onChange={(on) => setThemePrefs({ saver: on })} />
        </div>
        <div className="settings-row">
          <span>
            <span className="font-semibold">Animations</span>
            <span className="block text-sm text-muted-foreground">
              Smooth transitions and little celebrations.
            </span>
          </span>
          <Switch
            label="Animations"
            checked={prefs.animations}
            onChange={(on) => setMotionPrefs({ animations: on })}
          />
        </div>
        <div className="settings-row">
          <span>
            <span className="font-semibold">Vibration</span>
            <span className="block text-sm text-muted-foreground">
              {vibrates
                ? 'A small buzz when you tap and rate.'
                : 'This phone’s browser can’t vibrate.'}
            </span>
          </span>
          <Switch
            label="Vibration"
            checked={prefs.haptics && vibrates}
            disabled={!vibrates}
            onChange={(on) => setMotionPrefs({ haptics: on })}
          />
        </div>
      </section>

      {/* #353 (Round 137) */}
      {v4 && <CalendarLink supabase={supabase} demo={demo} />}

      {/* #349 (Round 132) */}
      <BlockedCard supabase={supabase} demo={demo} />

      <section className="surface settings-card">
        <h3 className="settings-heading">Your profile</h3>
        <label className="text-sm font-semibold" htmlFor="display-name">
          Display name
        </label>
        <div className="flex gap-2">
          <input
            id="display-name"
            className="field"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && saveName()}
          />
          <button className="primary shrink-0" disabled={saving === 'name'} onClick={saveName}>
            {saving === 'name' ? 'Saving…' : 'Save'}
          </button>
        </div>
        {/* #374 (Round 144) */}
        <BirthdayField userId={userId} supabase={supabase} demo={demo} value={profile?.birthday ?? null} onProfile={onProfile} />
      </section>

      <PreferencesCard
        profile={profile}
        userId={userId}
        supabase={supabase}
        demo={demo}
        home={home}
        onHome={onHome}
        onProfile={onProfile}
      />

      {/* #409 (Round 156) */}
      <AllergenSetting />

      <NotificationsToggle userId={userId} supabase={supabase} />

      {v4 && (
        <section className="surface settings-card">
          <h3 className="settings-heading">Notify me about</h3>
          {NOTIFY_TYPES.map(([key, label, example]) => (
            <div className="settings-row" key={key}>
              <span>
                <span className="font-semibold">{label}</span>
                <span className="block text-sm text-muted-foreground">“{example}”</span>
              </span>
              <Switch
                label={label}
                checked={notify[key] !== false}
                onChange={(on) => setNotify(key, on)}
              />
            </div>
          ))}
          {/* U5 (Round 87): mute this group, quiet hours */}
          <div className="settings-row">
            <span>
              <span className="font-semibold">Mute {group.name}</span>
              <span className="block text-sm text-muted-foreground">
                Nothing from this group on your phone. You’ll still see everything in the app.
              </span>
            </span>
            <Switch
              label={`Mute ${group.name}`}
              checked={muted.includes(group.id)}
              onChange={(on) =>
                setNotify('muted', on ? [...new Set([...muted, group.id])] : muted.filter((id) => id !== group.id))
              }
            />
          </div>
          <div className="flex flex-col gap-2">
            <span>
              <span className="font-semibold">Quiet hours</span>
              <span className="block text-sm text-muted-foreground">
                No notifications between these times (Toronto time).
              </span>
            </span>
            <div className="flex items-center gap-2 text-sm">
              <select
                className="field"
                aria-label="Quiet from"
                value={quiet ? String(quiet.from) : ''}
                onChange={(event) =>
                  setNotify(
                    'quiet',
                    event.target.value === '' ? null : { from: Number(event.target.value), to: quiet?.to ?? 7 },
                  )
                }
              >
                <option value="">Off</option>
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
              {quiet && (
                <>
                  <span>to</span>
                  <select
                    className="field"
                    aria-label="Quiet until"
                    value={String(quiet.to)}
                    onChange={(event) => setNotify('quiet', { from: quiet.from, to: Number(event.target.value) })}
                  >
                    {HOURS.map((h) => (
                      <option key={h} value={h}>
                        {hourLabel(h)}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* #351 (Round 132): the suggestion box, with where each one you sent is */}
      {v4 && <SuggestionBox supabase={supabase} demo={demo} page="settings" />}

      <section className="surface settings-card">
        <h3 className="settings-heading">Bring your places</h3>
        <p className="text-sm text-muted-foreground">
          Import places you saved or rated in another app, a spreadsheet or a list.
        </p>
        <button className="secondary" onClick={() => setImporting(true)}>
          <FileUp size={18} /> Import places
        </button>
      </section>
      {importing && (
        <Overlay label="Import places" title="Import places" onClose={() => setImporting(false)}>
          <ImportPlaces
            supabase={supabase}
            demo={demo}
            groupId={group.id}
            userId={userId}
            places={places}
            lists={lists}
            near={home}
            onImported={onImported}
          />
        </Overlay>
      )}

      {v4 && group && (
        <YourDataCard
          group={group}
          supabase={supabase}
          demo={demo}
          isOwner={group.created_by === userId}
          memberCount={members.length}
          onDeleted={onSignOut}
        />
      )}

      <button className="secondary" onClick={onSignOut}>
        <LogOut size={18} /> Sign out
      </button>
      {/* Third pass #21: a lost phone, or a shared computer you forgot to sign out of. */}
      <button
        className="text-center text-sm text-muted-foreground underline"
        onClick={async () => {
          if (
            !(await askConfirm('Sign out on every device?', {
              body: 'Every phone and computer signed in to your Crumbs account will need to sign in again, including this one.',
              confirm: 'Sign out everywhere',
            }))
          )
            return
          if (!demo) {
            const { error } = await supabase.auth.signOut({ scope: 'global' })
            if (error) return toast.error(error.message)
          }
          onSignOut()
        }}
      >
        Sign out on every device
      </button>
      <LegalLinks />
      <p className="text-center text-xs text-muted-foreground">Crumbs version {buildLabel()}</p>
      {recent.length > 0 && (
        <details className="surface text-sm">
          <summary className="font-semibold">Recent restarts on this phone</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {recent.map((r) => (
              <li key={r.at}>
                <span className="block font-semibold">
                  {new Date(r.at).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                </span>
                <span className="block text-muted-foreground">{WHY[r.why]}</span>
                <span className="block text-muted-foreground">
                  {r.doing} · {r.build}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

const HOURS = Array.from({ length: 24 }, (_, h) => h)
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`
