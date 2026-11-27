// Round 112: the "Getting started" card on Places (replaces the old welcome card). Each step ticks
// itself off from what's already true; the card goes away once the first steps are done (the
// home-screen one is a tip) or you hide it.

export type StartStep = { id: 'place' | 'invite' | 'visit' | 'home'; done: boolean }

export function gettingStarted({
  personal,
  places,
  members,
  visits,
  homeScreen,
}: {
  /** a just-me space has nobody to invite */
  personal: boolean
  places: number
  members: number
  visits: number
  /** Crumbs has been opened from the home screen on this device */
  homeScreen: boolean
}) {
  const steps: StartStep[] = [
    { id: 'place', done: places > 0 },
    ...(personal ? [] : [{ id: 'invite' as const, done: members > 1 }]),
    { id: 'visit', done: visits > 0 },
    { id: 'home', done: homeScreen },
  ]
  const done = steps.filter((step) => step.done).length
  // The home-screen step alone doesn't keep the card around: people who use Crumbs in the browser
  // would otherwise see it forever.
  const finished = steps.every((step) => step.done || step.id === 'home')
  return { steps, done, total: steps.length, finished }
}
