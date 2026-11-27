'use client'
import { useState } from 'react'
import { toast } from 'sonner'
import { OnRow } from './onboarding'

/**
 * Google or an email link (with a 6-digit code) sign-in. `next` = where to land after signing in (a Crumbs path,
 * e.g. the invite page). If the sign-in service won't send you back there, Crumbs still does:
 * the invite is remembered on the phone and the app forwards you to it.
 */
export function SignInForm({
  supabase,
  next = '/',
  onSent,
}: {
  supabase: any
  next?: string
  /** Round 112: the sign-in screen hides its title while "Check your email" shows */
  onSent?: (sent: boolean) => void
}) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const setSentAnd = (value: boolean) => {
    setSent(value)
    onSent?.(value)
  }
  const callback = () => {
    const base =
      process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL || `${location.origin}/auth/callback`
    return next === '/' ? base : `${base}?next=${encodeURIComponent(next)}`
  }

  async function magic() {
    setBusy(true)
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: callback() },
    })
    setBusy(false)
    if (error) toast.error(error.message)
    else setSentAnd(true)
  }

  // Third pass #3 (Round 78): on an iPhone home-screen app the link opens Safari instead, so the
  // email can also carry a 6-digit code to type here (Supabase's email template needs {{ .Token }}).
  async function signInWithCode() {
    setBusy(true)
    const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' })
    setBusy(false)
    if (error)
      return toast.error(/expired|invalid/i.test(error.message) ? 'That code didn’t work. It may have expired, so send a new one.' : error.message)
    window.location.href = next
  }

  const google = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      // always show Google's account picker, so a phone signed into several Google accounts
      // doesn't drop you into the wrong one (Round 100)
      options: { redirectTo: callback(), queryParams: { prompt: 'select_account' } },
    })
    if (error) toast.error(error.message)
  }

  // Round 112: "Check your email" in the onboarding look (Aidan's note on the one-hour link).
  if (sent)
    return (
      <div className="mt-2 flex flex-col gap-4" role="status">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="onboard-mail" aria-hidden="true">
            ✉️
          </span>
          <h2 className="onboard-title !text-3xl">Check your email</h2>
          <p className="onboard-lead">
            We sent a sign-in link to <strong className="text-foreground">{email}</strong>. Check
            spam too.
          </p>
        </div>
        <div className="onboard-group">
          <OnRow emoji="⏱️" title="Good for one hour, one time">
            The link works once, for an hour after it’s sent. To sign in again later, request a
            new link.
          </OnRow>
        </div>
        <div className="onboard-group">
          <p className="m-0 text-sm font-bold">Or type the 6-digit code from the email</p>
          <input
            className="field text-center text-2xl tracking-[0.5em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            aria-label="6-digit code"
            placeholder="······"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
            onKeyDown={(event) => event.key === 'Enter' && code.length === 6 && !busy && signInWithCode()}
          />
          <button className="primary w-full" disabled={code.length !== 6 || busy} onClick={signInWithCode}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </div>
        <button className="onboard-link self-center" onClick={() => setSentAnd(false)}>
          Use a different email
        </button>
      </div>
    )
  return (
    <div className="onboard-group mt-2">
      <button className="secondary flex w-full items-center justify-center gap-2" onClick={google}>
        <GoogleG />
        Continue with Google
      </button>
      <p className="onboard-or m-0">or</p>
      <input
        aria-label="Email address"
        onKeyDown={(event) => event.key === 'Enter' && email && !busy && magic()}
        className="field"
        type="email"
        autoComplete="email"
        placeholder="you@email.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <button className="primary w-full" disabled={!email || busy} onClick={magic}>
        {busy ? 'Sending…' : 'Email me a sign-in link'}
      </button>
    </div>
  )
}

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h6a5.1 5.1 0 0 1-2.2 3.4v2.8h3.6c2.1-1.9 3.2-4.8 3.2-8.2z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.4-2.7l-3.6-2.8c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2v2.9A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.7 14a6.6 6.6 0 0 1 0-4.2V7H2a11 11 0 0 0 0 9.9z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2 7l3.7 2.9C6.6 7.3 9.1 5.4 12 5.4z" />
    </svg>
  )
}
