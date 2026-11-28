// Round 152: Back goes to the screen you came from. If this page was opened on its own (a new tab,
// a QR scan, a shared link), there's nothing in Crumbs to go back to, so it goes to `fallback`.

/** true when the page before this one is a Crumbs page in this same tab */
export function cameFromCrumbs(): boolean {
  try {
    return (
      window.history.length > 1 &&
      !!document.referrer &&
      new URL(document.referrer).origin === window.location.origin
    )
  } catch {
    return false
  }
}

export function goBack(fallback: string) {
  if (cameFromCrumbs()) window.history.back()
  else window.location.href = fallback
}

/** `?embed=1`: shown inside Crumbs (owner tools), which has its own Back */
export function isEmbedded(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('embed') === '1'
  } catch {
    return false
  }
}
