'use client'
// #369 (Round 142): step-by-step for bringing Google Maps places into Crumbs with Google Takeout.
// Google has no export button in Maps itself; Takeout gives a .zip with your saved lists, starred
// places and reviews. Lists other people shared with you aren't in it.
const STEPS: { title: string; body: React.ReactNode }[] = [
  {
    title: 'Open Google Takeout',
    body: (
      <>
        Go to{' '}
        <a className="font-semibold text-primary underline" href="https://takeout.google.com/" target="_blank" rel="noreferrer">
          takeout.google.com
        </a>{' '}
        on your phone or computer, signed in to the Google account with your saved places.
      </>
    ),
  },
  { title: 'Tap “Deselect all”', body: 'It’s near the top, so you only export your places and not everything else.' },
  {
    title: 'Tick Saved and Maps (your places)',
    body: 'Scroll down the list. Saved has your lists, starred and want-to-go places. Maps (your places) has your reviews.',
  },
  { title: 'Create the export', body: 'Tap Next step at the bottom, keep “Export once” and .zip, then tap Create export.' },
  { title: 'Download it', body: 'Google emails you when it’s ready, usually within a few minutes. Tap Download in that email.' },
  {
    title: 'Choose the .zip here',
    body: 'Tap Choose a file and pick it. On an iPhone it’s in Files › Downloads. You pick which places to add before anything is saved.',
  },
]

export function MapsImportGuide() {
  return (
    <section className="maps-guide">
      <h3 className="font-serif text-xl font-bold">From Google Maps</h3>
      <ol className="maps-guide-steps">
        {STEPS.map((step, i) => (
          <li key={step.title}>
            <span className="maps-guide-n" aria-hidden="true">
              {i + 1}
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">{step.title}</span>
              <span className="block text-sm text-muted-foreground">{step.body}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted-foreground">
        A list someone shared with you isn&apos;t in the export. Open it in Google Maps, copy the names and paste them
        under Or paste a list.
      </p>
    </section>
  )
}
