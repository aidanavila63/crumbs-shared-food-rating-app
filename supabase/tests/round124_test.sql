-- Rounds 124+ (the "all of #310–#347" rounds).
-- Expected refusals: 51
--   1 a signed-in person asks for the visits to nudge (the daily job's list)
--   2 someone outside the group puts a meal on its week
--   3 a member puts another group's meal on their week
--   4 a pantry of 101 staples
--   5 a pantry staple over 4000 characters altogether
--   6 someone signed out asks for a place's page
--   7 someone who isn't an admin asks for the week's numbers
--   8 a signed-in person runs the daily job's log clean-up
--   9 someone writes a block for another person
--  10 someone who isn't an admin sets a suggestion's status
--  11 someone not on a restaurant's team sets its wait
--  12 someone not on a restaurant's team replies to a tip on it
--  13 Tell the owner from someone who hasn't been there
--  14 a question posted as someone else
--  15 a menu wish made for someone else
--  16 a signed-in person asks who visited a place lately
--  17 a signed-in person asks who saved a place
--  18 a Winterlicious tag from someone not on the restaurant's team
--  19 someone who isn't an admin tags from the City's list
--  20 a poll in a group you're not in
--  21 a vote for an answer the poll doesn't have
--  22 a vote in someone else's group
--  23 someone off the restaurant's team opens its year in review
--  24 a birthday with a year in it
--  25 a signed-in person asks for the day's birthdays
--  26 a signed-in person asks for the closure list
--  27 someone off the team opens a restaurant's trend
--  28 someone who isn't an admin opens the unclaimed trending list
--  29 someone off the team opens the rating over time
--  30 an event without a date
--  31 a group link written straight into the table
--  32 someone off the team copies a restaurant's menu (Round 155)
--  33 someone off the team switches the patio on
--  34 someone off the team sets the ordering and waitlist links
--  35 someone off the team sets the restaurant's photos
--  36 someone off the team pins a question
--  37–41 Round 156 (today's picks, allergens, watching dishes, photo asks)
--  42–44 Round 157 (scheduled changes, menu format, the daily run)
--  45 someone off the team changes a person's permissions (Round 158)
--  46 a private note to a restaurant that isn't on Crumbs
--  47 someone off the team reads its private notes
--  48 someone off the team asks how many groups plan to go to its event
--  49 a bring-list item on another group's gathering (Round 159)
--  50 claiming an item on another group's gathering
--  51 a 15th night on a Find a date poll
\set u '99999999-0000-0000-0000-000000000124'
insert into auth.users (id, email) values (:'u', 'u124@example.com') on conflict do nothing;

begin; set local role authenticated; set local request.jwt.claim.sub = :'u';
select public.visits_to_rate(current_date - 1);  -- [refusal 1]
rollback;
-- the job's list: a visit yesterday with no score shows; one with a score doesn't
do $$
declare g uuid := gen_random_uuid(); p uuid := gen_random_uuid(); q uuid := gen_random_uuid(); got jsonb;
begin
  insert into public.groups (id, name, created_by, join_code) values (g, 'r124', '99999999-0000-0000-0000-000000000124', 'RTFWAB');
  insert into public.places (id, group_id, name, google_place_id, created_by) values (p, g, 'Hana 124', 'r124-a', '99999999-0000-0000-0000-000000000124'), (q, g, 'Sol 124', 'r124-b', '99999999-0000-0000-0000-000000000124');
  insert into public.place_visits (place_id, visited_on, created_by) values (p, date '2031-03-03', '99999999-0000-0000-0000-000000000124');
  insert into public.place_visits (place_id, visited_on, created_by, score) values (q, date '2031-03-03', '99999999-0000-0000-0000-000000000124', 4);
  update public.profiles set notify = '{}' where id = '99999999-0000-0000-0000-000000000124';
  got := public.visits_to_rate(date '2031-03-03');
  if jsonb_array_length(got) <> 1 or got->0->>'place' <> 'Hana 124' then raise exception 'visits_to_rate: %', got; end if;
  insert into public.profiles (id, display_name) values ('99999999-0000-0000-0000-000000000124', 'R124') on conflict (id) do nothing;
  update public.profiles set notify = '{"rate": false}' where id = '99999999-0000-0000-0000-000000000124';
  if jsonb_array_length(public.visits_to_rate(date '2031-03-03')) <> 0 then raise exception 'rate switched off still nudged'; end if;
  delete from public.groups where id = g;
end $$;

-- #327 / #328 (Round 128): the week's meals and the pantry
\set wa '99999999-0000-0000-0000-0000000001a1'
\set wb '99999999-0000-0000-0000-0000000001a2'
\set wg '99999999-0000-0000-0000-0000000001b1'
\set wh '99999999-0000-0000-0000-0000000001b2'
\set m1 '99999999-0000-0000-0000-0000000001c1'
\set m2 '99999999-0000-0000-0000-0000000001c2'
insert into auth.users (id, email) values (:'wa', 'wa124@example.com'), (:'wb', 'wb124@example.com') on conflict do nothing;
insert into profiles (id, display_name) values (:'wa', 'Wa'), (:'wb', 'Wb') on conflict do nothing;
update profiles set access = 'approved' where id in (:'wa', :'wb');
delete from home_meals where id in (:'m1', :'m2');
delete from groups where id in (:'wg', :'wh');
insert into groups (id, name, created_by, join_code) values (:'wg', 'r124 kitchen', :'wa', 'WKPLAN'), (:'wh', 'r124 other', :'wb', 'WKPLAM');
insert into group_members (group_id, user_id, role) values (:'wg', :'wa', 'owner'), (:'wh', :'wb', 'owner') on conflict do nothing;
insert into home_meals (id, group_id, name, status, created_by) values (:'m1', :'wg', 'r124 stew', 'Want to cook', :'wa'), (:'m2', :'wh', 'r124 pie', 'Cooked', :'wb');
begin; set local role authenticated; set local request.jwt.claim.sub = :'wa';
insert into home_week (group_id, day, meal_id) values (:'wg', current_date, :'m1');
select 1 / (case when (select count(*) from home_week where group_id = :'wg') = 1 then 1 else 0 end);
commit;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
insert into home_week (group_id, day, meal_id) values (:'wg', current_date + 1, :'m1');  -- [refusal 2]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wa';
insert into home_week (group_id, day, meal_id) values (:'wg', current_date + 1, :'m2');  -- [refusal 3]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select 1 / (case when (select count(*) from home_week where group_id = :'wg') = 0 then 1 else 0 end);  -- outsiders see nothing
update profiles set pantry = array['salt', 'olive oil'] where id = :'wb';
select 1 / (case when (select pantry from profiles where id = :'wb') = array['salt', 'olive oil'] then 1 else 0 end);
update profiles set pantry = (select array_agg('s' || i) from generate_series(1, 101) i) where id = :'wb';  -- [refusal 4]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
update profiles set pantry = array[repeat('x', 4001)] where id = :'wb';  -- [refusal 5]
rollback;
delete from groups where id in (:'wg', :'wh');

-- #342 (Round 130): a place's page in one call
begin; set local role anon;
select public.place_page(gen_random_uuid());  -- [refusal 6]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select 1 / (case when public.place_page(gen_random_uuid()) ->> 'restaurant' is null then 1 else 0 end);
rollback;

-- #345 (Round 131): the week in Admin
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.admin_week();  -- [refusal 7]
rollback;

-- #314 (Round 131): the log clean-up is the daily job's alone
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.trim_old_logs();  -- [refusal 8]
rollback;

-- #349 / #351 (Round 132): blocks are your own; only the admin sets a suggestion's status
insert into auth.users (id, email) values (:'wa', 'wa124@example.com'), (:'wb', 'wb124@example.com') on conflict do nothing;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wa';
insert into blocks (blocked) values (:'wb');
select 1 / (case when (select count(*) from blocks) = 1 then 1 else 0 end);
commit;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select 1 / (case when (select count(*) from blocks) = 0 then 1 else 0 end);  -- wb can't see wa's list
insert into blocks (blocker, blocked) values (:'wa', :'wb');  -- [refusal 9]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.set_feedback_status(gen_random_uuid(), 'shipped');  -- [refusal 10]
rollback;
-- a block stops the sender's notifications reaching the blocker
insert into push_subscriptions (user_id, endpoint, p256dh, auth) values (:'wa', 'https://push.example/r124', 'k', 'a') on conflict do nothing;
select 1 / (case when (select count(*) from public.push_targets('mention', null, array[:'wa'::uuid], :'wb'::uuid)) = 0 then 1 else 0 end);
select 1 / (case when (select count(*) from public.push_targets('mention', null, array[:'wa'::uuid], null)) = 1 then 1 else 0 end);
delete from push_subscriptions where endpoint = 'https://push.example/r124';
delete from blocks where blocker = :'wa';

-- #248 / #278 (Round 133): live wait and tip replies are the restaurant team's alone
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.set_wait((select id from restaurants limit 1), '15');  -- [refusal 11]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_answer_tip(gen_random_uuid(), 'thanks');  -- [refusal 12]
rollback;
begin; set local role anon;
select 1 / (case when public.restaurant_wait(gen_random_uuid()) is null then 1 else 0 end);
rollback;

-- #237 (Round 134): Tell the owner needs a logged visit
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select 1 / (case when public.tell_owner_check((select id from restaurants r where not exists (select 1 from restaurant_managers m where m.restaurant_id = r.id) limit 1)) = 'no_visit' then 1 else 0 end);
select public.record_owner_nudge((select id from restaurants r where not exists (select 1 from restaurant_managers m where m.restaurant_id = r.id) limit 1));  -- [refusal 13]
rollback;

-- #286 (Round 135): anyone can read a restaurant's standing
begin; set local role anon;
select 1 / (case when coalesce((public.restaurant_standing(gen_random_uuid()) ->> 'claimed')::boolean, false) = false then 1 else 0 end);
rollback;

-- #280 (Round 136): questions; "The restaurant" can't be claimed by a member
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
insert into restaurant_questions (restaurant_id, body) values ((select id from restaurants limit 1), 'Dog-friendly patio?');
insert into restaurant_answers (question_id, body, by_owner) values ((select id from restaurant_questions limit 1), 'Yes', true);
select 1 / (case when (select bool_or(by_owner) from restaurant_answers) = false then 1 else 0 end);
insert into restaurant_questions (restaurant_id, body, user_id) values ((select id from restaurants limit 1), 'Someone else asking?', :'wa');  -- [refusal 14]
rollback;
-- #284: wishes are your own; totals hide under 3
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
insert into restaurant_wishes (restaurant_id, wish) values ((select id from restaurants limit 1), 'vegan');
select 1 / (case when public.restaurant_wish_totals((select id from restaurants limit 1)) = '{}'::jsonb then 1 else 0 end);
insert into restaurant_wishes (restaurant_id, wish, user_id) values ((select id from restaurants limit 1), 'kids', :'wa');  -- [refusal 15]
rollback;
-- #282 / #354: who gets a photo request or a special is the server's to look up
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.recent_visitors((select id from restaurants limit 1));  -- [refusal 16]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.restaurant_savers((select id from restaurants limit 1));  -- [refusal 17]
rollback;

-- #353 (Round 137): the calendar link is the key; a wrong one gets nothing, a real one gets plans
begin; set local role anon;
select 1 / (case when public.calendar_feed(gen_random_uuid()) = '[]'::jsonb then 1 else 0 end);
select 1 / (case when public.calendar_feed(null) = '[]'::jsonb then 1 else 0 end);
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.my_calendar_token() is not null;
select 1 / (case when public.my_calendar_token() = public.my_calendar_token() then 1 else 0 end);
select 1 / (case when public.my_calendar_token() <> public.my_calendar_token(true) then 1 else 0 end);
rollback;
-- #360: Winterlicious tags are the restaurant team's or an admin's
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
insert into licious_restaurants (event_id, restaurant_id) values ('winterlicious-2027', (select id from restaurants limit 1));  -- [refusal 18]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.admin_tag_licious('winterlicious-2027', array['x']);  -- [refusal 19]
rollback;
begin;
update profiles set is_admin = true where id = :'wb';
set local role authenticated; set local request.jwt.claim.sub = :'wb';
select 1 / (case when (public.admin_tag_licious('winterlicious-2027', array[(select name from restaurants limit 1), 'No Such Place']) ->> 'tagged')::int = 1 then 1 else 0 end);
rollback;
begin; set local role anon;
select count(*) from licious_restaurants;
rollback;

-- #365 (Round 140): quick polls are the group's; one vote each, inside the answers
\set pg '99999999-0000-0000-0000-0000000001e1'
\set pp '99999999-0000-0000-0000-0000000001d1'
delete from groups where id = :'pg';
insert into groups (id, name, created_by, join_code) values (:'pg', 'r140 polls', :'wa', 'WKPXAM');
insert into group_members (group_id, user_id, role) values (:'pg', :'wa', 'owner') on conflict do nothing;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wa';
insert into group_polls (group_id, question, options) values (:'pg', 'Thai or sushi?', array['Thai', 'Sushi']);
insert into group_poll_votes (poll_id, choice) values ((select id from group_polls where group_id = :'pg'), 1);
select 1 / (case when (select count(*) from group_poll_votes) = 1 then 1 else 0 end);
insert into group_poll_votes (poll_id, choice) values ((select id from group_polls where group_id = :'pg'), 0)
  on conflict (poll_id, user_id) do update set choice = excluded.choice;
select 1 / (case when (select choice from group_poll_votes) = 0 then 1 else 0 end);
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
insert into group_polls (group_id, question, options) values (:'pg', 'Not my group?', array['a', 'b']);  -- [refusal 20]
rollback;
insert into group_polls (id, group_id, question, options, created_by) values (:'pp', :'pg', 'Thai or sushi?', array['Thai', 'Sushi'], :'wa');
begin; set local role authenticated; set local request.jwt.claim.sub = :'wa';
insert into group_poll_votes (poll_id, choice) values (:'pp', 3);  -- [refusal 21]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
insert into group_poll_votes (poll_id, choice) values (:'pp', 0);  -- [refusal 22]
rollback;
delete from groups where id = :'pg';

-- #371 / #372 (Round 143): the year in review is the restaurant team's; the top dish is public
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_year((select id from restaurants limit 1), 2026);  -- [refusal 23]
rollback;
begin; set local role anon;
select public.restaurant_top_dish(gen_random_uuid());
rollback;
-- the top dish needs 3 groups and a high score
do $$
declare
  rest uuid := (select id from public.restaurants limit 1);
  u uuid := '99999999-0000-0000-0000-000000000124';
  g uuid; p uuid; d uuid; got jsonb;
begin
  for i in 1..3 loop
    g := gen_random_uuid(); p := gen_random_uuid(); d := gen_random_uuid();
    insert into public.groups (id, name, created_by, join_code) values (g, 'r143 ' || i, u, 'TDSHX' || chr(64 + i));
    insert into public.places (id, group_id, name, google_place_id, created_by, restaurant_id) values (p, g, 'Smoke 143', 'r143-' || i, u, rest);
    insert into public.dishes (id, place_id, name) values (d, p, case when i = 2 then 'brisket ' else 'Brisket' end);
    insert into public.dish_ratings (dish_id, user_id, score, points) values (d, u, 5, 92);
    if i = 2 then
      got := public.restaurant_top_dish(rest);
      if got is not null then raise exception 'top dish with 2 groups: %', got; end if;
    end if;
  end loop;
  got := public.restaurant_top_dish(rest);
  if got->>'groups' <> '3' or (got->>'score')::numeric <> 4.6 then raise exception 'top dish: %', got; end if;
  delete from public.groups where name like 'r143 %';
end $$;

-- #374 / #379 (Round 144): birthdays are month-day only; the daily lists are the server's
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
update profiles set birthday = '11-28' where id = :'wb';
update profiles set birthday = '1990-11-28' where id = :'wb';  -- [refusal 24]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.birthdays_on(current_date);  -- [refusal 25]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.closures_to_alert();  -- [refusal 26]
rollback;
do $$
declare got jsonb; g uuid := gen_random_uuid();
begin
  insert into public.groups (id, name, created_by, join_code) values (g, 'r144 bday', '99999999-0000-0000-0000-0000000001a1', 'BDAYXQ');
  insert into public.group_members (group_id, user_id, role) values (g, '99999999-0000-0000-0000-0000000001a1', 'owner'), (g, '99999999-0000-0000-0000-0000000001a2', 'member');
  update public.profiles set birthday = '02-29' where id = '99999999-0000-0000-0000-0000000001a1';
  got := public.birthdays_on(date '2027-02-28');
  if not exists (select 1 from jsonb_array_elements(got) e where e->>'group_id' = g::text and e->'tell' ? '99999999-0000-0000-0000-0000000001a2') then
    raise exception 'birthdays_on: %', got;
  end if;
  update public.profiles set birthday = null where id = '99999999-0000-0000-0000-0000000001a1';
  delete from public.groups where id = g;
end $$;

-- #378 / #376 (Round 145): trends for owners and admins only
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.restaurant_trend((select id from restaurants limit 1));  -- [refusal 27]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.admin_trending_unclaimed();  -- [refusal 28]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_rating_trend((select id from restaurants limit 1));  -- [refusal 29]
rollback;
-- #383 (Round 146): an event needs its date
begin;
insert into restaurant_posts (restaurant_id, kind, title) values ((select id from restaurants limit 1), 'event', 'Trivia');  -- [refusal 30]
rollback;
-- #386 (Round 147): only the new group's maker links it, only to a group they're not in
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
insert into group_referrals (new_group, from_group) values (gen_random_uuid(), gen_random_uuid());  -- [refusal 31]
rollback;
-- the maker of a new group links it to the group whose link they used; once, and not to their own
begin;
insert into groups (id, name, created_by, join_code) values
  ('99999999-0000-0000-0000-0000000001f1', 'r147 from', :'wa', 'FRMGXA'),
  ('99999999-0000-0000-0000-0000000001f2', 'r147 new', :'wb', 'NEWGXA');
insert into group_members (group_id, user_id, role) values
  ('99999999-0000-0000-0000-0000000001f1', :'wa', 'owner'), ('99999999-0000-0000-0000-0000000001f2', :'wb', 'owner');
set local role authenticated; set local request.jwt.claim.sub = :'wb';
select 1 / (case when public.record_group_referral('99999999-0000-0000-0000-0000000001f1', '99999999-0000-0000-0000-0000000001f2') then 1 else 0 end);
select 1 / (case when (public.group_connections('99999999-0000-0000-0000-0000000001f2') ->> 'from') = 'r147 from' then 1 else 0 end);
select 1 / (case when not public.record_group_referral('99999999-0000-0000-0000-0000000001f2', '99999999-0000-0000-0000-0000000001f2') then 1 else 0 end);
rollback;
-- #374 (Round 150): you can mark your own "about you" screen as shown
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
update profiles set about_asked_at = now(), birthday = '03-14' where id = :'wb';
select 1 / (case when (select about_asked_at is not null from profiles where id = :'wb') then 1 else 0 end);
rollback;

-- #378 (Round 151): trending counts saves, or visits the group rates 4+; 2 per area at most
do $$
declare
  u uuid := '99999999-0000-0000-0000-000000000124';
  r uuid; g uuid; p uuid; got jsonb; names text[];
begin
  for k in 1..4 loop
    r := gen_random_uuid();
    insert into public.restaurants (id, source_key, name, latitude, longitude)
      values (r, 'r151-' || k, 'R151 ' || k, 45.0001 + k * 0.0001, -75.0001);
    for i in 1..3 loop
      g := gen_random_uuid(); p := gen_random_uuid();
      insert into public.groups (id, name, created_by, join_code) values (g, 'r151 ' || k || i, u, 'TRDQ' || chr(64 + k) || chr(64 + i));
      -- restaurant 4: visits only, rated low, so it doesn't count
      insert into public.places (id, group_id, google_place_id, name, created_by, restaurant_id, created_at)
        values (p, g, 'r151-' || k || i, 'R151 ' || k, u, r, case when k = 4 then now() - interval '90 days' else now() - interval '1 hour' end);
      if k = 4 then
        insert into public.place_visits (place_id, visited_on, created_by) values (p, current_date - 2, u);
        insert into public.place_ratings (place_id, user_id, score, points) values (p, u, 2, 40);
      end if;
    end loop;
  end loop;
  got := public.trending_near(45.0003, -75.0001, 2);
  select array_agg(e->>'name') into names from jsonb_array_elements(got) e where e->>'name' like 'R151 %';
  if coalesce(array_length(names, 1), 0) <> 2 or 'R151 4' = any(names) then raise exception 'trending_near: %', got; end if;
  delete from public.groups where name like 'r151 %';
  delete from public.restaurants where source_key like 'r151-%';
end $$;

-- Round 155: menu copies, patio, links, photos and pinned questions are the restaurant team's alone
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_menu_copy((select id from restaurants limit 1), null, 'Copy');  -- [refusal 32]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_set_patio((select id from restaurants limit 1), true);  -- [refusal 33]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_set_links((select id from restaurants limit 1), '[]'::jsonb, null);  -- [refusal 34]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_set_gallery((select id from restaurants limit 1), '{}');  -- [refusal 35]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_pin_question(gen_random_uuid(), true);  -- [refusal 36]
rollback;

-- #387 (Round 155): a copy gets the same dishes as its source; other menus' dishes stay put.
-- #401: links are checked and cleaned. #403: photos must be the restaurant's own.
do $$
declare
  u uuid := '99999999-0000-0000-0000-000000000124';
  r uuid := gen_random_uuid(); brunch uuid; copy1 uuid; copy2 uuid; sec uuid := gen_random_uuid();
  main constant uuid := '00000000-0000-0000-0000-000000000000';
  got jsonb; refused boolean;
begin
  insert into public.restaurants (id, source_key, name, owner_verified) values (r, 'r155-copy', 'R155', true);
  insert into public.restaurant_managers (restaurant_id, user_id) values (r, u);
  perform set_config('request.jwt.claim.sub', u::text, true);
  brunch := public.owner_menu_save(r, null, 'Brunch', array[0, 6]::smallint[], '10:00', '14:00', 'always', null, null);
  insert into public.restaurant_menu_sections (id, restaurant_id, name, menu_id) values (sec, r, 'Eggs', brunch);
  insert into public.restaurant_dishes (restaurant_id, name, name_key, section_id) values (r, 'Benny', 'benny', sec);
  insert into public.restaurant_dishes (restaurant_id, name, name_key) values (r, 'Burger', 'burger');
  copy1 := public.owner_menu_copy(r, brunch, 'TV menu');
  if not exists (select 1 from public.restaurant_dishes where restaurant_id = r and name_key = 'benny' and menu_ids @> array[brunch, copy1]) then
    raise exception 'copy: brunch dish not on the copy';
  end if;
  if exists (select 1 from public.restaurant_dishes where restaurant_id = r and name_key = 'burger' and menu_ids is not null) then
    raise exception 'copy: main dish was touched';
  end if;
  if (select days from public.restaurant_menus where id = copy1) <> array[0, 6]::smallint[] then raise exception 'copy: days not copied'; end if;
  copy2 := public.owner_menu_copy(r, main, 'Main TV');
  if not exists (select 1 from public.restaurant_dishes where restaurant_id = r and name_key = 'burger' and menu_ids @> array[main, copy2]) then
    raise exception 'copy of main: dish not on the copy';
  end if;
  -- a category copied to the main menu: its dish is on brunch, the TV menu and main
  if public.owner_category_copy(sec, main) <> 1 then raise exception 'category copy: count'; end if;
  if not exists (select 1 from public.restaurant_dishes where restaurant_id = r and name_key = 'benny' and menu_ids @> array[brunch, copy1, main]) then
    raise exception 'category copy: dish not on the main menu';
  end if;
  got := public.owner_set_links(r, '[{"kind":"ubereats","url":"https://ubereats.com/x","extra":1}]', '{"kind":"yelp","url":"https://yelp.ca/w"}');
  if got->'order'->0 ? 'extra' or got->'waitlist'->>'kind' <> 'yelp' then raise exception 'links: %', got; end if;
  refused := false;
  begin perform public.owner_set_links(r, '[{"kind":"ubereats","url":"javascript:alert(1)"}]', null); exception when others then refused := true; end;
  if not refused then raise exception 'links: a non-https link got in'; end if;
  refused := false;
  begin perform public.owner_set_gallery(r, array['someone-else/x.jpg']); exception when others then refused := true; end;
  if not refused then raise exception 'gallery: another folder got in'; end if;
  perform public.owner_set_gallery(r, array[r::text || '/a.jpg']);
  perform public.owner_set_patio(r, true);
  got := public.restaurant_now(r);
  if not (got->>'patio')::boolean or got->'gallery'->>0 <> r::text || '/a.jpg' or got->'links'->'waitlist' is null then
    raise exception 'restaurant_now: %', got;
  end if;
  delete from public.restaurants where id = r;
end $$;

-- Round 156: today's picks, coming soon, allergens and photo asks are the restaurant team's alone;
-- the server-only lists can't be read by anyone signed in
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_dish_daily((select id from restaurant_dishes limit 1), true);  -- [refusal 37]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_dish_more((select id from restaurant_dishes limit 1), true, null);  -- [refusal 38]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_ask_menu_photo((select id from restaurant_dishes limit 1));  -- [refusal 39]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.dish_watchers_take(gen_random_uuid());  -- [refusal 40]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.menu_photo_people(gen_random_uuid());  -- [refusal 41]
rollback;

-- #389 / #393 / #391 / #395 (Round 156)
do $$
declare
  owner uuid := '99999999-0000-0000-0000-000000000124';
  member uuid := '99999999-0000-0000-0000-0000000001a1';
  r uuid := gen_random_uuid(); soup uuid := gen_random_uuid(); g uuid := gen_random_uuid(); p uuid := gen_random_uuid();
  got jsonb; refused boolean; ask uuid; told uuid[];
begin
  insert into public.restaurants (id, source_key, name, owner_verified) values (r, 'r156', 'R156', true);
  insert into public.restaurant_managers (restaurant_id, user_id) values (r, owner);
  insert into public.restaurant_dishes (id, restaurant_id, name, name_key) values (soup, r, 'Lentil soup', public.dish_key('Lentil soup'));
  insert into public.groups (id, name, created_by, join_code) values (g, 'r156', member, 'SPQXRT');
  insert into public.places (id, group_id, name, google_place_id, created_by, restaurant_id) values (p, g, 'R156', 'r156-a', member, r);
  insert into public.dishes (place_id, name, created_by, photo_path) values (p, 'lentil Soup', member, g::text || '/soup.jpg');
  perform set_config('request.jwt.claim.sub', owner::text, true);
  if public.owner_dish_daily(soup, true) is null then raise exception 'daily: not on'; end if;
  -- allergens: only the 12, and "checked, none" stays an empty list
  refused := false;
  begin perform public.owner_dish_more(soup, null, array['Pollen']); exception when others then refused := true; end;
  if not refused then raise exception 'allergens: a made-up one got in'; end if;
  perform public.owner_dish_more(soup, true, '{}');
  if (select allergens from public.restaurant_dishes where id = soup) <> '{}' then raise exception 'allergens: none not kept'; end if;
  perform public.owner_dish_more(soup, null, array['Milk', 'Wheat', 'Milk']);
  if (select allergens from public.restaurant_dishes where id = soup) <> array['Milk', 'Wheat'] then raise exception 'allergens: not cleaned'; end if;
  -- the member asks to be told; launching returns true and the server takes the list once
  perform set_config('request.jwt.claim.sub', member::text, true);
  perform public.watch_dish(soup, true);
  perform set_config('request.jwt.claim.sub', owner::text, true);
  if public.dish_watchers_take(soup) <> '{}' then raise exception 'watchers: taken while still coming soon'; end if;
  if not public.owner_dish_more(soup, false, array['Milk']) then raise exception 'launch: not reported'; end if;
  told := public.dish_watchers_take(soup);
  if told <> array[member] or public.dish_watchers_take(soup) <> '{}' then raise exception 'watchers: %', told; end if;
  got := public.restaurant_menu_bits(r);
  if (got->'menu_items'->0->>'daily_on') is null or got->'menu_items'->0->'allergens' <> '["Milk"]' then raise exception 'menu bits: %', got; end if;
  -- the photo ask: one person has a photo; they see it, say yes, and it's on the menu
  got := public.owner_ask_menu_photo(soup);
  ask := (got->>'id')::uuid;
  if (got->>'people')::int <> 1 then raise exception 'photo ask: %', got; end if;
  if public.menu_photo_people(ask) <> array[member] or public.menu_photo_people(ask) <> '{}' then raise exception 'photo ask: told twice'; end if;
  perform set_config('request.jwt.claim.sub', member::text, true);
  got := public.my_menu_photo_asks();
  if jsonb_array_length(got) <> 1 or got->0->'photos'->>0 <> g::text || '/soup.jpg' then raise exception 'my asks: %', got; end if;
  refused := false;
  begin perform public.answer_menu_photo_ask(ask, true, 'someone/else.jpg'); exception when others then refused := true; end;
  if not refused then raise exception 'photo ask: someone else''s photo got in'; end if;
  perform public.answer_menu_photo_ask(ask, true, g::text || '/soup.jpg');
  if (select photo_path from public.restaurant_dishes where id = soup) <> g::text || '/soup.jpg' then raise exception 'photo ask: not on the menu'; end if;
  if jsonb_array_length(public.my_menu_photo_asks()) <> 0 then raise exception 'my asks: still asked'; end if;
  -- the owner can still save the dish with the member's photo on it
  perform set_config('request.jwt.claim.sub', owner::text, true);
  perform public.owner_dish_look(soup, null, null, null, null, null, null, 0, null, g::text || '/soup.jpg', null);
  delete from public.groups where id = g;
  delete from public.restaurants where id = r;
end $$;

-- Round 157: scheduled changes and menu formats are the restaurant team's; only the server runs them all
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_schedule_change((select id from restaurants limit 1), 'percent', null, 5, current_date + 3);  -- [refusal 42]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_set_menu_format(gen_random_uuid(), 'tv');  -- [refusal 43]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.apply_due_changes();  -- [refusal 44]
rollback;

-- #390 / #392 (Round 157)
do $$
declare
  owner uuid := '99999999-0000-0000-0000-000000000124';
  r uuid := gen_random_uuid(); a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); w uuid := gen_random_uuid();
  m uuid; got jsonb; refused boolean; tomorrow date := (now() at time zone 'America/Toronto')::date + 1;
begin
  insert into public.restaurants (id, source_key, name, owner_verified) values (r, 'r157', 'R157', true);
  insert into public.restaurant_managers (restaurant_id, user_id) values (r, owner);
  insert into public.restaurant_dishes (id, restaurant_id, name, name_key, price) values
    (a, r, 'Burger', 'burger', 10), (b, r, 'Fries', 'fries', 5), (w, r, 'Waffle', 'waffle', 8);
  perform set_config('request.jwt.claim.sub', owner::text, true);
  refused := false;
  begin perform public.owner_schedule_change(r, 'price', a, 12, (now() at time zone 'America/Toronto')::date); exception when others then refused := true; end;
  if not refused then raise exception 'schedule: today got in'; end if;
  refused := false;
  begin perform public.owner_schedule_change(r, 'launch', w, null, tomorrow); exception when others then refused := true; end;
  if not refused then raise exception 'schedule: launch of a dish that isn''t coming soon'; end if;
  update public.restaurant_dishes set coming_soon = true where id = w;
  perform public.owner_schedule_change(r, 'price', a, 12, tomorrow);
  perform public.owner_schedule_change(r, 'leave', b, null, tomorrow);
  perform public.owner_schedule_change(r, 'launch', w, null, tomorrow);
  perform public.owner_schedule_change(r, 'percent', null, 10, tomorrow + 1);
  -- nothing is due yet
  if public.owner_apply_due(r) <> '[]' or (select price from public.restaurant_dishes where id = a) <> 10 then raise exception 'applied early'; end if;
  -- the day comes
  update public.restaurant_changes set on_date = on_date - 2 where restaurant_id = r;
  got := public.owner_apply_due(r);
  if jsonb_array_length(got) <> 1 or got->0->>'dish' <> w::text then raise exception 'launch: %', got; end if;
  if (select price from public.restaurant_dishes where id = a) <> 13.20 then raise exception 'price then percent: %', (select price from public.restaurant_dishes where id = a); end if;
  if exists (select 1 from public.restaurant_dishes where id = b) then raise exception 'leave: still there'; end if;
  if (select coming_soon from public.restaurant_dishes where id = w) then raise exception 'launch: still coming soon'; end if;
  if exists (select 1 from public.restaurant_changes where restaurant_id = r and done_at is null) then raise exception 'changes left undone'; end if;
  -- a TV menu: its format is in the menu bits
  m := public.owner_menu_save(r, null, 'TV', null, null, null, 'always', null, null);
  perform public.owner_set_menu_format(m, 'tv');
  got := public.restaurant_menu_bits(r);
  if got->'menus'->0->>'format' <> 'tv' then raise exception 'menu format: %', got->'menus'; end if;
  delete from public.restaurants where id = r;
end $$;

-- Round 158: permissions, private notes and event interest are the team's
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_set_permissions((select id from restaurants limit 1), gen_random_uuid(), array['menu']);  -- [refusal 45]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.send_restaurant_note(gen_random_uuid(), 5, 'Lovely');  -- [refusal 46]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_notes((select id from restaurants limit 1));  -- [refusal 47]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.owner_event_interest((select id from restaurants limit 1));  -- [refusal 48]
rollback;

-- #404 / #399 / #406 (Round 158)
do $$
declare
  a uuid := '99999999-0000-0000-0000-000000000124';
  b uuid := '99999999-0000-0000-0000-000000000158';
  r uuid := gen_random_uuid(); post uuid := gen_random_uuid(); g uuid := gen_random_uuid();
  got jsonb; refused boolean;
begin
  insert into auth.users (id, email) values (b, 'u158@example.com') on conflict do nothing;
  insert into public.profiles (id, display_name, handle) values (b, 'Bea', 'bea158') on conflict (id) do update set handle = 'bea158';
  insert into public.restaurants (id, source_key, name, owner_verified) values (r, 'r158', 'R158', true);
  insert into public.restaurant_managers (restaurant_id, user_id) values (r, a);
  perform set_config('request.jwt.claim.sub', a::text, true);
  -- A invites Bea for the menu only; she says yes
  perform public.owner_invite_manager(r, '@bea158', array['menu', 'nonsense']);
  perform set_config('request.jwt.claim.sub', b::text, true);
  perform public.answer_manager_invite(r, true);
  if (select can from public.restaurant_managers where restaurant_id = r and user_id = b) <> array['menu'] then raise exception 'invite areas'; end if;
  -- Bea can build the menu but not set the wait, change the team or hand out more than she has
  perform public.owner_menu_save(r, null, 'Brunch', null, null, null, 'always', null, null);
  refused := false; begin perform public.set_wait(r, 'none'); exception when others then refused := true; end;
  if not refused then raise exception 'wait without the permission'; end if;
  refused := false; begin perform public.owner_set_permissions(r, b, null); exception when others then refused := true; end;
  if not refused then raise exception 'gave herself everything'; end if;
  refused := false; begin perform public.owner_remove_manager(r, a); exception when others then refused := true; end;
  if not refused then raise exception 'took the owner off'; end if;
  if public.team_can(r, 'specials') then raise exception 'specials without the permission'; end if;
  -- A switches her to Live wait; now she can set it
  perform set_config('request.jwt.claim.sub', a::text, true);
  if public.owner_set_permissions(r, b, array['wait']) <> '["wait"]' then raise exception 'set permissions'; end if;
  refused := false; begin perform public.owner_set_permissions(r, a, array['menu']); exception when others then refused := true; end;
  if not refused then raise exception 'nobody kept everything'; end if;
  got := public.owner_team(r);
  if got->'managers'->1->'can' <> '["wait"]' or got->'mine' <> 'null' then raise exception 'team: %', got; end if;
  perform set_config('request.jwt.claim.sub', b::text, true);
  perform public.set_wait(r, 'none');
  -- A leaves: Bea is the only one left and gets everything
  perform set_config('request.jwt.claim.sub', a::text, true);
  perform public.owner_remove_manager(r, a);
  if (select can from public.restaurant_managers where restaurant_id = r and user_id = b) is not null then raise exception 'last one left without everything'; end if;
  -- #399: A (now a diner) sends a private note; Bea reads it without who wrote it
  perform public.send_restaurant_note(r, 4, '  The soup was cold  ');
  perform set_config('request.jwt.claim.sub', b::text, true);
  if public.owner_notes_new(r) <> 1 then raise exception 'new notes'; end if;
  got := public.owner_notes(r);
  if got->0->>'body' <> 'The soup was cold' or got->0 ? 'user_id' then raise exception 'notes: %', got; end if;
  perform public.owner_notes_read(r);
  if public.owner_notes_new(r) <> 0 then raise exception 'notes read'; end if;
  -- #406: two plans from one group count once
  insert into public.restaurant_posts (id, restaurant_id, kind, title, event_at) values (post, r, 'event', 'Jazz night', now() + interval '3 days');
  insert into public.groups (id, name, created_by, join_code) values (g, 'r158', a, 'RTFWAC');
  insert into public.plans (group_id, created_by, title, starts_at, from_post) values (g, a, 'Jazz night', now() + interval '3 days', post), (g, a, 'Jazz again', now() + interval '3 days', post);
  if (public.owner_event_interest(r)->>post::text)::int <> 1 then raise exception 'event interest: %', public.owner_event_interest(r); end if;
  delete from public.groups where id = g;
  delete from public.restaurants where id = r;
end $$;

-- Round 159: gatherings' bring lists and Find a date are the group's
\set gp '99999999-0000-0000-0000-0000000159aa'
\set gg '99999999-0000-0000-0000-0000000159bb'
insert into public.groups (id, name, created_by, join_code) values (:'gg', 'r159', :'u', 'RTFWAD') on conflict do nothing;
insert into public.group_members (group_id, user_id) values (:'gg', :'u') on conflict do nothing;
insert into public.plans (id, group_id, created_by, title, kind, at_text) values (:'gp', :'gg', :'u', 'Potluck', 'gathering', 'At Maya''s') on conflict do nothing;
insert into public.plan_items (plan_id, what, created_by) values (:'gp', 'Salad', :'u');
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
insert into public.plan_items (plan_id, what, created_by) values (:'gp', 'Chips', :'wb');  -- [refusal 49]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'wb';
select public.claim_plan_item((select id from public.plan_items where plan_id = :'gp' limit 1), true);  -- [refusal 50]
rollback;
insert into public.plan_options (plan_id, starts_at) select :'gp', now() + (n || ' days')::interval from generate_series(1, 14) n;
begin; set local role authenticated; set local request.jwt.claim.sub = :'u';
insert into public.plan_options (plan_id, starts_at) values (:'gp', now() + interval '30 days');  -- [refusal 51]
rollback;
do $$
declare
  u uuid := '99999999-0000-0000-0000-000000000124'; v uuid := '99999999-0000-0000-0000-000000000158';
  item uuid := (select id from public.plan_items where plan_id = '99999999-0000-0000-0000-0000000159aa' limit 1);
  refused boolean;
begin
  insert into public.group_members (group_id, user_id) values ('99999999-0000-0000-0000-0000000159bb', v) on conflict do nothing;
  perform set_config('request.jwt.claim.sub', v::text, true);
  perform public.claim_plan_item(item, true);
  perform set_config('request.jwt.claim.sub', u::text, true);
  refused := false; begin perform public.claim_plan_item(item, true); exception when others then refused := true; end;
  if not refused then raise exception 'claimed twice'; end if;
  -- the host can take it back
  perform public.claim_plan_item(item, false);
  if (select who from public.plan_items where id = item) is not null then raise exception 'host take back'; end if;
  delete from public.groups where id = '99999999-0000-0000-0000-0000000159bb';
end $$;
