'use client'
import { useEffect, useState } from 'react'
import { onQueueChange, queued } from '@/lib/offline-queue'
import { onPhotoQueue, queuedPhotos } from '@/lib/photo-queue'

export function OfflineBanner() {
  const [offline, setOffline] = useState(false)
  const [waiting, setWaiting] = useState(0)
  const [photos, setPhotos] = useState(0)
  useEffect(() => {
    const count = () => setWaiting(queued().length)
    count()
    return onQueueChange(count)
  }, [])
  // #370 (Round 142)
  useEffect(() => {
    const count = () => {
      queuedPhotos().then((list) => setPhotos(list.length))
    }
    count()
    return onPhotoQueue(count)
  }, [])
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  if (!offline && !waiting && !photos) return null
  const parts = [
    waiting ? `${waiting} log${waiting === 1 ? '' : 's'}` : null,
    photos ? `${photos} photo${photos === 1 ? '' : 's'}` : null,
  ].filter(Boolean)
  // Round 165: a small pill above the tab bar. The old banner covered the group name, the menu and
  // your profile for as long as there was no signal.
  return (
    <div role="status" className="offline-pill">
      {offline
        ? parts.length
          ? `No signal. ${parts.join(' and ')} waiting to send`
          : 'No signal. Changes are kept on this phone'
        : `Sending ${parts.join(' and ')}…`}
    </div>
  )
}
