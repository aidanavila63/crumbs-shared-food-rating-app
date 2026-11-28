// #237 (Round 134): the fixed "Tell the owner" message. Numbers only once 3+ groups have rated.
type R = { name: string; city: string | null; slug: string | null; rating: { avg: number; groups: number } | null }

export function ownerMessage(r: R, origin: string) {
  const numbers =
    r.rating && r.rating.groups >= 3
      ? ` ${r.rating.groups} groups have rated it, ${r.rating.avg.toFixed(1)} out of 5 on average.`
      : ''
  const link = r.city && r.slug ? `${origin}/r/${r.city}/${r.slug}` : origin
  return `Hi! ${r.name} is on Crumbs, the app my friends and I use to plan where to eat.${numbers} You can claim its free page here to add your menu, hours and specials: ${link}`
}
