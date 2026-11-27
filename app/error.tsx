'use client'
import { useEffect } from 'react'
import dynamic from 'next/dynamic'
// loaded only when the error page actually shows (this file is part of every page's download)
const HomeArt = dynamic(() => import('@/components/empty-art').then((m) => m.HomeArt), { ssr: false })

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="surface w-full max-w-sm text-center">
        {/* #334 (Round 129) */}
        <div className="overflow-hidden rounded-[20px]">
          <HomeArt />
        </div>
        <h1 className="mt-4 font-serif text-2xl font-bold">Something crumbled</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your places are safe. Try again, and if it keeps happening, reload the app.
        </p>
        <button className="primary mt-5 w-full" onClick={reset}>
          Try again
        </button>
      </div>
    </main>
  )
}
