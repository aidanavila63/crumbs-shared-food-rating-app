'use client'
// U19 (Round 87): What's new. Round 152: it lives in Profile now (a button with a dot while there's
// something you haven't read) and keeps every update, newest first. Add an entry at the top each update.
import { useEffect, useState, useSyncExternalStore } from 'react'

export type WhatsNewEntry = { id: string; date: string; lines: string[] }

export const WHATS_NEW: WhatsNewEntry[] = [
  {
    id: '2026-12-r167',
    date: 'December 25, 2026',
    lines: [
      'If your phone restarts Crumbs, it opens on the screen you were on, with the recipe you were typing',
      'Recipes keep a draft as you type, for 7 days or until you save or cancel. The recipe says “Draft not saved” in Home',
      'Adding a photo uses far less memory',
      'Settings lists recent restarts and what ended them',
      'Pull a sheet down by its handle to close it',
      'Rows glide when a list changes, and photos fade in',
    ],
  },
  {
    id: '2026-12-r165',
    date: 'December 25, 2026',
    lines: [
      'Crumbs stays put while you use it: new data arrives in the background, and the app only reloads as it opens or when you tap “Update ready”',
      'Tapping a notification while Crumbs is open goes straight to that place, in whichever of your groups it’s in',
      'Crumbs opens faster, and opens with no signal',
      'Crumbs’ own lettering on every screen, clearer buttons and tidier Places, Lists and Home pages',
    ],
  },
  {
    id: '2026-11-r159',
    date: 'November 29, 2026',
    lines: [
      'Host something (Home): a potluck, dinner party or BBQ with who’s in, who brings what, and a list you can copy',
      'Find a date (Decide › Plan): tick the nights you could do, everyone ticks theirs, the best night wins',
      'Trips day by day: give each place on a trip list its day',
      'My order on table menus: tap + Add on dishes, show your server, then log the visit with those dishes',
    ],
  },
  {
    id: '2026-11-r158',
    date: 'November 29, 2026',
    lines: [
      'A restaurant’s bill-folder card: scan it to log your visit, or tell them privately how it went (they never see your name)',
      'Owners: pick what each person on your team can do (Menu, Specials & news, Hours, Live wait, Questions & tips, Numbers, Team, Page details), and take anyone off',
      'Owners: see how many groups plan to go to your events',
    ],
  },
  {
    id: '2026-11-r157',
    date: 'November 29, 2026',
    lines: [
      'Set menus: one price per person, pick one from each course',
      'Owners: schedule a new price, a dish leaving or a dish going on for a day ahead (on the dish, or all prices from Prices & menu PDF)',
      'Owners: TV menus. Copy a menu, set its format to TV wide, preview it and open its link on the TV',
    ],
  },
  {
    id: '2026-11-r156',
    date: 'November 29, 2026',
    lines: [
      'Allergens on menus: turn it on in Settings and pick what you avoid. Only what the restaurant checked is shown',
      'Coming soon dishes: tap Tell me when it’s on to get a notification when it launches',
      'A restaurant can ask to use your photo of a dish on its menu. You say yes or no',
      'Owners: “Of the day” categories, an allergen chart you can print, a New label and coming soon dishes (Menu options)',
    ],
  },
  {
    id: '2026-11-r155',
    date: 'November 29, 2026',
    lines: [
      'Places can show Order online and Join the waitlist buttons that open the systems they already use',
      'Patio open today shows on a place’s page',
      'Owners: copy a menu or a category, Patio open and Closed today switches, and a holiday check on the overview',
      'Owners: add your own photos (the first is your cover) and pin answered questions as an FAQ',
    ],
  },
  {
    id: '2026-11-r153',
    date: 'November 28, 2026',
    lines: [
      'Owners: build each menu (brunch, a summer menu…) with its own categories and dishes',
      'Owner tools open as pages with Back at the top',
      'Live wait and Specials & news are simple lists to pick from',
      'The status bar matches the app in dark mode',
      'Birthday and location settings are easier to read',
    ],
  },
  {
    id: '2026-11-r152',
    date: 'November 28, 2026 (earlier)',
    lines: [
      'Back buttons take you to the screen you came from',
      'Owners: the printable menu and table tents download as PDFs',
      'Group activity shows your own photo or initial',
      'What’s new is here in Profile',
    ],
  },
  {
    id: '2026-11-r151',
    date: 'November 27, 2026',
    lines: [
      'Wrapped is redesigned: your top cuisines, dishes and places on a podium, and it plays like a story',
      'Group › Rankings: your group’s top places and dishes',
      'Decide’s top card changes through the day: tonight’s pick, group polls, challenges, birthdays and a night out',
      'Trending near you, within the distance you pick',
      'New near you: places that just opened around you',
      'Ask a place a question, ask for a dish you want on the menu, and see how a place is doing on Crumbs',
      'Taste twins, a calendar feed of your plans and an outing collage to share',
      'Winterlicious places are marked',
      'Import your saved places from Google Maps',
      'Photos you add offline upload once you’re back online',
      'Add your birthday in Settings, and get a heads up before a place you saved closes',
      'Restaurant events you can plan with your group, and Log visit from a table’s menu',
      'Bring another group to Crumbs',
      'Owners: a setup checklist, a year in review, rating over time and your top dish',
    ],
  },
  {
    id: '2026-11-r120',
    date: 'November 2026',
    lines: [
    'A fresh look: a warm off-white page, big titles, and a tab bar that floats',
    'Want to try is a row of photo cards; places you’ve been show “4.5 /5” with a round photo',
    'A place opens on a big photo with its name over it, round buttons (Menu where Share was; Share is under More) and your group’s scores as tiles',
    'Lists show a few photos from the places in them',
    'Tonight? is a big photo card; Decide together, the group feed, Memories, Log a visit, the map and recipes all show photos too',
    'Home cooking: search with a + to add a meal, Surprise me and Shopping list, Want to cook as photo cards',
    'Your profile pages (Achievements, Passport, Stats, Settings) open with a back button, and badges are a tidy list now',
    'One + button to log a visit, add a place or a home meal; Decide’s tools open as their own pages',
    'Toronto places show their latest health inspection from Toronto Public Health (under Hours & info)',
    'Places without a photo show a food emoji, and a place with no photo has an Add a photo button',
    'Dark mode looks right in the new design',
    'New welcome, sign-in and first-run screens, and a Getting started card on Places for new groups',
    'Shared restaurant pages and public profiles match the rest of the app',
    'Wrapped has a new look for this year',
    'Settings › Accessibility: text size, bold text, higher contrast, solid backgrounds and underlined links',
    ],
  },
]

const KEY = 'crumbs-whats-new'
const LATEST = WHATS_NEW[0].id
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
function readSeen() {
  try {
    return localStorage.getItem(KEY) === LATEST
  } catch {
    return true
  }
}

/** true once you've opened the latest What's new on this phone */
export function useWhatsNewSeen() {
  // The server can't see this phone's storage, so it says seen; the phone then checks.
  return useSyncExternalStore(subscribe, readSeen, () => true)
}

export function markWhatsNewSeen() {
  try {
    localStorage.setItem(KEY, LATEST)
  } catch {}
  listeners.forEach((fn) => fn())
}

/** The page in Profile: every update, newest first. Opening it marks the latest as read. */
export function WhatsNewPage() {
  const [seenBefore] = useState(readSeen)
  useEffect(markWhatsNewSeen, [])
  return (
    <div className="stagger flex flex-col gap-4">
      {WHATS_NEW.map((entry, index) => (
        <section key={entry.id} className="surface flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="card-heading">{entry.date}</h2>
            {index === 0 && !seenBefore && <span className="whats-new-badge">New</span>}
          </div>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
            {entry.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
