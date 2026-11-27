'use client'
import dynamic from 'next/dynamic'
import { Toaster } from 'sonner'
import { startTry } from '@/lib/demo'
import { AskHost } from './ask-host'

// The app loads only in the browser, after startTry() has turned off the API and saving.
const App = dynamic(
  () => {
    startTry()
    return import('./crumbs-app').then((m) => m.CrumbsApp)
  },
  { ssr: false, loading: () => <p className="try-loading">Loading the sample group…</p> },
)

export function TryApp() {
  return (
    <>
      <div className="try-bar" role="note">
        <span className="min-w-0 flex-1">
          <b>Sample group.</b> Nothing you do here is saved.
        </span>
        {/* A full page load on purpose: the app must start fresh, outside the sample. */}
        <a href="/welcome#waitlist" className="try-bar-join">
          Join the waitlist
        </a>
      </div>
      <App />
      <AskHost />
      <Toaster position="top-center" richColors />
    </>
  )
}
