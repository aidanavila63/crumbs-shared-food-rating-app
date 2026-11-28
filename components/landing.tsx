// Round 76: what Crumbs is, shown to everyone who isn't signed in before any sign-in box, at the
// app's own address (/) and at /welcome. Round 112: the app's look and Aidan's wording. Signing in
// is one tap away ("Sign in"), and the page says plainly that each new person is let in by hand. No hooks here, so both a server page (/welcome)
// and the app itself can show it; `onSignIn` is only passed by the app.
import Link from 'next/link'
import { Collage, OnGroup, OnRow, OnboardPage } from '@/components/onboarding'
import { WaitlistForm } from '@/components/waitlist-form'
import { ExpiredLinkRedirect } from '@/components/expired-link-redirect'
import { LegalLinks } from '@/components/legal-page'
import { RememberGroupFrom } from '@/components/remember-from'

const FEATURES = [
  ['📍', 'Your own food map', 'A visual map of everywhere you want to try and have been, along with the scores from each time you and your friends went.'],
  ['⭐', 'Rate places and dishes', 'Ratings for each place and dish, so you know what you liked or if you want to try something else.'],
  ['👥', 'Better with your people', 'Friends, family, or that special person in your life. Everyone tries it out together and shares their opinions for next time.'],
  ['💘', 'Decide where to eat', 'Having trouble deciding where to go? Choose any of our fun ways to pick a place, or take a quick suggestion from the app itself!'],
  ['📅', 'Plan it', 'After deciding where to go, set the date with everyone through RSVPs. Nights out, food and bar crawls, and so much more.'],
  ['🏠', 'Home cooking too', 'We have a spot for our avid cooks too. The Home tab has everything for logging recipes, leaving notes on what to change next time, and trying recipes from other home chefs!'],
  ['🔒', 'Private by default', 'Crumbs understands how important privacy is, so you control what’s made public. Your info stays locked within your groups unless you choose otherwise.'],
  ['🏆', 'Remember it', 'Streaks, badges, and a full year-in-food wrap-up! Crumbs helps you remember the special moments you share throughout the year with the people you love.'],
] as const

const STEPS = [
  ['Ask to join', 'Sign in with Google or your email and ask. Until full release, everyone is approved by hand, usually within a day.'],
  ['Add your places', 'Search or tap the map, bring in a saved list from your maps app, or log where you ate tonight.'],
  ['Bring people in', 'Build a group and invite everyone you want!'],
] as const

export function Landing({ onSignIn }: { onSignIn?: () => void }) {
  const signIn = (label: string, className: string) =>
    onSignIn ? (
      <button className={className} onClick={onSignIn}>
        {label}
      </button>
    ) : (
      <Link href="/?signin=1" className={className}>
        {label}
      </Link>
    )
  return (
    <OnboardPage wide right={signIn('Sign in', 'onboard-link')}>
      <RememberGroupFrom />
      <ExpiredLinkRedirect />
      <section className="onboard-hero welcome-hero">
        <div>
          <Collage />
        </div>
        <div className="flex flex-col gap-4">
          <span className="onboard-tag">Approved by hand until full release</span>
          <h1 className="onboard-hero-title">Everywhere you eat, in one place.</h1>
          <p className="onboard-lead max-w-xl text-lg">
            Every restaurant you love, every dish worth ordering again and every place you want to
            try, for you and the people you eat with.
          </p>
          <div className="flex max-w-md flex-col gap-3 sm:flex-row">
            <a href="#waitlist" className="primary flex-1 text-center">
              Join the waitlist
            </a>
            {signIn('Sign in or ask to join', 'secondary flex-1 text-center')}
          </div>
          {/* #310: a full page load, so the sample starts on its own (see lib/demo.ts) */}
          <a href="/try" className="onboard-link onboard-try">
            Look around a sample group
          </a>
          <p className="onboard-fine onboard-fine-left">Free. Works on any phone like an app.</p>
        </div>
      </section>

      <OnGroup label="What you can do" className="onboard-features-wrap">
        <div className="onboard-features">
          {FEATURES.map(([emoji, title, body]) => (
            <OnRow key={title} emoji={emoji} title={title}>
              {body}
            </OnRow>
          ))}
        </div>
      </OnGroup>

      <OnGroup label="How it works">
        {STEPS.map(([title, body], index) => (
          <div key={title} className="onboard-row">
            <span className="onboard-step">{index + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{title}</span>
              <span className="block text-sm leading-5 text-muted-foreground">{body}</span>
            </span>
          </div>
        ))}
      </OnGroup>

      <section id="waitlist" className="flex scroll-mt-6 flex-col gap-3">
        <h2 className="onboard-h2">Get in early</h2>
        <p className="onboard-lead">
          People are let in a few at a time. Leave your email and we’ll send one email when there’s
          a spot.
        </p>
        <WaitlistForm />
      </section>

      <footer className="flex flex-col items-center gap-2 pb-4">
        <p className="onboard-fine">
          An invite link from a friend doesn’t skip the wait. You’ll land in their group once
          you’re approved.
        </p>
        {/* #296 (Round 134) */}
        <a href="/for-restaurants" className="onboard-link onboard-try">
          Own a restaurant?
        </a>
        <LegalLinks className="mt-1" />
      </footer>
    </OnboardPage>
  )
}
