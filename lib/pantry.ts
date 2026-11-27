// #328 (Round 128): pantry staples. "olive oil" in your pantry skips "2 tbsp extra virgin olive
// oil"; "salt" skips "salt" but not "salted butter".
const clean = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** One word's singular, roughly (tomatoes → tomato, limes → lime). */
const one = (word: string) => word.replace(/(oes|ies|es|s)$/, (end) => (end === 'ies' ? 'y' : end === 'oes' ? 'o' : end === 'es' ? 'e' : ''))

const words = (text: string) => clean(text).split(' ').filter(Boolean).map(one)

/** The staple this ingredient matches, or null. */
export function inPantry(item: string, pantry: string[]): string | null {
  const have = words(item)
  for (const staple of pantry) {
    const want = words(staple)
    if (!want.length) continue
    for (let i = 0; i + want.length <= have.length; i++)
      if (want.every((word, j) => have[i + j] === word)) return staple
  }
  return null
}

/** A staple as it's kept: trimmed, lower case, up to 40 characters. */
export const tidyStaple = (text: string) => clean(text).slice(0, 40)
