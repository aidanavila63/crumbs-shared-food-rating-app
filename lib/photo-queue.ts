// #370 (Round 142): visit photos taken without signal wait on the phone (IndexedDB, since photos
// are too big for localStorage) and upload when you're back online. Quick logs already wait the
// same way (#75, lib/offline-queue.ts).
import { uploadPhoto } from './photos.ts'

export type PhotoJob = { id: string; visitId: string; groupId: string; userId: string; blob: Blob; at: number }

const DB = 'crumbs-offline'
const STORE = 'photos'
const EVENT = 'crumbs-photo-queue'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    // Version 2 (Round 165): on some phones another feature made this database first, without the
    // photos' store, and waiting photos could never be kept. Photos already waiting stay.
    const req = indexedDB.open(DB, 2)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }).finally(() => db.close())
}

const changed = () => window.dispatchEvent(new Event(EVENT))

export async function queuePhoto(job: Omit<PhotoJob, 'id' | 'at'>) {
  const row: PhotoJob = { ...job, id: crypto.randomUUID(), at: Date.now() }
  await run('readwrite', (s) => s.put(row))
  changed()
  return row
}

export async function queuedPhotos(): Promise<PhotoJob[]> {
  try {
    return await run('readonly', (s) => s.getAll() as IDBRequest<PhotoJob[]>)
  } catch {
    return []
  }
}

export async function dropPhoto(id: string) {
  await run('readwrite', (s) => s.delete(id))
  changed()
}

export function onPhotoQueue(listener: () => void) {
  window.addEventListener(EVENT, listener)
  return () => window.removeEventListener(EVENT, listener)
}

/** Paths after adding `path`, keeping at most `max` and no repeats. */
export const withPhoto = (paths: string[] | null | undefined, path: string, max = 3) =>
  [...new Set([...(paths ?? []), path])].slice(0, max)

let flushing = false
/** Uploads what's waiting for this user. A visit that isn't saved yet (its quick log is still
 *  waiting too) keeps its photos for next time. Returns how many went up. */
export async function flushPhotos(supabase: any, userId: string) {
  if (flushing || (typeof navigator !== 'undefined' && !navigator.onLine)) return 0
  flushing = true
  let sent = 0
  try {
    for (const job of (await queuedPhotos()).filter((j) => j.userId === userId)) {
      const { data: visit, error } = await supabase.from('place_visits').select('id,photo_paths').eq('id', job.visitId).maybeSingle()
      if (error) break
      if (!visit) {
        // gone for good after a week (the visit was deleted, or never made it)
        if (Date.now() - job.at > 7 * 864e5) await dropPhoto(job.id)
        continue
      }
      if ((visit.photo_paths ?? []).length >= 3) {
        await dropPhoto(job.id)
        continue
      }
      const path = await uploadPhoto(supabase, job.groupId, job.blob)
      const { error: saveError } = await supabase
        .from('place_visits')
        .update({ photo_paths: withPhoto(visit.photo_paths, path) })
        .eq('id', job.visitId)
      if (saveError) break
      await dropPhoto(job.id)
      sent++
    }
  } catch {
    // no signal again: try next time
  } finally {
    flushing = false
  }
  return sent
}
