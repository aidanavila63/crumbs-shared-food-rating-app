import type { Metadata } from 'next'
import Link from 'next/link'
import { OnboardPage, OnGroup, OnRow } from '@/components/onboarding'
import { LegalLinks } from '@/components/legal-page'

// #296 + #298 (Round 134): for restaurant owners. What they get (all free), what they never see,
// and how to claim their page. Everything listed here is in the app today.
export const metadata: Metadata = {
  title: 'Crumbs for restaurants',
  description: 'Your page on Crumbs is free: menu, hours, specials, live wait and replies. You see totals only, never who.',
}

export default function ForRestaurants() {
  return (
    <OnboardPage
      right={
        <Link href="/welcome" className="onboard-pill">
          What’s Crumbs?
        </Link>
      }
    >
      <section className="flex flex-col gap-3">
        <span className="onboard-tag">For restaurants</span>
        <h1 className="onboard-hero-title">Your page on Crumbs is free</h1>
        <p className="onboard-lead">
          Groups of friends use Crumbs to save places, rate dishes and decide where to eat. If they’ve saved yours, it already
          has a page. Claim it to keep it right and talk back.
        </p>
      </section>

      <OnGroup label="What you get">
        <OnRow emoji="📋" title="Your menu">
          Dishes, prices, photos and Chef’s picks, menus for different times, and a printable table menu with a QR code.
        </OnRow>
        <OnRow emoji="🕒" title="Live wait and Sold out">
          Tap No wait, 15 min, 30 min or Full. Mark a dish sold out for the rest of the day.
        </OnRow>
        <OnRow emoji="⭐" title="Specials and news">
          Today’s specials and limited dishes that end by themselves, holiday hours, and booking or order links.
        </OnRow>
        <OnRow emoji="💬" title="Reply to tips">
          Answer members’ tips about your place in public, and like the good ones.
        </OnRow>
        <OnRow emoji="📈" title="How you’re doing">
          Visits, spend per person and busy times, from every group together.
        </OnRow>
        <OnRow emoji="🪧" title="Posters and stories">
          A window poster, a “Loved by 12 Crumbs groups” sticker, and Instagram story pictures, made on your phone.
        </OnRow>
        <OnRow emoji="👥" title="Your team">
          Add managers who can update the page but can’t hand it over.
        </OnRow>
      </OnGroup>

      <OnGroup label="What you never see">
        <OnRow emoji="🙈" title="Who rated you">
          Only totals, and only once at least 3 groups have rated. Never names, never one group’s scores or notes.
        </OnRow>
        <OnRow emoji="🔒" title="Groups’ own things">
          Their lists, plans, photos and comments stay in their groups.
        </OnRow>
        <OnRow emoji="✋" title="A way to change ratings">
          You can’t edit or remove anyone’s rating. You can reply to tips and report anything fake.
        </OnRow>
      </OnGroup>

      <OnGroup label="How to claim your page">
        <OnRow emoji="1️⃣" title="Sign in to Crumbs">
          Until full release, everyone is approved by hand.
        </OnRow>
        <OnRow emoji="2️⃣" title="Find your restaurant">
          Search for it, or open its link.
        </OnRow>
        <OnRow emoji="3️⃣" title="Tap “Own or manage it?”">
          Under “Something wrong or missing?”, while claims are open. Each claim is checked before the page is yours.
        </OnRow>
      </OnGroup>

      <section className="flex flex-col gap-2">
        <Link href="/" className="primary text-center">
          Open Crumbs
        </Link>
        <p className="onboard-fine">Free now, and the basics stay free.</p>
        <LegalLinks className="mt-1" />
      </section>
    </OnboardPage>
  )
}
