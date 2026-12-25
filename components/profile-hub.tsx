'use client'
import { ManagerInvites } from './owner-team'
import { useMemo, useRef, useState } from 'react'
import { listEmoji } from '@/lib/group-look'
import dynamic from 'next/dynamic'
import { toast } from 'sonner'
import { BarChart3, Camera, Gift, Globe2, Link2, Settings, ShieldCheck, Sparkles, Store, Trophy } from 'lucide-react'
import type { Group, HomeMeal, Place, Profile } from '@/hooks/use-crumbs-data'
import { favouritePlace } from '@/lib/banner'
import { Photo, placeEmoji, placePhoto } from './photo-first'
import { badges } from '@/lib/badges'
import { haptic } from '@/lib/motion'
import { Overlay } from './overlay'
import { pathFromUrl, photoUrl, removePhoto, uploadPhoto } from '@/lib/photos'
import { wrappedSeason } from '@/lib/wrapped'
import { ChevronDown } from 'lucide-react'
import { WhatsNewPage, useWhatsNewSeen } from './whats-new'

// Round 121: everything below opens only when you tap into it, so it loads then (keeps the first
// download smaller).
const loading = () => <p className="p-4 text-sm text-muted-foreground">Loading…</p>
const StreakCard = dynamic(() => import('./goals-cards').then((m) => m.StreakCard), { ssr: false })
const PassportCard = dynamic(() => import('./goals-cards').then((m) => m.PassportCard), { ssr: false })
const BingoCard = dynamic(() => import('./stats-panel').then((m) => m.BingoCard), { ssr: false })
const StatsPanel = dynamic(() => import('./stats-panel').then((m) => m.StatsPanel), { ssr: false, loading })
const PhotoTimeline = dynamic(() => import('./photo-timeline').then((m) => m.PhotoTimeline), { ssr: false })
const SettingsPanel = dynamic(() => import('./settings-panel').then((m) => m.SettingsPanel), { ssr: false, loading })
const ContributionsCard = dynamic(() => import('./contributions-card').then((m) => m.ContributionsCard), { ssr: false })
const OwnerPanel = dynamic(() => import('./owner-panel').then((m) => m.OwnerPanel), { ssr: false, loading })
const WrappedStory = dynamic(() => import('./wrapped').then((m) => m.WrappedStory), { ssr: false })
const PublicProfileSettings = dynamic(
  () => import('./public-profile-settings').then((m) => m.PublicProfileSettings),
  { ssr: false, loading },
)
const PhotoCropper = dynamic(() => import('./photo-cropper').then((m) => m.PhotoCropper), { ssr: false })

// Only admins open this, and it's the biggest screen in the app: load it when asked for.
const AdminPanel = dynamic(() => import('./admin-panel').then((m) => m.AdminPanel), {
  ssr: false,
  loading: () => <p className="p-4 text-sm text-muted-foreground">Loading…</p>,
})

export type HubPage =
  | 'menu'
  | 'achievements'
  | 'passport'
  | 'stats'
  | 'settings'
  | 'admin'
  | 'restaurants'
  | 'wrapped'
  | 'public'
  | 'whatsnew'

const initial = (name?: string | null) => (name?.trim()?.[0] ?? '?').toUpperCase()

/** Round avatar in the top-right corner that opens your profile. */
export function ProfileButton({
  profile,
  onClick,
}: {
  profile: Profile | null
  onClick: () => void
}) {
  // Round 152: a dot while there's a What's new you haven't opened
  const seen = useWhatsNewSeen()
  return (
    <span className="avatar-wrap">
      <button
        type="button"
        className="avatar-btn"
        aria-label={seen ? 'Open your profile' : 'Open your profile (What’s new)'}
        onClick={onClick}
      >
        {profile?.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.avatar_url} alt="" referrerPolicy="no-referrer" />
        ) : (
          <span>{initial(profile?.display_name)}</span>
        )}
      </button>
      {!seen && <span className="hub-dot" aria-hidden="true" />}
    </span>
  )
}

type SettingsProps = Omit<React.ComponentProps<typeof SettingsPanel>, 'profile' | 'group'>

/** Profile menu (round buttons) + the journal-style pages it opens. */
export function ProfileHub({
  pages,
  onPages,
  profile,
  group,
  places,
  allPlaces,
  members,
  userId,
  names,
  onSelect,
  settings,
  meals = [],
  onGroups,
}: {
  /** open the group switcher (switch, create, join, find) */
  onGroups?: () => void
  /** #61 home cooking counts in Wrapped */
  meals?: HomeMeal[]
  pages: HubPage[]
  onPages: (pages: HubPage[]) => void
  profile: Profile | null
  group: Group
  places: Place[]
  allPlaces: Place[]
  members: Profile[]
  userId?: string
  names: Record<string, string>
  onSelect: (place: Place) => void
  settings: SettingsProps
}) {
  const open = (page: HubPage) => {
    haptic('select')
    onPages([...pages, page])
  }
  const closeTop = () => onPages(pages.slice(0, -1))
  const earned = useMemo(() => badges(allPlaces, userId), [allPlaces, userId])
  // #336 (Round 129): your favourite place behind your profile picture
  const fav = useMemo(() => favouritePlace(allPlaces, userId), [allPlaces, userId])
  const whatsNewSeen = useWhatsNewSeen()
  const earnedCount = earned.filter((badge) => badge.earned).length
  // #61 Wrapped is an event (Dec–Jan for the year, July for the first half); admins can peek.
  const season = wrappedSeason()
  const wrappedOpen = season.open || !!profile?.is_admin
  // Your own profile photo: pick → fit it in the circle → saved.
  const avatarInput = useRef<HTMLInputElement>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarBusy, setAvatarBusy] = useState(false)
  async function saveAvatar(blob: Blob) {
    setAvatarFile(null)
    if (settings.demo) return toast('Photos need the real database, not demo mode')
    if (!userId) return
    setAvatarBusy(true)
    try {
      // Filed under you, not this group: it's shown in every group you're in (B12).
      const path = await uploadPhoto(settings.supabase, userId, blob)
      const avatar_url = photoUrl(path)
      const { error } = await settings.supabase
        .from('profiles')
        .update({ avatar_url })
        .eq('id', userId)
      if (error) {
        await removePhoto(settings.supabase, path)
        return toast.error(error.message)
      }
      // Tidy the old one away if it was a Crumbs upload (not a sign-in picture).
      const old = pathFromUrl(profile?.avatar_url)
      if (old) await removePhoto(settings.supabase, old).catch(() => {})
      settings.onProfile({ avatar_url })
      toast.success('Profile photo saved')
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that photo')
    } finally {
      setAvatarBusy(false)
    }
  }

  const buttons: {
    page: HubPage
    label: string
    icon: React.ReactNode
    note?: string
    dot?: boolean
  }[] = [
    {
      page: 'achievements',
      label: 'Achievements',
      icon: <Trophy />,
      note: `${earnedCount}/${earned.length}`,
    },
    { page: 'passport', label: 'Passport', icon: <Globe2 /> },
    { page: 'stats', label: 'Stats & memories', icon: <BarChart3 /> },
    {
      page: 'wrapped',
      label: 'Wrapped',
      icon: <Gift />,
      note: season.open ? (season.half ? 'First half' : 'Open now') : `Opens ${season.opens}`,
    },
    { page: 'public', label: 'Public profile', icon: <Link2 /> },
    // Round 152: moved here from the Places home card
    { page: 'whatsnew', label: 'What’s new', icon: <Sparkles />, dot: !whatsNewSeen },
    // #100 Verified restaurant owners get their own area.
    ...(profile?.restaurant_owner
      ? [{ page: 'restaurants' as const, label: 'Your restaurants', icon: <Store /> }]
      : []),
    // #21 Only Crumbs admins (profiles.is_admin) see this.
    ...(profile?.is_admin
      ? [{ page: 'admin' as const, label: 'Admin', icon: <ShieldCheck /> }]
      : []),
  ]

  return (
    <>
      {pages.includes('menu') && (
        <Overlay
          variant="menu"
          label="Your profile"
          onClose={() => onPages([])}
          action={
            <button
              className="icon-btn hub-gear"
              aria-label="Settings"
              onClick={() => open('settings')}
            >
              <Settings size={22} />
            </button>
          }
        >
          <div className="hub">
            <div className={`hub-me ${fav ? 'hub-me-banner' : ''}`}>
              {fav && (
                <div className="hub-banner" aria-hidden="true">
                  <Photo path={placePhoto(fav)} seed={fav.name} emoji={placeEmoji(fav)} alt="" className="hub-banner-img" />
                </div>
              )}
              <button
                type="button"
                className="avatar-btn avatar-lg avatar-edit"
                aria-label={profile?.avatar_url ? 'Change your profile photo' : 'Add a profile photo'}
                disabled={avatarBusy}
                onClick={() => avatarInput.current?.click()}
              >
                {profile?.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt="" referrerPolicy="no-referrer" />
                ) : (
                  <span>{initial(profile?.display_name)}</span>
                )}
                <span className="avatar-edit-badge" aria-hidden="true">
                  {avatarBusy ? '…' : <Camera size={16} />}
                </span>
              </button>
              <input
                ref={avatarInput}
                type="file"
                accept="image/*"
                className="hidden"
                aria-label="Profile photo"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) setAvatarFile(file)
                  event.target.value = ''
                }}
              />
              <p className="font-serif text-3xl font-bold">{profile?.display_name ?? 'You'}</p>
              {/* Round 105: one quiet line instead of coloured tags */}
              {(profile?.restaurant_owner || profile?.is_builder || profile?.is_admin) && (
                <p className="hub-roles">
                  {[
                    profile?.restaurant_owner && (
                      <span key="owner" className="hub-role-owner" title="Runs a restaurant on Crumbs">
                        Restaurant owner
                      </span>
                    ),
                    (profile?.is_builder || profile?.is_admin) && (
                      <span key="builder" title="Trusted to build Crumbs’ data: your answers count straight away">
                        Builder
                      </span>
                    ),
                  ]
                    .filter(Boolean)
                    .flatMap((el, i) => (i ? [<span key={`dot${i}`}> · </span>, el] : [el]))}
                </p>
              )}
              {onGroups ? (
                <button
                  type="button"
                  className="group-switch-chip"
                  aria-label={`${group.name}: switch, create or join a group`}
                  onClick={onGroups}
                >
                  {listEmoji(group.emoji) ? `${listEmoji(group.emoji)} ` : ''}
                  {group.name} <ChevronDown size={14} />
                </button>
              ) : (
                <p className="text-sm text-muted-foreground">{group.name}</p>
              )}
            </div>
            {/* O6 (Round 95): invites to help run a restaurant page */}
            <ManagerInvites supabase={settings.supabase} demo={settings.demo} onJoined={settings.onReload} />
            <div className="hub-grid">
              {buttons.map((button, index) => (
                <button
                  key={button.page}
                  className="hub-btn"
                  style={{ '--i': index } as React.CSSProperties}
                  onClick={() => open(button.page)}
                >
                  <span className="hub-circle">
                    {button.icon}
                    {button.dot && <span className="hub-dot" aria-hidden="true" />}
                  </span>
                  <span className="hub-label">
                    {button.label}
                    {button.dot && <span className="sr-only">, unread</span>}
                  </span>
                  {button.note && <span className="hub-note">{button.note}</span>}
                </button>
              ))}
            </div>
          </div>
        </Overlay>
      )}

      {pages.at(-1) === 'achievements' && (
        <Overlay back="Profile" label="Achievements" title="Achievements" onClose={closeTop}>
          <div className="stagger flex flex-col gap-4">
            <StreakCard places={allPlaces} />
            <PassportCard places={allPlaces} />
            <ContributionsCard
              supabase={settings.supabase}
              demo={settings.demo}
              v4={!!settings.v4}
            />
            <div className="badge-grid">
              {earned.map((badge) => (
                <div
                  key={badge.id}
                  className={`badge ${badge.earned ? 'badge-earned' : ''}`}
                  aria-label={`${badge.title}: ${badge.earned ? 'earned' : `${badge.progress} of ${badge.target}`}`}
                >
                  <span className="badge-emoji" aria-hidden="true">
                    {badge.emoji}
                  </span>
                  <span className="text-sm font-bold">{badge.title}</span>
                  <span className="text-xs text-muted-foreground">{badge.how}</span>
                  {!badge.earned && (
                    <span className="badge-bar" aria-hidden="true">
                      <span
                        className="bar-fill"
                        style={{ width: `${(badge.progress / badge.target) * 100}%` }}
                      />
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Overlay>
      )}

      {pages.at(-1) === 'public' && (
        <Overlay back="Profile" label="Public profile" title="Public profile" onClose={closeTop}>
          <PublicProfileSettings
            supabase={settings.supabase}
            demo={settings.demo}
            userId={userId}
            profile={profile}
            places={allPlaces}
          />
        </Overlay>
      )}

      {pages.at(-1) === 'passport' && (
        <Overlay back="Profile" label="Cuisine passport" title="Cuisine passport" onClose={closeTop}>
          <div className="stagger flex flex-col gap-4">
            <BingoCard places={allPlaces} />
          </div>
        </Overlay>
      )}

      {pages.at(-1) === 'stats' && (
        <Overlay back="Profile" label="Stats and memories" title="Stats & memories" onClose={closeTop}>
          <div className="stagger flex flex-col gap-4">
            <StatsPanel
              places={places}
              members={members}
              userId={userId}
              names={names}
              onSelect={onSelect}
            />
            <PhotoTimeline places={places} onSelect={onSelect} />
            {!places.length && (
              <p className="empty text-sm text-muted-foreground">
                Rate and log a few places to see stats here.
              </p>
            )}
          </div>
        </Overlay>
      )}

      {pages.at(-1) === 'admin' && profile?.is_admin && (
        <Overlay back="Profile" label="Admin" title="Admin" onClose={closeTop}>
          <AdminPanel supabase={settings.supabase} demo={settings.demo} />
        </Overlay>
      )}

      {pages.at(-1) === 'wrapped' && wrappedOpen && (
        <Overlay label="Crumbs Wrapped" variant="story" onClose={closeTop}>
          <WrappedStory
            places={places}
            meals={meals}
            group={group}
            members={members}
            userId={userId}
            season={season.open ? { year: season.year, half: season.half } : undefined}
          />
        </Overlay>
      )}
      {pages.at(-1) === 'wrapped' && !wrappedOpen && (
        <Overlay back="Profile" label="Crumbs Wrapped" title="Crumbs Wrapped" onClose={closeTop}>
          {/* Round 109: a plum card like the Wrapped story itself */}
          <div className="wrapped-soon flex flex-col items-center gap-2 text-center">
            <p className="text-5xl" aria-hidden="true">
              🎁
            </p>
            <p className="font-serif text-3xl">Back on {season.opens}</p>
            <p className="text-sm opacity-90">
              Wrapped is an event: your year in food opens every December (until the end of
              January), and a first-half look opens every July. Keep logging visits and home
              cooking and it builds itself.
            </p>
          </div>
        </Overlay>
      )}
      {avatarFile && (
        <PhotoCropper
          file={avatarFile}
          aspect={1}
          round
          outWidth={512}
          title="Your profile photo"
          onCancel={() => setAvatarFile(null)}
          onDone={saveAvatar}
        />
      )}

      {pages.at(-1) === 'restaurants' && profile?.restaurant_owner && (
        <Overlay back="Profile" label="Your restaurants" title="Your restaurants" onClose={closeTop}>
          <OwnerPanel supabase={settings.supabase} demo={settings.demo} />
        </Overlay>
      )}

      {pages.at(-1) === 'whatsnew' && (
        <Overlay back="Profile" label="What’s new" title="What’s new" onClose={closeTop}>
          <WhatsNewPage />
        </Overlay>
      )}

      {pages.at(-1) === 'settings' && (
        <Overlay back="Profile" label="Settings" title="Settings" onClose={closeTop}>
          <SettingsPanel profile={profile} group={group} {...settings} />
        </Overlay>
      )}
    </>
  )
}
