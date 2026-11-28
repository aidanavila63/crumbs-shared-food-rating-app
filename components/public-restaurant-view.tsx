'use client'
// /r/<city>/<name> for whoever opens the link. Strangers read it; "Save to try" and "Log a visit"
// need Crumbs, so signed-out visitors are sent to sign in first (and what they wanted is remembered).
import { StandingChips } from './standing'
import { LiciousChip } from './licious'
import { TopDishChip } from './top-dish'
import { RestaurantExtras } from './restaurant-extras'
import { WaitLine } from './wait-line'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Toaster } from 'sonner'
import { RestaurantPage } from './restaurant-page'
import { OnboardPage } from './onboarding'
import { createClient } from '@/lib/supabase'
import { addLink, rememberPendingAdd } from '@/lib/pending-add'
import { claimsOpen } from '@/lib/restaurants'
import { ClaimForm } from './claim-form'
import { SignInForm } from './sign-in-form'
import type { PublicRestaurant } from '@/lib/public-page'
import { LegalLinks } from '@/components/legal-page'

const demo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true'

export function PublicRestaurantView({ data }: { data: PublicRestaurant }) {
  const router = useRouter()
  const [uid, setUid] = useState<string | null>(null)
  const [canClaim, setCanClaim] = useState(false)
  const [signingIn, setSigningIn] = useState(false)
  useEffect(() => {
    if (demo) return
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: auth }) => setUid(auth.user?.id ?? null))
    // owners can only claim while an admin has claims open; otherwise the box isn't shown at all
    claimsOpen(supabase).then(setCanClaim)
  }, [uid])
  const join = () => {
    rememberPendingAdd(data.id)
    router.push(addLink(data.id))
  }
  async function report(text: string) {
    const supabase = createClient()
    const { error } = await supabase
      .from('feedback')
      .insert({ user_id: uid, body: text, page: `report:${data.city}/${data.slug}` })
    if (error) throw error
  }
  return (
    // Round 113: the app's look (off-white page, photo on top, round buttons, sections that open).
    <OnboardPage
      right={
        <Link href="/" className="onboard-pill">
          Open Crumbs
        </Link>
      }
    >
      <RestaurantPage data={data} onSave={join} onLog={join} onReport={uid ? report : undefined}
        live={
          <>
            <StandingChips restaurantId={data.id} supabase={createClient()} demo={demo} />
            <LiciousChip restaurantId={data.id} supabase={createClient()} demo={demo} />
            <TopDishChip restaurantId={data.id} supabase={createClient()} demo={demo} />
            <RestaurantExtras restaurantId={data.id} supabase={createClient()} demo={demo} />
            <WaitLine restaurantId={data.id} supabase={createClient()} demo={demo} />
          </>
        }
        claim={
          !canClaim ? undefined : uid ? (
            <ClaimForm restaurantId={data.id} name={data.name} supabase={createClient()} direct startOpen />
          ) : signingIn ? (
            <div className="mt-3">
              <p className="mb-2 text-xs text-muted-foreground">Sign in and you&apos;ll come straight back here to finish.</p>
              <SignInForm supabase={createClient()} next={`/r/${data.city}/${data.slug}`} />
            </div>
          ) : (
            <button type="button" className="secondary mt-3 w-full" onClick={() => setSigningIn(true)}>
              Claim this page
            </button>
          )
        }
      />
      <footer className="flex flex-col gap-4">
        <div className="onboard-group text-center">
          <p className="m-0 font-serif text-xl">Crumbs is a shared food map for you and your people.</p>
          <p className="m-0 text-sm text-muted-foreground">
            Rate places together, keep a want-to-try list and decide where to eat.
          </p>
          <Link className="primary w-full" href="/">
            Open Crumbs
          </Link>
        </div>
        {/* Aidan, Nov 17: say plainly that Crumbs is a go-between, not the restaurant. */}
        <p className="onboard-fine">
          Crumbs isn’t connected to this restaurant. Details and scores come from members and, where
          it says so, the owner. They aren’t checked, so check with the restaurant, especially for
          allergies.
        </p>
        <LegalLinks className="justify-center" />
      </footer>
      <Toaster position="top-center" richColors />
    </OnboardPage>
  )
}
