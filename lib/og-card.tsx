import { WORDMARK_ASPECT, WORDMARK_DATA_URI } from './og-wordmark'

// The picture a shared link shows in chats and feeds (1200×630). Kept apart from the routes so it
// can be drawn in a test without the database. Round 115: the app's look (off-white page, tilted
// photo tiles like the welcome page, plum score). The drawing font has no serif, so names are bold.

export type OgTile = { name: string; sub?: string | null; bg: string; photo?: string | null; letter?: string }
export type ShareCard = {
  name: string
  meta: string | null
  score: string | null
  known?: string | null
  /** Round 115: one to three tiles on the right (a photo, or a warm block with a letter) */
  tiles?: OgTile[]
  /** a round photo instead of tiles (public profiles) */
  avatar?: { photo?: string | null; letter: string }
}

const WARM = [
  ['#D8C3A5', '#9C7B57'],
  ['#E9B98A', '#C9744A'],
  ['#F0C987', '#C46A3B'],
  ['#C9A27E', '#7A4E35'],
  ['#E7C4A0', '#B5654A'],
  ['#D9B38C', '#8C5A3C'],
]
export function ogWarm(seed: string) {
  let hash = 0
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) | 0
  const [a, b] = WARM[Math.abs(hash) % WARM.length]
  return `linear-gradient(135deg, ${a}, ${b})`
}

const PLACES = [
  { rot: -8, left: 0, top: 70, w: 250, h: 330 },
  { rot: 3, left: 170, top: 20, w: 270, h: 360 },
  { rot: 10, left: 350, top: 90, w: 240, h: 310 },
]

function Tile({ tile, at, solo }: { tile: OgTile; at: (typeof PLACES)[number]; solo: boolean }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: at.left,
        top: at.top,
        width: at.w,
        height: at.h,
        display: 'flex',
        borderRadius: 34,
        overflow: 'hidden',
        background: tile.bg,
        transform: `rotate(${at.rot}deg)`,
        boxShadow: '0 24px 48px rgba(60,30,10,0.22)',
      }}
    >
      {tile.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- share images are drawn, not served
        <img src={tile.photo} alt="" width={at.w} height={at.h} style={{ objectFit: 'cover' }} />
      ) : (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: solo ? 70 : 40,
            display: 'flex',
            justifyContent: 'center',
            fontSize: solo ? 170 : 110,
            fontWeight: 800,
            color: 'rgba(255,255,255,0.88)',
          }}
        >
          {tile.letter ?? tile.name.slice(0, 1).toUpperCase()}
        </div>
      )}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          display: 'flex',
          flexDirection: 'column',
          padding: '60px 20px 18px',
          background: 'linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.6))',
          color: '#fff',
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 700 }}>{tile.name.slice(0, 22)}</div>
        {tile.sub ? <div style={{ fontSize: 20, opacity: 0.9 }}>{tile.sub}</div> : null}
      </div>
    </div>
  )
}

export function shareCard({ name, meta, score, known, tiles = [], avatar }: ShareCard) {
  const solo = tiles.length === 1
  const placed = solo ? [{ rot: 4, left: 90, top: 40, w: 340, h: 440 }] : PLACES
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        background: '#F3F1EC',
        color: '#1C2A23',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 0 64px 72px',
          width: 640,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- share images are drawn, not served */}
        <img src={WORDMARK_DATA_URI} alt="" height={56} width={Math.round(56 * WORDMARK_ASPECT)} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {meta ? (
            <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: 3, color: '#5F6E65', textTransform: 'uppercase' }}>
              {meta.slice(0, 48)}
            </div>
          ) : null}
          <div style={{ fontSize: name.length > 22 ? 64 : 84, fontWeight: 800, lineHeight: 1.04 }}>{name}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 34 }}>
          {score ? <div style={{ color: '#7B2D5B', fontWeight: 800 }}>{score}</div> : null}
          {known ? <div style={{ color: '#5F6E65' }}>{known.slice(0, 70)}</div> : null}
        </div>
      </div>
      <div style={{ position: 'relative', display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        {avatar ? (
          <div
            style={{
              width: 380,
              height: 380,
              borderRadius: 190,
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'linear-gradient(135deg, #E9B98A, #C9744A)',
              color: '#fff',
              fontSize: 180,
              fontWeight: 800,
              boxShadow: '0 24px 48px rgba(60,30,10,0.22)',
            }}
          >
            {avatar.photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- share images are drawn, not served
              <img src={avatar.photo} alt="" width={380} height={380} style={{ objectFit: 'cover' }} />
            ) : (
              avatar.letter
            )}
          </div>
        ) : (
          <div style={{ position: 'relative', display: 'flex', width: 560, height: 500 }}>
            {tiles.slice(0, 3).map((tile, i) => (
              <Tile key={i} tile={tile} at={placed[i]} solo={solo} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
