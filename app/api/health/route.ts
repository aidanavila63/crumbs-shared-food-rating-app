// #350 (Round 132): is Crumbs up? The uptime check (.github/workflows/uptime.yml) calls this every
// two hours. 200 when the site and the database answer; 503 (with which part failed) when not.
// Says nothing about anyone's data.
export const dynamic = 'force-dynamic'

async function answers(url: string, headers: Record<string, string>) {
  try {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(6000), cache: 'no-store' })
    return response.status < 500
  } catch {
    return false
  }
}

export async function GET() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
  const database = base ? await answers(`${base}/auth/v1/health`, { apikey: key }) : false
  const ok = database
  return Response.json(
    { ok, site: true, database, build: process.env.NEXT_PUBLIC_BUILD_ID ?? 'local', at: new Date().toISOString() },
    { status: ok ? 200 : 503, headers: { 'cache-control': 'no-store' } },
  )
}
