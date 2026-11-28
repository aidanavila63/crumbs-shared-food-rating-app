// Round 152: the printable menu and table tents as PDF downloads (no print dialog, which a phone
// app can't come back from). Each page is drawn from the page itself, so it matches what you see.
// Letter paper, 0.35 in margins. A long menu is split between dishes, never through one.

export const PAGE = { width: 8.5 * 72, height: 11 * 72, margin: 0.35 * 72 } // points
/** CSS pixels per point (96 dpi / 72) */
const PX = 96 / 72
/** the printable area in CSS pixels */
export const AREA = {
  width: Math.round((PAGE.width - 2 * PAGE.margin) * PX),
  height: Math.round((PAGE.height - 2 * PAGE.margin) * PX),
}

/**
 * Where to end each page of something `total` px tall: as close to the page bottom as possible
 * without cutting through a block (a dish, a heading, a photo). `blocks` are [top, bottom] in px.
 * If nothing fits, the page is cut at its full height.
 */
export function pageBreaks(total: number, pageHeight: number, blocks: [number, number][]): number[] {
  const ends: number[] = []
  let start = 0
  while (total - start > pageHeight) {
    const limit = start + pageHeight
    const floor = start + pageHeight * 0.55
    let cut = limit
    for (let y = Math.floor(limit); y > floor; y -= 2) {
      if (!blocks.some(([top, bottom]) => top < y && bottom > y)) {
        cut = y
        break
      }
    }
    ends.push(cut)
    start = cut
  }
  ends.push(total)
  return ends
}

/** the blocks a page shouldn't be cut through: anything shorter than half a page */
function blocksIn(node: HTMLElement, pageHeight: number): [number, number][] {
  const box = node.getBoundingClientRect()
  // the preview may be shrunk to fit a phone; work in the page's own pixels
  const k = node.offsetWidth ? box.width / node.offsetWidth : 1
  const out: [number, number][] = []
  node.querySelectorAll<HTMLElement>('*').forEach((el) => {
    const r = el.getBoundingClientRect()
    const height = r.height / k
    if (height > 0 && height < pageHeight / 2) out.push([(r.top - box.top) / k, (r.bottom - box.top) / k])
  })
  return out
}

function download(bytes: Uint8Array, file: string) {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = file
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/**
 * Turns `nodes` (each drawn at AREA.width wide) into one PDF and downloads it. With `split`, a node
 * taller than a page runs onto as many pages as it needs.
 */
export async function downloadPdf(nodes: HTMLElement[], file: string, { split = false } = {}) {
  const [{ toPng }, { PDFDocument }] = await Promise.all([import('html-to-image'), import('pdf-lib')])
  const pdf = await PDFDocument.create()
  const inner = { width: PAGE.width - 2 * PAGE.margin, height: PAGE.height - 2 * PAGE.margin }
  for (const node of nodes) {
    const width = node.offsetWidth
    const total = node.scrollHeight
    const ends = split ? pageBreaks(total, AREA.height, blocksIn(node, AREA.height)) : [Math.min(total, AREA.height)]
    let start = 0
    for (const end of ends) {
      const height = Math.max(1, Math.round(end - start))
      // draw just this slice: move the copy up and clip it to the slice's height
      const png = await toPng(node, {
        width,
        height,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
        style: { transform: `translateY(-${start}px)`, margin: '0' },
      })
      const image = await pdf.embedPng(png)
      const page = pdf.addPage([PAGE.width, PAGE.height])
      const scale = inner.width / width
      const drawn = { width: inner.width, height: Math.min(inner.height, height * scale) }
      page.drawImage(image, {
        x: PAGE.margin,
        y: PAGE.height - PAGE.margin - drawn.height,
        width: drawn.width,
        height: drawn.height,
      })
      start = end
    }
  }
  pdf.setTitle(file.replace(/\.pdf$/, ''))
  pdf.setCreator('Crumbs')
  download(await pdf.save(), file)
}
