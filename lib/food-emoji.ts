// Round 111: an emoji for a place, dish or meal that has no photo yet, shown on its colour
// block (Aidan: "Places without photos"). Worked out from the cuisine and the name; 🍽️ when
// nothing matches. Kinds of dish come first (a "Ramen" place is 🍜 even if its cuisine is
// "Japanese"), then cuisines.
import { DISH_KINDS } from './dish-kinds.ts'

const CUISINES: [RegExp, string][] = [
  [/\b(japanese|izakaya)\b/i, '🍱'],
  [/\b(korean|kbbq)\b/i, '🍲'],
  [/\b(thai|vietnamese|malaysian|laotian|filipino)\b/i, '🍜'],
  [/\b(chinese|cantonese|sichuan|szechuan|dim sum|taiwanese|hong kong)\b/i, '🥟'],
  [/\b(indian|pakistani|sri lankan|bangladeshi|nepalese|nepali)\b/i, '🍛'],
  [/\b(mexican|tex-mex|latin|salvadoran|peruvian|colombian)\b/i, '🌮'],
  [/\b(italian|trattoria|osteria)\b/i, '🍝'],
  [/\b(greek|middle eastern|lebanese|turkish|persian|afghan|mediterranean|falafel)\b/i, '🥙'],
  [/\b(ethiopian|eritrean|african|nigerian|jamaican|caribbean|trinidadian)\b/i, '🍲'],
  [/\b(portuguese|spanish|tapas)\b/i, '🥘'],
  [/\b(french|bistro|brasserie)\b/i, '🥐'],
  [/\b(seafood|fish|oyster|lobster)\b/i, '🦞'],
  [/\b(bbq|barbecue|smokehouse|grill)\b/i, '🍖'],
  [/\b(steakhouse)\b/i, '🥩'],
  [/\b(vegan|vegetarian|plant)\b/i, '🥗'],
  [/\b(bakery|patisserie|pastry|bread)\b/i, '🥐'],
  [/\b(ice cream|gelato|dessert|sweets|donut|doughnut|cake)\b/i, '🍨'],
  [/\b(cafe|café|coffee|espresso|tea house)\b/i, '☕'],
  [/\b(pub|brewery|bar|tavern|wine|beer)\b/i, '🍺'],
  [/\b(diner|brunch|breakfast)\b/i, '🍳'],
  [/\b(fast food|chicken|wings)\b/i, '🍗'],
  [/\b(canadian|american)\b/i, '🍔'],
]

/** The emoji for any text: a dish, a recipe, a place's name or cuisine. */
export function foodEmoji(...texts: (string | null | undefined)[]) {
  const all = texts.filter(Boolean).join(' ')
  if (!all) return '🍽️'
  for (const kind of DISH_KINDS) if (kind.words.test(all)) return kind.emoji
  for (const [words, emoji] of CUISINES) if (words.test(all)) return emoji
  return '🍽️'
}
