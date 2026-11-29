// Demo-mode stand-ins for the public pages (no database): /r/etobicoke/lantern-pho and /u/mayaeats.
import type { PublicProfile, PublicRestaurant } from './public-page'

export const DEMO_RESTAURANT: PublicRestaurant = {
  id: '00000000-0000-0000-0000-00000000d001',
  name: 'Lantern Pho',
  city: 'etobicoke',
  slug: 'lantern-pho',
  claimed: false,
  google_place_id: null,
  cuisine: 'Vietnamese',
  price_level: 2,
  address: '1234 Sample Rd, Etobicoke, ON',
  phone: '(416) 555-0199',
  website: 'https://example.com',
  source_urls: { hours: 'https://example.com/contact', phone: 'https://example.com/contact' },
  source_at: { hours: '2026-11-03T15:00:00Z', phone: '2026-11-03T15:00:00Z' },
  hours: {
    utc: -300,
    periods: [1, 2, 3, 4, 5, 6, 0].map((d) => ({ o: [d, 11, 0], c: [d, 22, 0] })) as never,
  },
  business_status: 'OPERATIONAL',
  lat: 43.65,
  lng: -79.52,
  saved_by_groups: 12,
  rating: { avg: 4.4, groups: 12, ratings: 19, hist: { '5': 10, '4': 6, '3': 2, '2': 1, '1': 0 }, would_return: 92 },
  visits: 31,
  known_for: [
    { reason: 'Great broth', n: 9 },
    { reason: 'Good value', n: 7 },
    { reason: 'Fast', n: 5 },
  ],
  top_dishes: [
    { name: 'Beef pho', points: 94, groups: 11 },
    { name: 'Spring rolls', points: 86, groups: 6 },
    { name: 'Iced coffee', points: 82, groups: 4 },
  ],
  menu: [
    { name: 'Spring rolls', price: 7, course: 'starter', dietary: null, description: 'Shrimp, herbs, peanut sauce', claimed: false },
    { name: 'Beef pho', price: 15.5, course: 'main', dietary: null, description: 'Slow-simmered broth, rare beef', claimed: false },
    { name: 'Vermicelli bowl', price: 16, course: 'main', dietary: null, description: null, claimed: false },
    { name: 'Iced coffee', price: 5, course: 'drink', dietary: null, description: null, claimed: false },
    { name: 'Lemongrass chicken soup', price: 9, course: 'starter', dietary: null, description: null, claimed: false },
    { name: 'Hot and sour soup', price: 9, course: 'starter', dietary: null, description: null, claimed: false },
    { name: 'Pandan waffle', price: 8, course: 'dessert', dietary: null, description: 'Coconut cream', claimed: false },
  ],
  spend: { per_head: 22, lunch: 17, dinner: 27 },
  wait: 10,
  busy: [
    { dow: 5, meal: 'dinner', n: 9 },
    { dow: 6, meal: 'dinner', n: 8 },
  ],
  good_to_know: {
    cards: { verdict: true, owner: null },
    tap: { verdict: true, owner: null },
    walk_ins: { verdict: true, owner: null },
    step_free: { verdict: true, owner: null },
  },
  tips: [{ kind: 'entrance', body: 'Door is on the side street, past the bakery.', photo_path: null }],
  posts: [],
  // Round 99: a table-menu look and categories, so /r/etobicoke/lantern-pho/menu shows them in the demo
  menu_design: { v: 2, mode: 'style', style: 'lotus', way: 0, seasonal: true, specials: true, loved: true, allergens: true, coming: true },
  menu_sections: [
    // Round 156: an "of the day" category (kept on, so the demo always shows it)
    { id: 'demo-sec-soup', name: 'Soup of the day', name_local: null, menu_name: null, display: { effect: 'daily', keep: true } },
    { id: 'demo-sec-pho', name: 'Phở', name_local: null, menu_name: null, display: { effect: 'sizes', sizes: ['Small', 'Large'] } },
    { id: 'demo-sec-start', name: 'To start', name_local: 'Khai vị', menu_name: null, display: { effect: 'list' } },
    { id: 'demo-sec-drinks', name: 'Drinks', name_local: null, menu_name: null, display: { effect: 'chips' } },
  ],
  menu_items: [
    { id: 'demo-d1', name: 'Beef pho', section: 'demo-sec-pho', position: 0, prices: [13.5, 15.5], sold_out_on: null, badges: ['House favourite'], swatch: null, name_local: 'Phở bò', spice: 0, pairs_with: 'Iced coffee', photo_path: null, allergens: ['Soy', 'Wheat'] },
    { id: 'demo-d2', name: 'Vermicelli bowl', section: 'demo-sec-pho', position: 1, prices: null, sold_out_on: null, badges: null, swatch: null, name_local: 'Bún', spice: 1, pairs_with: null, photo_path: null, dietary: ['Dairy-free'] },
    { id: 'demo-d3', name: 'Spring rolls', section: 'demo-sec-start', position: 0, prices: null, sold_out_on: null, badges: ['Popular'], swatch: null, name_local: 'Gỏi cuốn', spice: 0, pairs_with: null, photo_path: null, dietary: ['Gluten-free'], allergens: ['Peanuts', 'Shellfish'] },
    { id: 'demo-d4', name: 'Iced coffee', section: 'demo-sec-drinks', position: 0, prices: null, sold_out_on: null, badges: null, swatch: '#7A4B2A', name_local: 'Cà phê sữa đá', spice: 0, pairs_with: null, photo_path: null, allergens: ['Milk'] },
    { id: 'demo-d5', name: 'Lemongrass chicken soup', section: 'demo-sec-soup', position: 0, prices: null, sold_out_on: null, badges: null, swatch: null, name_local: null, spice: 1, pairs_with: null, photo_path: null, daily_on: '2026-11-29', allergens: ['Fish'] },
    { id: 'demo-d6', name: 'Hot and sour soup', section: 'demo-sec-soup', position: 1, prices: null, sold_out_on: null, badges: null, swatch: null, name_local: null, spice: 2, pairs_with: null, photo_path: null, daily_on: null },
    { id: 'demo-d7', name: 'Pandan waffle', section: 'demo-sec-start', position: 1, prices: null, sold_out_on: null, badges: null, swatch: null, name_local: null, spice: 0, pairs_with: null, photo_path: null, coming_soon: true, allergens: ['Eggs', 'Milk', 'Wheat'] },
  ],
}

export const DEMO_PROFILE: PublicProfile = {
  handle: 'mayaeats',
  name: 'Maya',
  avatar_url: null,
  bio: 'Soup first, everything else second.',
  show: { favourites: true, dishes: true, badges: true, map: false, passport: true },
  stats: { places: 87, cuisines: 19, cities: 6, visits: 412 },
  badges: [
    { key: 'soup', label: 'Soup scholar', emoji: '🍜' },
    { key: 'early', label: 'Early bird', emoji: '🌅' },
  ],
  passport: [
    { city: 'Toronto', count: 41 },
    { city: 'Etobicoke', count: 12 },
  ],
  places: [
    { name: 'Lantern Pho', city: 'etobicoke', slug: 'lantern-pho', cuisine: 'Vietnamese', score: 4.7, lat: null, lng: null },
  ],
  dishes: [{ dish: 'Beef pho', restaurant: 'Lantern Pho', city: 'etobicoke', slug: 'lantern-pho' }],
}

/**
 * D8 (Round 83): demo mode shows the sample restaurant's shared page for every place; it used to
 * show the sample's cuisine, price, area, dishes and menu on places that aren't pho shops. Now the
 * place's own cuisine, price and address are used, and the sample's dishes, menu and "known for"
 * only appear on a place of the same cuisine.
 */
export function demoRestaurantFor(own: {
  name: string
  cuisine?: string | null
  price_level?: number | null
  address?: string | null
}): PublicRestaurant {
  const same = (own.cuisine ?? '').toLowerCase() === (DEMO_RESTAURANT.cuisine ?? '').toLowerCase()
  return {
    ...DEMO_RESTAURANT,
    name: own.name,
    cuisine: own.cuisine ?? null,
    price_level: own.price_level ?? null,
    address: own.address ?? null,
    city: null,
    slug: null,
    ...(same ? {} : { top_dishes: [], menu: [], known_for: [], dish_of_week: null }),
  }
}
