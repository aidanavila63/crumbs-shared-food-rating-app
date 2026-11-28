'use client'
// #330 / #331 (Round 129): pictures to share, drawn on the phone (nothing uploaded): a rating
// card ("Hana Ramen · 4.5 /5 · get the tonkotsu") and an invite card (the friends picture, the
// group's name and code). 1080 × 1350 (a 4:5 post; stories crop it fine).
export const CARD_W = 1080
export const CARD_H = 1350

const PLUM = '#7b2d5b'
const INK = '#1c2a23'
const MUTED = '#5b6b62'
const PAGE = '#f3f1ec'

function loadImage(src: string, cors = true) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    if (cors) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function cover(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const sw = w / scale
  const sh = h / scale
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h)
}

/** Shrinks the font until the text fits the width. */
function fit(g: CanvasRenderingContext2D, text: string, font: (px: number) => string, px: number, width: number) {
  let size = px
  g.font = font(size)
  while (g.measureText(text).width > width && size > 28) g.font = font((size -= 2))
}

function finish(c: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('No image'))), 'image/png'))
}

function page() {
  const c = document.createElement('canvas')
  c.width = CARD_W
  c.height = CARD_H
  const g = c.getContext('2d')!
  g.fillStyle = PAGE
  g.fillRect(0, 0, CARD_W, CARD_H)
  return { c, g }
}

const serif = (px: number) => `400 ${px}px Georgia, 'Times New Roman', serif`
const sans = (weight: number) => (px: number) => `${weight} ${px}px system-ui, -apple-system, sans-serif`

export async function ratingCard({
  name,
  score,
  line,
  sub,
  photo,
  emoji,
  warm,
}: {
  name: string
  /** e.g. "4.5" */
  score: string | null
  /** e.g. "get the tonkotsu" */
  line: string | null
  /** e.g. "Ramen · Toronto" */
  sub: string | null
  photo: string | null
  emoji: string
  warm: [string, string]
}) {
  const { c, g } = page()
  // the photo (or a warm colour with the food emoji) across the top, rounded like the app's cards
  const top = { x: 60, y: 60, w: CARD_W - 120, h: 780 }
  g.save()
  g.beginPath()
  g.roundRect(top.x, top.y, top.w, top.h, 56)
  g.clip()
  let drew = false
  if (photo) {
    try {
      cover(g, await loadImage(photo), top.x, top.y, top.w, top.h)
      drew = true
    } catch {}
  }
  if (!drew) {
    const fill = g.createLinearGradient(top.x, top.y, top.x + top.w, top.y + top.h)
    fill.addColorStop(0, warm[0])
    fill.addColorStop(1, warm[1])
    g.fillStyle = fill
    g.fillRect(top.x, top.y, top.w, top.h)
    g.font = '260px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(emoji, CARD_W / 2, top.y + top.h / 2)
  }
  g.restore()
  // name, score, the line
  g.textBaseline = 'alphabetic'
  g.textAlign = 'left'
  g.fillStyle = INK
  fit(g, name, serif, 96, score ? 640 : 920)
  g.fillText(name, 80, 960)
  if (score) {
    g.textAlign = 'right'
    g.fillStyle = PLUM
    g.font = serif(110)
    const unit = ' /5'
    g.fillText(score, CARD_W - 80 - g.measureText(unit).width * 0.5, 960)
    g.font = sans(600)(46)
    g.fillStyle = MUTED
    g.fillText(unit, CARD_W - 80, 960)
  }
  g.textAlign = 'left'
  if (sub) {
    g.fillStyle = MUTED
    fit(g, sub, sans(500), 42, 920)
    g.fillText(sub, 80, 1030)
  }
  if (line) {
    g.fillStyle = INK
    fit(g, `“${line}”`, serif, 64, 920)
    g.fillText(`“${line}”`, 80, 1140)
  }
  g.fillStyle = PLUM
  g.font = sans(700)(40)
  g.textAlign = 'center'
  g.fillText('made with Crumbs', CARD_W / 2, CARD_H - 70)
  return finish(c)
}

/** An inline SVG made ready to load as a picture: its namespace and a real size (from its viewBox). */
export function standalone(svg: string, width = 1440) {
  const box = /viewBox="([\d.\s-]+)"/.exec(svg)?.[1]?.trim().split(/\s+/).map(Number)
  const height = box && box[2] > 0 ? Math.round((width * box[3]) / box[2]) : Math.round(width / 2)
  return svg.replace(/^<svg\b/, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"`)
}

export async function inviteCard({ art, group, code, emoji }: { art: string; group: string; code: string; emoji: string }) {
  const { c, g } = page()
  const top = { x: 60, y: 60, w: CARD_W - 120, h: 640 }
  g.save()
  g.beginPath()
  g.roundRect(top.x, top.y, top.w, top.h, 56)
  g.clip()
  try {
    cover(g, await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(standalone(art))}`, false), top.x, top.y, top.w, top.h)
  } catch {
    g.fillStyle = '#e9b98a'
    g.fillRect(top.x, top.y, top.w, top.h)
  }
  g.restore()
  g.textAlign = 'center'
  g.fillStyle = MUTED
  g.font = sans(600)(44)
  g.fillText('Come eat with us on Crumbs', CARD_W / 2, 810)
  g.fillStyle = INK
  fit(g, `${emoji} ${group}`, serif, 104, 940)
  g.fillText(`${emoji} ${group}`, CARD_W / 2, 940)
  // the code, big, in a white pill
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.roundRect(CARD_W / 2 - 330, 1010, 660, 150, 75)
  g.fill()
  g.fillStyle = PLUM
  g.font = sans(800)(84)
  g.fillText(code.split('').join(' '), CARD_W / 2, 1115)
  g.fillStyle = MUTED
  g.font = sans(500)(38)
  g.fillText('Group code', CARD_W / 2, 1220)
  g.fillStyle = PLUM
  g.font = sans(700)(40)
  g.fillText('made with Crumbs', CARD_W / 2, CARD_H - 50)
  return finish(c)
}

/** The phone's share sheet with the picture, or a download where files can't be shared. */
export async function sharePicture(blob: Blob, fileName: string, text?: string) {
  const file = new File([blob], fileName, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], text })
    return 'shared'
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  return 'saved'
}

/**
 * #275 (Round 134): an owner's story picture (1080 × 1920): one big line ("Today's special",
 * "We're open", "Closed for the holiday", "Rated 4.6 on Crumbs"), a smaller line under it, the
 * restaurant's name, and "on Crumbs" at the bottom. Plum with a warm glow, made on the phone.
 */
export async function ownerStory({ big, small, name }: { big: string; small?: string | null; name: string }) {
  const c = document.createElement('canvas')
  c.width = 1080
  c.height = 1920
  const g = c.getContext('2d')!
  const fill = g.createLinearGradient(0, 0, 1080, 1920)
  fill.addColorStop(0, '#8a3466')
  fill.addColorStop(1, '#4a1d3a')
  g.fillStyle = fill
  g.fillRect(0, 0, 1080, 1920)
  const glow = g.createRadialGradient(780, 520, 40, 780, 520, 700)
  glow.addColorStop(0, 'rgba(255, 200, 140, 0.35)')
  glow.addColorStop(1, 'rgba(255, 200, 140, 0)')
  g.fillStyle = glow
  g.fillRect(0, 0, 1080, 1920)
  g.textAlign = 'center'
  g.fillStyle = '#fbe7d4'
  g.font = sans(700)(46)
  g.fillText(name.toUpperCase().slice(0, 34), 540, 420)
  // the big line, wrapped onto up to three lines
  g.fillStyle = '#ffffff'
  const words = big.split(' ')
  const lines: string[] = []
  g.font = serif(150)
  for (const word of words) {
    const last = lines[lines.length - 1]
    if (last && g.measureText(`${last} ${word}`).width <= 900) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  const size = lines.length > 3 ? 110 : 150
  g.font = serif(size)
  const top = 960 - ((lines.length - 1) * size * 1.1) / 2
  lines.slice(0, 4).forEach((line, i) => g.fillText(line, 540, top + i * size * 1.1))
  if (small) {
    g.fillStyle = '#fbe7d4'
    fit(g, small, sans(500), 54, 900)
    g.fillText(small, 540, top + lines.length * size * 1.1 + 40)
  }
  g.fillStyle = '#ffffff'
  g.font = sans(700)(44)
  g.fillText('on Crumbs', 540, 1760)
  return finish(c)
}

/**
 * #359 (Round 137): an outing collage (1080 × 1350): the day's photos in a grid, and under it the
 * places and the date. Only offered for a day with 4 or more photos.
 */
export async function collageCard({ photos, title, date }: { photos: string[]; title: string; date: string }) {
  const { c, g } = page()
  const pad = 48
  const box = { w: CARD_W - pad * 2, h: CARD_H - pad * 2 - 190 }
  const images = await Promise.all(photos.slice(0, 9).map((src) => loadImage(src).catch(() => null)))
  const shown = images.filter((img): img is HTMLImageElement => !!img)
  const { collageTiles } = await import('./food-calendar.ts')
  collageTiles(shown.length, box.w, box.h).forEach((t, i) => {
    g.save()
    g.beginPath()
    g.roundRect(pad + t.x, pad + t.y, t.w, t.h, 22)
    g.clip()
    cover(g, shown[i], pad + t.x, pad + t.y, t.w, t.h)
    g.restore()
  })
  g.fillStyle = INK
  g.textAlign = 'left'
  fit(g, title, serif, 64, CARD_W - pad * 2)
  g.fillText(title, pad, CARD_H - 120)
  g.fillStyle = MUTED
  g.font = sans(500)(36)
  g.fillText(date, pad, CARD_H - 62)
  g.textAlign = 'right'
  g.fillStyle = PLUM
  g.font = sans(800)(36)
  g.fillText('crumbs', CARD_W - pad, CARD_H - 62)
  return finish(c)
}
