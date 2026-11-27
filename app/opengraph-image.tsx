import { ImageResponse } from 'next/og'
import { shareCard } from '@/lib/og-card'

// Third pass #8: the picture a link to Crumbs' home page shows in a chat or feed (before, none).
// Drawn once at build time.
export const alt = 'Crumbs: your food map, for you and your people'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return new ImageResponse(
    shareCard({
      name: 'Everywhere you eat, in one place.',
      meta: 'Your shared food map',
      score: 'Rate places together',
      known: 'Save places, rate dishes, decide where to eat.',
      tiles: [
        { name: 'Hana Ramen', sub: '4.5 /5', bg: 'linear-gradient(135deg, #D8C3A5, #9C7B57)', letter: 'H' },
        { name: 'Saffron Table', sub: 'Want to try', bg: 'linear-gradient(135deg, #E9B98A, #C9744A)', letter: 'S' },
        { name: 'Taquería Sol', sub: '5.0 /5', bg: 'linear-gradient(135deg, #F0C987, #C46A3B)', letter: 'T' },
      ],
    }),
    size,
  )
}
