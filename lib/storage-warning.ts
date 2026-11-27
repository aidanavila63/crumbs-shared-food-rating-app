// Round 119: the warning text when the free database or photo storage passes 80%.
const FREE = { db: 500 * 1024 ** 2, photos: 1024 ** 3 }

export function storageWarning(stats: { db_bytes?: number; storage_bytes?: number } | null) {
  if (!stats) return null
  const db = Math.round(((stats.db_bytes ?? 0) / FREE.db) * 100)
  const photos = Math.round(((stats.storage_bytes ?? 0) / FREE.photos) * 100)
  const full = [
    photos >= 80 ? `Photo storage is ${photos}% full` : null,
    db >= 80 ? `The database is ${db}% full` : null,
  ].filter(Boolean)
  return full.length ? `${full.join('. ')}. The meters and what to do are in Admin.` : null
}
