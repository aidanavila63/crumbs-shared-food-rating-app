/** @type {import('next').NextConfig} */
// Round 74: basic browser safety rules on every page. Nobody else may show Crumbs inside a frame
// (stops "click-jacking"), files are only read as what they say they are, other sites learn only
// that a visitor came from Crumbs (not which page), and the page may use location and the camera
// itself but can't hand them, or the microphone, to anything embedded.
//
// #312 (Round 131): a Content Security Policy. Scripts may only come from Crumbs itself and the
// few services it uses (Google Maps, Cloudflare's robot check, PostHog if it's switched on), so a
// script slipped in from anywhere else can't run. The page may only talk to Crumbs, its database,
// Google Maps, Open-Meteo (weather) and PostHog. Pictures may come from any https address (photos,
// map tiles, Google profile pictures). Production only: the dev server needs eval.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
const supabaseWs = supabase.replace(/^https:/, 'wss:')
const posthog = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com'
export const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js puts small inline scripts in every page (no nonces on static pages), hence 'unsafe-inline'
  `script-src 'self' 'unsafe-inline' https://maps.googleapis.com https://maps.gstatic.com https://challenges.cloudflare.com https://*.posthog.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' ${supabase} ${supabaseWs} https://*.supabase.co wss://*.supabase.co https://maps.googleapis.com https://places.googleapis.com https://api.open-meteo.com ${posthog} https://*.posthog.com https://challenges.cloudflare.com`,
  // Round 152: 'self' so the owner tools can show the table menu and print page inside the app
  "frame-src 'self' https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

// Round 152: the table menu and its print page may be shown inside Crumbs itself (the owner tools
// open them with a Back button instead of a new tab). Still nobody else's site.
const framedByCrumbs = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  {
    key: 'Content-Security-Policy',
    value:
      process.env.NODE_ENV === 'production'
        ? contentSecurityPolicy.replace("frame-ancestors 'none'", "frame-ancestors 'self'")
        : "frame-ancestors 'self'",
  },
]

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Content-Security-Policy',
    value: process.env.NODE_ENV === 'production' ? contentSecurityPolicy : "frame-ancestors 'none'",
  },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(self), microphone=()' },
]

// Round 77 (third pass #5): which build this is, shown in Settings and Admin, and compared with
// /api/version so an open app can say "Update ready".
const BUILD_ID = (process.env.VERCEL_GIT_COMMIT_SHA || 'local').slice(0, 7)

const nextConfig = {
  env: {
    NEXT_PUBLIC_BUILD_ID: BUILD_ID,
    NEXT_PUBLIC_BUILD_TIME: new Date().toISOString(),
  },
  // Round 74: type errors stop a build again (the type check has been clean since Round 39).
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    unoptimized: true,
  },
  async headers() {
    // later rules win for the same header, so the menu pages come last
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/r/:city/:slug/menu', headers: framedByCrumbs },
      { source: '/r/:city/:slug/menu/print', headers: framedByCrumbs },
      // #392 (Round 157): the owner previews their TV menu inside their tools
      { source: '/r/:city/:slug/tv', headers: framedByCrumbs },
    ]
  },
}

export default nextConfig
