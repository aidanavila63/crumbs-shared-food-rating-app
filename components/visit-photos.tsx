'use client'
// U8 (Round 93): up to 3 photos on a visit — the food, the table, the people. Filed under the
// group (B12), counted as in use by Admin → Photos. Tap one to see it big.
import { useEffect, useRef, useState } from 'react'
import { Camera, X } from 'lucide-react'
import { toast } from 'sonner'
import type { PlaceVisit } from '@/hooks/use-crumbs-data'
import { photoUrl, removePhoto, uploadPhoto } from '@/lib/photos'
import { haptic } from '@/lib/motion'
import { ThumbImg } from './thumb-img'
import { isNetworkError } from '@/lib/offline-queue'
import { onPhotoQueue, queuePhoto, queuedPhotos } from '@/lib/photo-queue'
import { Overlay } from './overlay'

export const MAX_VISIT_PHOTOS = 3

export function VisitPhotos({
  visit,
  groupId,
  supabase,
  demo,
  canEdit,
  onChange,
}: {
  visit: PlaceVisit
  groupId: string
  supabase: any
  demo: boolean
  canEdit: boolean
  onChange: (paths: string[]) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const paths = visit.photo_paths ?? []
  // #370 (Round 142): photos taken without signal, waiting on this phone
  const [waiting, setWaiting] = useState<{ id: string; url: string }[]>([])
  useEffect(() => {
    let urls: string[] = []
    const load = () =>
      queuedPhotos().then((jobs) => {
        urls.forEach((u) => URL.revokeObjectURL(u))
        const mine = jobs.filter((j) => j.visitId === visit.id).map((j) => ({ id: j.id, url: URL.createObjectURL(j.blob) }))
        urls = mine.map((m) => m.url)
        setWaiting(mine)
      })
    load()
    const stop = onPhotoQueue(load)
    return () => {
      stop()
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [visit.id])

  async function save(next: string[]) {
    if (demo) {
      onChange(next)
      return true
    }
    const { error } = await supabase.from('place_visits').update({ photo_paths: next }).eq('id', visit.id)
    if (error) {
      toast.error(/photo_paths|schema cache/i.test(error.message ?? '') ? 'Visit photos aren’t switched on yet' : error.message)
      return false
    }
    onChange(next)
    return true
  }

  async function add(files: FileList | null) {
    const picked = [...(files ?? [])].slice(0, MAX_VISIT_PHOTOS - paths.length - waiting.length)
    if (!picked.length) return
    if (demo) return toast('Photos need the real database, not demo mode')
    setBusy(true)
    const keep = async () => {
      const { data } = await supabase.auth.getSession()
      const userId = data?.session?.user?.id
      if (!userId) throw new Error('Could not upload that photo')
      for (const file of picked) await queuePhoto({ visitId: visit.id, groupId, userId, blob: file })
      toast('No signal. The photos will upload when you’re back online')
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      try {
        await keep()
      } catch (error: any) {
        toast.error(error?.message || 'Could not keep that photo')
      } finally {
        setBusy(false)
        if (input.current) input.current.value = ''
      }
      return
    }
    try {
      const added: string[] = []
      for (const file of picked) added.push(await uploadPhoto(supabase, groupId, file))
      if (!(await save([...paths, ...added]))) await Promise.all(added.map((p) => removePhoto(supabase, p)))
      else haptic('success')
    } catch (error: any) {
      if (isNetworkError(error)) await keep().catch(() => toast.error('Could not upload that photo'))
      else toast.error(error?.message || 'Could not upload that photo')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  async function remove(path: string) {
    setOpen(null)
    if (await save(paths.filter((p) => p !== path))) await removePhoto(supabase, path)
  }

  if (!paths.length && !waiting.length && !canEdit) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      {paths.map((path) => (
        <button
          key={path}
          className="overflow-hidden rounded-xl"
          aria-label="See this photo"
          onClick={() => setOpen(path)}
        >
          <ThumbImg path={path} alt="Visit photo" className="size-14 object-cover" />
        </button>
      ))}
      {waiting.map((w) => (
        <span key={w.id} className="visit-photo-waiting" title="Waiting for signal">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={w.url} alt="Visit photo waiting to upload" className="size-14 rounded-xl object-cover" />
        </span>
      ))}
      {canEdit && paths.length + waiting.length < MAX_VISIT_PHOTOS && (
        <>
          <button
            className="chip chip-sm"
            disabled={busy}
            onClick={() => input.current?.click()}
            aria-label="Add a photo to this visit"
          >
            <Camera size={14} /> {busy ? 'Adding…' : paths.length ? 'Add' : 'Add photos'}
          </button>
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(event) => add(event.target.files)}
          />
        </>
      )}
      {open && (
        <Overlay label="Visit photo" title="Visit photo" onClose={() => setOpen(null)}>
          <div className="flex flex-col gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(open) ?? ''} alt="Visit photo" className="w-full rounded-2xl" />
            {canEdit && (
              <button className="secondary text-destructive" onClick={() => remove(open)}>
                <X size={16} /> Remove this photo
              </button>
            )}
          </div>
        </Overlay>
      )}
    </div>
  )
}
