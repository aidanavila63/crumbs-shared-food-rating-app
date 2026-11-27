import { createBrowserClient } from '@supabase/ssr'
import { inTry, TRY_SUPABASE_URL } from './demo.ts'

export function createClient() {
  // #310: the sample group at /try talks to an address that doesn't exist, so it can't read or
  // change anyone's data, even for someone who is signed in on the same phone.
  const url = inTry()
    ? TRY_SUPABASE_URL
    : process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'placeholder-anon-key'
  return createBrowserClient(url, key)
}
