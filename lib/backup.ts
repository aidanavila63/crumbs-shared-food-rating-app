// #89 Automatic backups: once a week every Crumbs table is saved as one compressed JSON file in
// a private storage bucket, newest 8 kept (~2 months). Runs from a scheduled job; needs the
// server key. Photos stay where they are (they're files already); sign-in accounts are kept by
// the database host.
export const BACKUP_BUCKET = 'crumbs-backups'
export const KEEP_BACKUPS = 8

/** Tables worth restoring. EVERY table must be named here or in NOT_BACKED_UP below — a test
 * (tests/backup.test.ts) reads the SQL files and fails when a new table is in neither list.
 * (Found Nov 15: 13 tables holding real data were in neither list and were silently skipped.) */
export const BACKUP_TABLES = [
  'profiles',
  'private_places',
  'private_spends',
  'profile_picks',
  'handle_reservations',
  'blocked_handle_words',
  'access_requests',
  'groups',
  'group_members',
  'group_join_requests',
  'group_locations',
  'places',
  'place_ratings',
  'place_private_notes',
  'place_visits',
  'place_facts',
  'dishes',
  'dish_ratings',
  'lists',
  'list_places',
  'list_shares',
  'home_meals',
  'home_meal_shares',
  'shopping_items',
  'restaurant_taps', // Round 89: owners' tap counts per day
  'plan_options', // Round 93: pick-a-day poll
  'plan_votes',
  'plan_items', // #416 (Round 159): who brings what to a gathering
  'restaurant_manager_invites', // Round 95
  'plan_headsups', // Round 95
  'place_changes', // Round 96: change history (last 30 per place)
  'restaurant_menu_sections', // Round 99: owners' menu categories
  'restaurant_menus', // Round 103: owners' menus with their own times
  'restaurant_changes', // #390 (Round 157): owners' changes set for a day ahead
  'restaurant_notes', // #399 (Round 158): private notes from diners to a restaurant
  'home_meal_ratings',
  'home_meal_cooks',
  'home_week', // #327 (Round 128)
  'blocks', // #349 (Round 132)
  'owner_nudges', // #237 (Round 134)
  'restaurant_questions', // #280 (Round 136)
  'menu_photo_asks', // #395 (Round 156)
  'menu_photo_answers', // #395 (Round 156): a no isn't asked again
  'restaurant_answers',
  'restaurant_wishes', // #284 (Round 136)
  'licious_events', // #360 (Round 137)
  'licious_restaurants',
  'group_polls', // #365 (Round 140)
  'group_poll_votes',
  'closure_alerts', // #379 (Round 144)
  'group_referrals', // #386 (Round 147)
  'recipe_saves',
  'activity',
  'reactions',
  'comments',
  'plans',
  'plan_rsvps',
  'swipe_sessions',
  'swipe_votes',
  'restaurants',
  'restaurant_slugs',
  'restaurant_reservations',
  'restaurant_question_skips',
  'dish_of_week',
  'restaurant_dishes',
  'restaurant_dish_votes',
  'restaurant_dish_prices',
  'restaurant_facts',
  'restaurant_claims',
  'restaurant_managers',
  'contribution_points',
  'menu_contributions',
  'menu_counts',
  'point_rules',
  'usage_budgets',
  'feature_flags',
  'feedback',
  'admin_alerts',
  'recipe_reviews',
  'table_orders',
  'swipe_limits',
  'group_goals',
  'restaurant_posts',
  'restaurant_menu_files',
  'restaurant_attr_votes',
  'restaurant_tips',
  'restaurant_tip_votes',
  'waitlist',
  'crumbs_migrations',
  'deleted_items', // Recently deleted places and lists (30 days)
  'site_settings', // Admin notice banner and pause switch
  'detail_reports', // Round 78: reported restaurant details (Admin → Reports)
  'preapproved_emails', // Round 78: waitlist emails invited (let in on arrival)
] as const

/** Left out on purpose: they rebuild themselves, or (push keys) are no use once restored. */
export const NOT_BACKED_UP = [
  'dish_watches', // #393 (Round 156): "tell me when it's on", emptied once people are told
  'site_read_cache', // what a restaurant's website said last time: read again when needed
  'menu_read_cache', // same, for menus
  'usage_counts', // today's allowance counters
  'push_subscriptions', // phones' notification keys: each phone signs up again by itself
  'client_errors', // the last 500 app errors
  'rate_counters', // this hour's write counts per person (rate limits)
  'job_runs', // when the scheduled jobs last ran (kept 60 days)
  'restaurant_tap_seen', // Round 89: who already tapped today (hashed, kept two days)
  'overture_places', // Round 79: the Overture import's holding table (load it again from Overture)
] as const

/** crumbs-2026-10-26.json.gz */
export const backupName = (when: Date) => `crumbs-${when.toISOString().slice(0, 10)}.json.gz`

/** Which old backups to delete so only the newest `keep` remain. */
export function oldBackups(names: string[], keep = KEEP_BACKUPS) {
  return names
    .filter((n) => /^crumbs-\d{4}-\d{2}-\d{2}\.json\.gz$/.test(n))
    .sort()
    .reverse()
    .slice(keep)
}
