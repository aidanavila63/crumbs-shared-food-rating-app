// #313 (Round 131): screenshot check. Photographs the main screens of the demo build at phone size
// (clock fixed, animations off) into ./screens, compares each with the same screen from the last
// run on main (./screens-baseline, kept by GitHub's cache) and lists what changed in the run
// summary, with a picture of the differences. It never fails the build: a change may be on purpose.
// Run against `next start` with NEXT_PUBLIC_DEMO_MODE=true: node tests/e2e/screens.mjs [url]
import { chromium } from 'playwright'
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs'

const url = process.argv[2] ?? 'http://localhost:3000'
const OUT = 'screens'
const BASE = 'screens-baseline'
const DIFF = 'screens-diff'
for (const dir of [OUT, DIFF]) mkdirSync(dir, { recursive: true })

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
await context.addInitScript(() => localStorage.setItem('crumbs-motion', JSON.stringify({ animations: false })))
const page = await context.newPage()
await page.clock.install({ time: new Date('2026-11-20T18:30:00-05:00') })
const problems = []
page.on('pageerror', (error) => problems.push(error.message))

const settle = async () => {
  await page.evaluate(() => document.querySelector('nextjs-portal')?.remove())
  await page.waitForTimeout(1200)
}
const shot = async (name) => {
  await settle()
  await page.screenshot({ path: `${OUT}/${name}.png` })
}
async function screen(name, go) {
  try {
    await go()
    await shot(name)
  } catch (error) {
    problems.push(`${name}: ${error.message.split('\n')[0]}`)
  }
}
const home = async () => {
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Group menu' }).waitFor({ timeout: 15000 })
}
const sub = (name) =>
  page.getByRole('tab', { name }).or(page.getByRole('button', { name, exact: true })).first().click()
const tab = (name) => page.getByRole('button', { name: new RegExp(`^${name}`) }).last().click()

await screen('welcome', () => page.goto(`${url}/welcome`, { waitUntil: 'networkidle' }))
await screen('places', home)
await screen('place', () => page.getByRole('button', { name: 'Open Hana Ramen' }).click())
await screen('lists', async () => {
  await home()
  await sub('Lists')
})
await screen('home-cooking', () => sub('Home'))
await screen('map', async () => {
  await home()
  await tab('Map')
})
await screen('decide', () => tab('Decide'))
await screen('group', () => tab('Group'))
await screen('profile', async () => {
  await home()
  await page.getByRole('button', { name: 'Open your profile' }).click()
})
await screen('settings', () => page.getByRole('button', { name: 'Settings' }).click())
await screen('not-found', () => page.goto(`${url}/no-such-page`, { waitUntil: 'networkidle' }))
await screen('public-profile', () => page.goto(`${url}/u/mayaeats`, { waitUntil: 'networkidle' }))

// Compare in the browser (no extra packages): count pixels that differ by more than a little, and
// draw them in red over a faded copy of the new screen.
const compare = await browser.newPage()
const rows = []
const names = ['welcome', 'places', 'place', 'lists', 'home-cooking', 'map', 'decide', 'group', 'profile', 'settings', 'not-found', 'public-profile']
for (const name of names) {
  const now = `${OUT}/${name}.png`
  const before = `${BASE}/${name}.png`
  if (!existsSync(now)) continue
  if (!existsSync(before)) {
    rows.push(`| ${name} | new (nothing to compare with yet) |`)
    continue
  }
  const toData = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`
  const result = await compare.evaluate(
    async ([a, b]) => {
      const load = (src) => new Promise((ok, no) => Object.assign(new Image(), { onload() { ok(this) }, onerror: no, src }))
      const [x, y] = await Promise.all([load(a), load(b)])
      const w = Math.max(x.width, y.width)
      const h = Math.max(x.height, y.height)
      const read = (img) => {
        const c = new OffscreenCanvas(w, h)
        const g = c.getContext('2d')
        g.drawImage(img, 0, 0)
        return g.getImageData(0, 0, w, h)
      }
      const p = read(x)
      const q = read(y)
      const out = new OffscreenCanvas(w, h)
      const g = out.getContext('2d')
      g.globalAlpha = 0.25
      g.drawImage(y, 0, 0)
      g.globalAlpha = 1
      const marks = g.getImageData(0, 0, w, h)
      let changed = 0
      for (let i = 0; i < p.data.length; i += 4) {
        const d = Math.abs(p.data[i] - q.data[i]) + Math.abs(p.data[i + 1] - q.data[i + 1]) + Math.abs(p.data[i + 2] - q.data[i + 2])
        if (d > 48) {
          changed++
          marks.data.set([230, 30, 30, 255], i)
        }
      }
      g.putImageData(marks, 0, 0)
      const blob = await out.convertToBlob({ type: 'image/png' })
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let bin = ''
      for (const byte of bytes) bin += String.fromCharCode(byte)
      return { share: changed / (w * h), png: btoa(bin) }
    },
    [toData(before), toData(now)],
  )
  if (result.share > 0.002) {
    writeFileSync(`${DIFF}/${name}.png`, Buffer.from(result.png, 'base64'))
    rows.push(`| ${name} | **changed** (${(result.share * 100).toFixed(1)}% of the screen) |`)
  } else rows.push(`| ${name} | same |`)
}
await browser.close()

const summary = [
  '### Screenshot check',
  'Each screen next to the same screen from the last run on main. Changed ones have a red-marked picture in the "screens" download of this run.',
  '',
  '| Screen | |',
  '|---|---|',
  ...rows,
  ...(problems.length ? ['', `Couldn't photograph: ${problems.join('; ')}`] : []),
].join('\n')
console.log(summary)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`)
