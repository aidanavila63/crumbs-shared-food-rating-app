'use client'
// #395 (Round 156): a restaurant would like to use your photo of one of its dishes on its menu.
// You only see this for a dish you logged there with a photo. Yes puts that photo on the dish (your
// name isn't shown with it); No means you won't be asked about that dish again.
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { haptic } from '@/lib/motion'
import { ThumbImg } from './thumb-img'

type Ask = { id: string; restaurant: string; dish: string; photos: string[] }

export function MenuPhotoAsks({ supabase, demo }: { supabase: any; demo: boolean }) {
  const [asks, setAsks] = useState<Ask[]>([])
  const [pick, setPick] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (demo) return
    let live = true
    supabase.rpc('my_menu_photo_asks').then(({ data, error }: { data: Ask[] | null; error: unknown }) => {
      if (live && !error && Array.isArray(data)) setAsks(data)
    })
    return () => {
      live = false
    }
  }, [supabase, demo])
  const ask = asks[0]
  if (!ask) return null
  const chosen = pick[ask.id] ?? ask.photos[0]
  async function answer(yes: boolean) {
    setBusy(true)
    const { error } = await supabase.rpc('answer_menu_photo_ask', { ask: ask.id, yes, photo: yes ? chosen : null })
    setBusy(false)
    if (error) toast.error(error.message || 'Could not answer that')
    else {
      haptic(yes ? 'success' : 'tap')
      if (yes) toast.success(`Your photo is on ${ask.restaurant}’s menu`)
    }
    setAsks((cur) => cur.slice(1))
  }
  return (
    <section className="surface mb-4 flex flex-col gap-3" aria-label="A restaurant asks to use your photo">
      <p className="m-0 font-semibold">
        {ask.restaurant} would like to use your photo of {ask.dish} on their menu.
      </p>
      <div className="flex gap-2 overflow-x-auto" role={ask.photos.length > 1 ? 'radiogroup' : undefined} aria-label="Which photo">
        {ask.photos.map((p) => (
          <button key={p} type="button" role={ask.photos.length > 1 ? 'radio' : undefined} aria-checked={ask.photos.length > 1 ? p === chosen : undefined}
            className={`shrink-0 overflow-hidden rounded-xl ${ask.photos.length > 1 && p === chosen ? 'ring-[3px] ring-primary' : ''}`}
            onClick={() => setPick({ ...pick, [ask.id]: p })}>
            <ThumbImg path={p} alt={`Your photo of ${ask.dish}`} className="size-24 object-cover" />
          </button>
        ))}
      </div>
      <p className="m-0 text-sm text-muted-foreground">Your name isn’t shown with it.</p>
      <div className="flex gap-2">
        <button type="button" className="secondary flex-1" disabled={busy} onClick={() => answer(false)}>No thanks</button>
        <button type="button" className="primary flex-1" disabled={busy} onClick={() => answer(true)}>Yes, use it</button>
      </div>
    </section>
  )
}
