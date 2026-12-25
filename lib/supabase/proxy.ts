import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  // Never take the whole site down because of config or a Supabase hiccup.
  if (!url || !key) return response
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        )
      },
    },
  })
  try {
    // Round 165: only renews a sign-in that's about to run out (that needs the network); one that's
    // still good is read from the cookie, so opening Crumbs doesn't wait for the sign-in service.
    // Nothing here decides who may see what: the database and server routes check that themselves.
    await supabase.auth.getSession()
  } catch (error) {
    console.error('Session refresh failed', error)
  }
  return response
}
