// Round 115: a photo for a link preview, fetched on the server and passed in as a data URI, so a
// slow or missing photo can't break the whole picture (it falls back to a warm block instead).
export async function ogPhoto(url: string | null | undefined, timeoutMs = 2500) {
  if (!url || !/^https:\/\//.test(url)) return null
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), next: { revalidate: 3600 } })
    const type = response.headers.get('content-type') ?? ''
    if (!response.ok || !/^image\/(jpeg|png)/.test(type)) return null
    const bytes = await response.arrayBuffer()
    if (bytes.byteLength > 3_000_000) return null
    return `data:${type.split(';')[0]};base64,${Buffer.from(bytes).toString('base64')}`
  } catch {
    return null
  }
}
