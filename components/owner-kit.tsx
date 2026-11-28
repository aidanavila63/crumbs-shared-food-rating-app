'use client'
// #275 / #276 (Round 134): marketing for owners. A window sticker that says how many groups saved
// the place (only from 3), and story pictures for Instagram, all made on the phone.
import { useEffect, useState } from 'react'
import { Download, Image as ImageIcon } from 'lucide-react'
import { toast } from 'sonner'
import { downloadPoster } from './owner-extras'
import { siteOrigin } from '@/lib/site'
import { haptic } from '@/lib/motion'

export function OwnerSticker({ restaurantId, name, saves }: { restaurantId: string; name: string; saves: number }) {
  const [busy, setBusy] = useState(false)
  if (saves < 3)
    return (
      <p className="os-note">
        The window sticker (“Loved by 12 Crumbs groups”) opens once 3 groups have saved {name}. Saved by {saves} so far.
      </p>
    )
  async function make() {
    setBusy(true)
    try {
      await downloadPoster({
        link: `${siteOrigin()}/?add=${restaurantId}`,
        name,
        title: `Loved by ${saves} Crumbs groups`,
        line1: 'Scan to save us to your group',
        line2: 'and see what people order here.',
        qrLabel: `QR code that adds ${name} on Crumbs`,
        file: 'window-sticker',
      })
      haptic('success')
    } catch {
      toast.error('Could not make the sticker')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="surface flex flex-col gap-2">
      <h3 className="font-serif text-xl font-bold">Window sticker</h3>
      <p className="text-sm text-muted-foreground">
        “Loved by {saves} Crumbs groups” with a QR code. Print a new one now and then: the number is today’s.
      </p>
      <button className="secondary flex items-center justify-center gap-2" disabled={busy} onClick={make}>
        <Download size={16} /> {busy ? 'Making it…' : 'Download window sticker'}
      </button>
    </section>
  )
}

type Story = { id: string; big: string; small?: string }

export function OwnerInstagram({ restaurantId, name, supabase, demo }: { restaurantId: string; name: string; supabase: any; demo: boolean }) {
  const [rated, setRated] = useState<{ avg: number; groups: number } | null>(demo ? { avg: 4.6, groups: 7 } : null)
  const [special, setSpecial] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  useEffect(() => {
    if (demo) return
    supabase.rpc('restaurant_public_by_id', { target: restaurantId }).then(({ data }: any) => {
      const rating = data?.rating
      if (rating?.avg && rating.groups >= 3) setRated({ avg: rating.avg, groups: rating.groups })
    })
  }, [demo, supabase, restaurantId])
  const stories: Story[] = [
    { id: 'special', big: 'Today’s special', small: special.trim() || undefined },
    { id: 'open', big: 'We’re open', small: 'Come say hi' },
    { id: 'closed', big: 'Closed for the holiday', small: 'See you soon' },
    ...(rated ? [{ id: 'rated', big: `Rated ${rated.avg.toFixed(1)} on Crumbs`, small: `by ${rated.groups} groups` }] : []),
  ]
  async function make(story: Story) {
    setBusy(story.id)
    try {
      const { ownerStory, sharePicture } = await import('@/lib/story-card')
      const blob = await ownerStory({ big: story.big, small: story.small, name })
      const how = await sharePicture(blob, `${story.id}-story.png`)
      if (how === 'saved') toast.success('Picture saved')
    } catch (error: any) {
      if (error?.name !== 'AbortError') toast.error('Couldn’t make the picture')
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="os-note">Story pictures for Instagram, made on your phone. Tap one to share or save it.</p>
      <input
        className="field"
        aria-label="Today’s special"
        placeholder="Today’s special (optional): Braised short rib"
        maxLength={60}
        value={special}
        onChange={(event) => setSpecial(event.target.value)}
      />
      {stories.map((story) => (
        <button key={story.id} className="secondary flex items-center justify-start gap-3 text-left" disabled={!!busy} onClick={() => make(story)}>
          <ImageIcon size={18} className="text-primary" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{story.big}</span>
            {story.small && <span className="block text-sm text-muted-foreground">{story.small}</span>}
          </span>
          {busy === story.id && <span className="text-sm">Making…</span>}
        </button>
      ))}
      {!rated && <p className="os-note">“Rated on Crumbs” shows once 3 groups have rated you.</p>}
    </div>
  )
}
