-- Rounds 124+ (Nov 27): one file for the database changes of the "all of #310–#347" rounds.
-- Safe to run more than once.

-- ============================================================================================
-- #317 (Round 124): next-morning nudge. Yesterday's visits that have no score yet, with who
-- logged them, for the daily job to send one "How was …?" each. Service role only.
-- ============================================================================================
create or replace function public.visits_to_rate(day date)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', v.created_by, 'place_id', v.place_id,
    'place', (select name from public.places where id = v.place_id))), '[]')
  from (select distinct on (created_by, place_id) created_by, place_id
          from public.place_visits
         where visited_on = day and score is null and created_by is not null) v
  where not exists (
    select 1 from public.profiles p where p.id = v.created_by and p.notify->>'rate' = 'false')
$$;
revoke execute on function public.visits_to_rate(date) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.visits_to_rate(date) to service_role;
  end if;
end $$;

-- ============================================================================================
-- #328 (Round 128): pantry staples. Things you always have; the shopping list skips them. Yours
-- only (profiles' own-row rules already apply). Up to 100, each up to 40 characters.
-- ============================================================================================
alter table public.profiles add column if not exists pantry text[] not null default '{}';
alter table public.profiles drop constraint if exists profiles_pantry_ok;
alter table public.profiles add constraint profiles_pantry_ok
  check (cardinality(pantry) <= 100 and coalesce(length(array_to_string(pantry, '')), 0) <= 4000);

-- ============================================================================================
-- #327 (Round 128): the week's meals. A home meal put on a day, shared by the group (like the
-- meals themselves). One row per meal per day.
-- ============================================================================================
create table if not exists public.home_week (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  day date not null,
  meal_id uuid not null references public.home_meals(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (group_id, day, meal_id)
);
create index if not exists home_week_group_day_idx on public.home_week (group_id, day);
create index if not exists home_week_meal_idx on public.home_week (meal_id);
alter table public.home_week enable row level security;
drop policy if exists home_week_read on public.home_week;
drop policy if exists home_week_insert on public.home_week;
drop policy if exists home_week_delete on public.home_week;
create policy home_week_read on public.home_week for select to authenticated
  using (public.is_group_member(group_id));
-- a meal you can see (yours, this group's, or shared into it: meals live in their owner's own
-- space since Round 81 and are shared into groups)
create policy home_week_insert on public.home_week for insert to authenticated
  with check (public.is_group_member(group_id)
    and exists (select 1 from public.home_meals m where m.id = meal_id));
create policy home_week_delete on public.home_week for delete to authenticated
  using (public.is_group_member(group_id));

-- ============================================================================================
-- #342 (Round 130): a place's page in one call instead of five: the shared restaurant, its menu,
-- your confirm/flag votes on that menu, the insights line and whether you manage it. Runs as the
-- caller (security invoker), so every table's own rules apply exactly as before.
-- ============================================================================================
create or replace function public.place_page(target uuid)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare
  insights jsonb;
begin
  -- the insights line is only for the restaurant's own people; anyone else gets null, as before
  begin
    insights := public.restaurant_insights(target);
  exception when others then
    insights := null;
  end;
  return jsonb_build_object(
    'restaurant', (select to_jsonb(r) from public.restaurants r where r.id = target),
    'menu', coalesce((select jsonb_agg(to_jsonb(d)) from (
        select * from public.restaurant_dishes where restaurant_id = target limit 300) d), '[]'::jsonb),
    'mine', coalesce((select jsonb_object_agg(v.dish_id, v.vote)
        from public.restaurant_dish_votes v
        join public.restaurant_dishes d on d.id = v.dish_id and d.restaurant_id = target
        where v.user_id = auth.uid()), '{}'::jsonb),
    'insights', insights,
    'manages', exists (select 1 from public.restaurant_managers m
        where m.restaurant_id = target and m.user_id = auth.uid()));
end $$;
revoke execute on function public.place_page(uuid) from public, anon;
grant execute on function public.place_page(uuid) to authenticated;

-- ============================================================================================
-- #345 (Round 131): the week in Admin. This week (last 7 days) and the week before, for new
-- people, active groups, places added, visits logged and errors. Admins only.
-- ============================================================================================
create or replace function public.admin_week()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  result jsonb := '{}'::jsonb;
  w int;
  since timestamptz;
  until timestamptz;
begin
  if not public.is_crumbs_admin() then raise exception 'Admins only'; end if;
  for w in 0..1 loop
    until := now() - make_interval(days => 7 * w);
    since := until - interval '7 days';
    result := result || jsonb_build_object(case w when 0 then 'this' else 'last' end, jsonb_build_object(
      'people', (select count(*) from public.profiles where created_at >= since and created_at < until),
      'groups', (select count(distinct group_id) from public.activity where created_at >= since and created_at < until),
      'places', (select count(*) from public.places where created_at >= since and created_at < until),
      'visits', (select count(*) from public.place_visits where created_at >= since and created_at < until),
      'errors', (select count(*) from public.client_errors where created_at >= since and created_at < until)));
  end loop;
  return result;
end $$;
revoke execute on function public.admin_week() from public, anon;
grant execute on function public.admin_week() to authenticated;

-- ============================================================================================
-- #314 (Round 131): error records (from phones and the server) older than 90 days are deleted by
-- the daily job. Service role only. Returns how many went.
-- ============================================================================================
create or replace function public.trim_old_logs()
returns int language plpgsql security definer set search_path = public as $$
declare
  n int;
begin
  delete from public.client_errors where created_at < now() - interval '90 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.trim_old_logs() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.trim_old_logs() to service_role;
  end if;
end $$;

-- ============================================================================================
-- #349 (Round 132): block a person. You see your own list only. Someone you block can't send you
-- notifications (the notify route checks this table with the service role), and their comments and
-- reactions are hidden from you. They aren't told.
-- ============================================================================================
create table if not exists public.blocks (
  blocker uuid not null references auth.users(id) on delete cascade default auth.uid(),
  blocked uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index if not exists blocks_blocked_idx on public.blocks (blocked);
alter table public.blocks enable row level security;
drop policy if exists blocks_own on public.blocks;
create policy blocks_own on public.blocks for all to authenticated
  using (blocker = (select auth.uid())) with check (blocker = (select auth.uid()));

-- ============================================================================================
-- #351 / #302 (Round 132): the suggestion box. Feedback gets a kind (General, or Owner from an
-- owner's tools) and a status the admin sets (new / planned / building / shipped / not now); people
-- see the status of what they sent.
-- ============================================================================================
alter table public.feedback add column if not exists kind text not null default 'general';
alter table public.feedback add column if not exists status text not null default 'new';
alter table public.feedback drop constraint if exists feedback_kind_ok;
alter table public.feedback add constraint feedback_kind_ok check (kind in ('general', 'owner'));
alter table public.feedback drop constraint if exists feedback_status_ok;
alter table public.feedback add constraint feedback_status_ok
  check (status in ('new', 'planned', 'building', 'shipped', 'not_now'));
-- (you can already read what you sent: feedback_read)
-- only the admin sets the status
create or replace function public.set_feedback_status(item uuid, next text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_crumbs_admin() then raise exception 'Admins only'; end if;
  update public.feedback set status = next where id = item;
end $$;
revoke execute on function public.set_feedback_status(uuid, text) from public, anon;
grant execute on function public.set_feedback_status(uuid, text) to authenticated;

-- #349: the phones to notify (Round 86) now leave out anyone who blocked the sender.
create or replace function public.push_targets(kind text, target_group uuid default null,
                                               people uuid[] default null, sender uuid default null)
returns table (user_id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  with who as (
    select m.user_id from public.group_members m
     where target_group is not null and m.group_id = target_group
       and (people is null or m.user_id = any (people))
    union
    select unnest(people) where target_group is null
  )
  select s.user_id, s.endpoint, s.p256dh, s.auth
    from who
    join public.push_subscriptions s on s.user_id = who.user_id
    left join public.profiles p on p.id = who.user_id
   where who.user_id is distinct from sender
     and coalesce((p.notify ->> kind)::boolean, true)
     and not (target_group is not null and kind <> 'join'
              and coalesce(p.notify -> 'muted', '[]'::jsonb) ? target_group::text)
     and not public.in_quiet_hours(p.notify -> 'quiet')
     and (sender is null or not exists (
       select 1 from public.blocks b where b.blocker = who.user_id and b.blocked = sender))
$$;
revoke execute on function public.push_targets(text, uuid, uuid[], uuid) from public, anon, authenticated;

-- ============================================================================================
-- #248 (Round 133): live wait. An owner or manager taps No wait / About 15 min / About 30 min /
-- Full; it shows on the place for two hours, then goes by itself.
-- ============================================================================================
alter table public.restaurants add column if not exists wait_status text;
alter table public.restaurants add column if not exists wait_until timestamptz;
alter table public.restaurants drop constraint if exists restaurants_wait_ok;
alter table public.restaurants add constraint restaurants_wait_ok
  check (wait_status is null or wait_status in ('none', '15', '30', 'full'));

create or replace function public.set_wait(target uuid, status text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare
  until timestamptz := case when status is null then null else now() + interval '2 hours' end;
begin
  if not public.manages_restaurant(target) then raise exception 'Only this restaurant''s team can set its wait'; end if;
  update public.restaurants set wait_status = status, wait_until = until where id = target;
  return until;
end $$;
revoke execute on function public.set_wait(uuid, text) from public, anon;
grant execute on function public.set_wait(uuid, text) to authenticated;

-- anyone (the public page too) can read the current wait; nothing once it's run out
create or replace function public.restaurant_wait(target uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when r.wait_until > now()
    then jsonb_build_object('status', r.wait_status, 'until', r.wait_until) end
  from public.restaurants r where r.id = target
$$;
revoke execute on function public.restaurant_wait(uuid) from public;
grant execute on function public.restaurant_wait(uuid) to anon, authenticated;

-- ============================================================================================
-- #278 / #281 (Round 133): the owner answers members' tips (Good to know): a short public reply,
-- and a heart that tells the tip's author (the notify route looks the author up; the owner never
-- sees who wrote it). Only the restaurant's team, through this function.
-- ============================================================================================
alter table public.restaurant_tips add column if not exists owner_reply text;
alter table public.restaurant_tips add column if not exists owner_reply_at timestamptz;
alter table public.restaurant_tips add column if not exists owner_heart boolean not null default false;
alter table public.restaurant_tips drop constraint if exists restaurant_tips_reply_ok;
alter table public.restaurant_tips add constraint restaurant_tips_reply_ok
  check (owner_reply is null or char_length(owner_reply) between 1 and 280);

create or replace function public.owner_answer_tip(tip uuid, reply text default null, heart boolean default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  clean text := nullif(btrim(coalesce(reply, '')), '');
begin
  select restaurant_id into rid from public.restaurant_tips where id = tip;
  if rid is null or not public.manages_restaurant(rid) then
    raise exception 'Only this restaurant''s team can answer its tips';
  end if;
  update public.restaurant_tips
     set owner_reply = case when reply is null then owner_reply else clean end,
         owner_reply_at = case when reply is null then owner_reply_at when clean is null then null else now() end,
         owner_heart = coalesce(heart, owner_heart)
   where id = tip;
end $$;
revoke execute on function public.owner_answer_tip(uuid, text, boolean) from public, anon;
grant execute on function public.owner_answer_tip(uuid, text, boolean) to authenticated;

-- ============================================================================================
-- #236–#238 (Round 134): "Tell the owner". A member who has logged a visit can send an unclaimed
-- restaurant's owner a fixed message with its Crumbs numbers and the claim link, from their own
-- phone. At most once per restaurant every 14 days (anyone's), so owners aren't pestered.
-- ============================================================================================
create table if not exists public.owner_nudges (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists owner_nudges_restaurant_idx on public.owner_nudges (restaurant_id, created_at desc);
alter table public.owner_nudges enable row level security;
-- nobody reads or writes it directly; the two functions below do

create or replace function public.tell_owner_check(target uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.restaurant_managers m where m.restaurant_id = target) then 'claimed'
    when not exists (
      select 1 from public.place_visits v join public.places p on p.id = v.place_id
       where p.restaurant_id = target and v.created_by = auth.uid()) then 'no_visit'
    when exists (select 1 from public.owner_nudges n
       where n.restaurant_id = target and n.created_at > now() - interval '14 days') then 'recent'
    else 'ok' end
$$;
revoke execute on function public.tell_owner_check(uuid) from public, anon;
grant execute on function public.tell_owner_check(uuid) to authenticated;

create or replace function public.record_owner_nudge(target uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.tell_owner_check(target) <> 'ok' then raise exception 'Not now: %', public.tell_owner_check(target); end if;
  insert into public.owner_nudges (restaurant_id) values (target);
end $$;
revoke execute on function public.record_owner_nudge(uuid) from public, anon;
grant execute on function public.record_owner_nudge(uuid) to authenticated;

-- ============================================================================================
-- #286 / #290 / #241 (Round 135): a claimed restaurant's standing, earned and never bought.
--   Founding restaurant: among the first 50 restaurants claimed on Crumbs.
--   Tiers: Claimed → Complete (hours, phone, logo, 5+ dishes) → Responsive (answers at least 4
--   in 5 members' tips within 3 days, over the last 90 days, at least one) → Community favourite
--   (4.3+ average from 5+ groups). The setup checklist is the Complete list.
-- Anyone can read it (it shows on the public page); it says nothing about any one person.
-- ============================================================================================
create or replace function public.restaurant_standing(target uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  r public.restaurants;
  claimed_at timestamptz;
  founding boolean;
  dishes int;
  tips int;
  quick int;
  groups int;
  score numeric;
  checks jsonb;
  complete boolean;
  responsive boolean;
  tier text;
begin
  select * into r from public.restaurants where id = target;
  if not found then return null; end if;
  select min(since) into claimed_at from public.restaurant_managers where restaurant_id = target;
  if claimed_at is null then return jsonb_build_object('claimed', false); end if;
  founding := (select count(*) from (
      select restaurant_id, min(since) as at from public.restaurant_managers group by restaurant_id) c
    where c.at < claimed_at) < 50;
  select count(*) into dishes from public.restaurant_dishes where restaurant_id = target;
  select count(*), count(*) filter (where owner_reply_at is not null and owner_reply_at - created_at <= interval '3 days')
    into tips, quick
    from public.restaurant_tips where restaurant_id = target and body is not null
     and created_at > now() - interval '90 days';
  select count(distinct p.group_id), round(avg(coalesce(pr.points / 20.0, pr.score))::numeric, 1)
    into groups, score
    from public.places p join public.place_ratings pr on pr.place_id = p.id
   where p.restaurant_id = target and not coalesce(pr.draft, false);
  checks := jsonb_build_object(
    'hours', r.opening_hours is not null,
    'phone', coalesce(r.phone, '') <> '',
    'logo', r.logo_path is not null,
    'menu', dishes >= 5);
  complete := not exists (select 1 from jsonb_each(checks) where value = 'false'::jsonb);
  responsive := complete and quick >= 1 and quick * 5 >= tips * 4;
  tier := case
    when responsive and groups >= 5 and score >= 4.3 then 'favourite'
    when responsive then 'responsive'
    when complete then 'complete'
    else 'claimed' end;
  return jsonb_build_object('claimed', true, 'founding', founding, 'tier', tier, 'checks', checks,
    'dishes', dishes, 'tips', tips, 'answered', quick);
end $$;
revoke execute on function public.restaurant_standing(uuid) from public;
grant execute on function public.restaurant_standing(uuid) to anon, authenticated;

-- ============================================================================================
-- #280 (Round 136): questions on a place ("is the patio dog-friendly?"), answered by members or the
-- restaurant (marked "The restaurant" when someone on its team answers). Signed-in members read and
-- ask; you can delete your own.
-- ============================================================================================
create table if not exists public.restaurant_questions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 3 and 200),
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists restaurant_questions_idx on public.restaurant_questions (restaurant_id, created_at desc);
create table if not exists public.restaurant_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.restaurant_questions(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  by_owner boolean not null default false,
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists restaurant_answers_idx on public.restaurant_answers (question_id, created_at);
alter table public.restaurant_questions enable row level security;
alter table public.restaurant_answers enable row level security;
drop policy if exists rq_read on public.restaurant_questions;
drop policy if exists rq_ask on public.restaurant_questions;
drop policy if exists rq_delete on public.restaurant_questions;
create policy rq_read on public.restaurant_questions for select to authenticated using (true);
create policy rq_ask on public.restaurant_questions for insert to authenticated with check (user_id = (select auth.uid()));
create policy rq_delete on public.restaurant_questions for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists ra_read on public.restaurant_answers;
drop policy if exists ra_answer on public.restaurant_answers;
drop policy if exists ra_delete on public.restaurant_answers;
create policy ra_read on public.restaurant_answers for select to authenticated using (true);
create policy ra_answer on public.restaurant_answers for insert to authenticated with check (user_id = (select auth.uid()));
create policy ra_delete on public.restaurant_answers for delete to authenticated using (user_id = (select auth.uid()));
-- "The restaurant" is set by the database, never by the person answering
create or replace function public.answer_by_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.by_owner := public.manages_restaurant(
    (select restaurant_id from public.restaurant_questions where id = new.question_id));
  return new;
end $$;
drop trigger if exists answer_by_owner on public.restaurant_answers;
create trigger answer_by_owner before insert on public.restaurant_answers
  for each row execute function public.answer_by_owner();

-- ============================================================================================
-- #284 (Round 136): menu wishes. Members tap what they'd like a place to add (a fixed list, so
-- it adds up); everyone sees a wish's total once 3 people want it; never who.
-- ============================================================================================
create table if not exists public.restaurant_wishes (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  wish text not null check (wish in ('vegan', 'vegetarian', 'gluten_free', 'kids', 'smaller', 'spicier',
    'dessert', 'brunch', 'late', 'takeout')),
  created_at timestamptz not null default now(),
  primary key (restaurant_id, user_id, wish)
);
alter table public.restaurant_wishes enable row level security;
drop policy if exists rw_own on public.restaurant_wishes;
create policy rw_own on public.restaurant_wishes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create or replace function public.restaurant_wish_totals(target uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(wish, n), '{}'::jsonb)
  from (select wish, count(*) as n from public.restaurant_wishes where restaurant_id = target
        group by wish having count(*) >= 3 or public.manages_restaurant(target)) w
$$;
revoke execute on function public.restaurant_wish_totals(uuid) from public, anon;
grant execute on function public.restaurant_wish_totals(uuid) to authenticated;

-- ============================================================================================
-- #282 (Round 136): photo requests. An owner asks for a photo of a dish (a post of kind
-- photo_request); people who logged a visit there in the last 30 days get one notification
-- (sent by /api/notify, at most one request per restaurant a week).
-- ============================================================================================
alter table public.restaurant_posts drop constraint if exists restaurant_posts_kind_check;
alter table public.restaurant_posts add constraint restaurant_posts_kind_check
  check (kind in ('news', 'special', 'limited', 'closure', 'photo_request'));
create or replace function public.recent_visitors(target uuid)
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct v.created_by), '{}')
    from public.place_visits v join public.places p on p.id = v.place_id
   where p.restaurant_id = target and v.created_by is not null
     and v.visited_on > current_date - 30
$$;
revoke execute on function public.recent_visitors(uuid) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.recent_visitors(uuid) to service_role;
  end if;
end $$;

-- ============================================================================================
-- #354 (Round 136): special alerts. When a restaurant posts a weekly special or a limited-time
-- item, everyone whose group saved it gets one notification (at most one every 3 days per
-- restaurant; photo requests at most one a week). notified_at records the send.
-- ============================================================================================
alter table public.restaurant_posts add column if not exists notified_at timestamptz;
create or replace function public.restaurant_savers(target uuid)
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(u), '{}') from (
    select distinct m.user_id as u
      from public.places p join public.group_members m on m.group_id = p.group_id
     where p.restaurant_id = target
     limit 500) s
$$;
revoke execute on function public.restaurant_savers(uuid) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.restaurant_savers(uuid) to service_role;
  end if;
end $$;

-- ============================================================================================
-- #353 (Round 137): plans in your calendar. A private link (a random token, which you can reset)
-- that calendar apps check for your groups' plans: from 30 days ago to 6 months ahead, minus
-- ones you said no to. The link works without signing in, so the token is the key.
-- ============================================================================================
alter table public.profiles add column if not exists calendar_token uuid;
create unique index if not exists profiles_calendar_token_idx on public.profiles (calendar_token)
  where calendar_token is not null;
create or replace function public.my_calendar_token(reset boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  token uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select calendar_token into token from public.profiles where id = auth.uid();
  if token is null or reset then
    token := gen_random_uuid();
    update public.profiles set calendar_token = token where id = auth.uid();
  end if;
  return token;
end $$;
revoke execute on function public.my_calendar_token(boolean) from public, anon;
grant execute on function public.my_calendar_token(boolean) to authenticated;
create or replace function public.stop_calendar()
returns void language sql security definer set search_path = public as $$
  update public.profiles set calendar_token = null where id = auth.uid()
$$;
revoke execute on function public.stop_calendar() from public, anon;
grant execute on function public.stop_calendar() to authenticated;

create or replace function public.calendar_feed(token uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  with me as (select id from public.profiles where token is not null and calendar_token = token)
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', pl.id, 'title', pl.title, 'starts_at', pl.starts_at, 'note', pl.note,
           'booked_under', pl.booked_under, 'booking_ref', pl.booking_ref, 'party', pl.party,
           'group', g.name, 'place', p.name, 'address', p.formatted_address)
           order by pl.starts_at), '[]'::jsonb)
    from me
    join public.group_members m on m.user_id = me.id
    join public.groups g on g.id = m.group_id
    join public.plans pl on pl.group_id = m.group_id
    left join public.places p on p.id = pl.place_id
   where pl.starts_at between now() - interval '30 days' and now() + interval '180 days'
     and not exists (select 1 from public.plan_rsvps r
                      where r.plan_id = pl.id and r.user_id = me.id and r.answer = 'no')
$$;
revoke execute on function public.calendar_feed(uuid) from public;
grant execute on function public.calendar_feed(uuid) to anon, authenticated;

-- ============================================================================================
-- #360 (Round 137): Winterlicious and Summerlicious. The City runs them twice a year and posts
-- the restaurant list on toronto.ca (no data feed), so a restaurant is tagged by its own team in
-- owner tools, or by an admin pasting names from the City's list. The tag shows on the place with
-- the dates and prices.
-- ============================================================================================
create table if not exists public.licious_events (
  id text primary key check (id ~ '^(winter|summer)licious-[0-9]{4}$'),
  name text not null,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on)
);
insert into public.licious_events (id, name, starts_on, ends_on)
values ('winterlicious-2027', 'Winterlicious', '2027-01-29', '2027-02-11')
on conflict (id) do nothing;
create table if not exists public.licious_restaurants (
  event_id text not null references public.licious_events(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  lunch smallint check (lunch is null or lunch between 10 and 200),
  dinner smallint check (dinner is null or dinner between 10 and 300),
  added_by uuid references auth.users(id) on delete set null default auth.uid(),
  primary key (event_id, restaurant_id)
);
alter table public.licious_events enable row level security;
alter table public.licious_restaurants enable row level security;
drop policy if exists le_read on public.licious_events;
drop policy if exists le_admin on public.licious_events;
create policy le_read on public.licious_events for select to anon, authenticated using (true);
create policy le_admin on public.licious_events for all to authenticated
  using (public.is_crumbs_admin()) with check (public.is_crumbs_admin());
drop policy if exists lr_read on public.licious_restaurants;
drop policy if exists lr_team on public.licious_restaurants;
create policy lr_read on public.licious_restaurants for select to anon, authenticated using (true);
create policy lr_team on public.licious_restaurants for all to authenticated
  using (public.manages_restaurant(restaurant_id) or public.is_crumbs_admin())
  with check (public.manages_restaurant(restaurant_id) or public.is_crumbs_admin());
grant select on public.licious_events, public.licious_restaurants to anon;

-- an admin pastes names from the City's list; exact names (any case) are tagged, the rest come back
create or replace function public.admin_tag_licious(event text, names text[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  hit text[] := '{}';
  miss text[] := '{}';
  one text;
  found uuid;
begin
  if not public.is_crumbs_admin() then raise exception 'Admins only'; end if;
  foreach one in array names loop
    one := btrim(one);
    continue when one = '';
    select id into found from public.restaurants where lower(name) = lower(one) order by places_count desc nulls last limit 1;
    if found is null then miss := miss || one;
    else
      insert into public.licious_restaurants (event_id, restaurant_id) values (event, found) on conflict do nothing;
      hit := hit || one;
    end if;
  end loop;
  return jsonb_build_object('tagged', coalesce(array_length(hit, 1), 0), 'missing', to_jsonb(miss));
end $$;
revoke execute on function public.admin_tag_licious(text, text[]) from public, anon;
grant execute on function public.admin_tag_licious(text, text[]) to authenticated;

-- ============================================================================================
-- #365 (Round 140): quick polls ("Thai or sushi tonight?"). 2 to 4 answers, open for a day,
-- one vote each (you can change it). Only the group sees them.
-- ============================================================================================
create table if not exists public.group_polls (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  question text not null check (char_length(btrim(question)) between 3 and 120),
  options text[] not null check (array_length(options, 1) between 2 and 4),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  closes_at timestamptz not null default now() + interval '1 day'
);
create index if not exists group_polls_group_idx on public.group_polls (group_id, created_at desc);
create table if not exists public.group_poll_votes (
  poll_id uuid not null references public.group_polls(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  choice smallint not null check (choice between 0 and 3),
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);
alter table public.group_polls enable row level security;
alter table public.group_poll_votes enable row level security;
drop policy if exists polls_read on public.group_polls;
drop policy if exists polls_add on public.group_polls;
drop policy if exists polls_delete on public.group_polls;
create policy polls_read on public.group_polls for select to authenticated using (public.is_group_member(group_id));
create policy polls_add on public.group_polls for insert to authenticated
  with check (public.is_group_member(group_id) and created_by = (select auth.uid())
    and closes_at <= now() + interval '2 days');
create policy polls_delete on public.group_polls for delete to authenticated using (created_by = (select auth.uid()));
drop policy if exists poll_votes_read on public.group_poll_votes;
drop policy if exists poll_votes_own on public.group_poll_votes;
create policy poll_votes_read on public.group_poll_votes for select to authenticated
  using (exists (select 1 from public.group_polls p where p.id = poll_id and public.is_group_member(p.group_id)));
create policy poll_votes_own on public.group_poll_votes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.group_polls p where p.id = poll_id and public.is_group_member(p.group_id)
      and p.closes_at > now() and choice < array_length(p.options, 1)));

-- ============================================================================================
-- #371 (Round 143): a restaurant's year in review for its team. Totals only, as everywhere in
-- owner tools; ratings, spend, repeat visits and dishes only once 3 or more groups are behind
-- them. Compared with the year before where both years have enough.
-- ============================================================================================
create or replace function public.owner_year(target uuid, yr int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  result jsonb;
  y0 date := make_date(yr, 1, 1);
  y1 date := make_date(yr + 1, 1, 1);
  p0 date := make_date(yr - 1, 1, 1);
begin
  if not (public.manages_restaurant(target) or public.is_crumbs_admin()) then raise exception 'Owners only'; end if;
  with pl as (select * from public.places where restaurant_id = target),
  allv as (select v.*, pl.group_id from public.visits_for_totals v join pl on pl.id = v.place_id),
  v as (select * from allv where visited_on >= y0 and visited_on < y1),
  pv as (select * from allv where visited_on >= p0 and visited_on < y0),
  firsts as (select group_id, min(visited_on) as first from allv group by group_id),
  per_group as (select group_id, count(*) as n from v group by group_id),
  r as (select coalesce(r.points, r.score * 20) as pts, r.updated_at, pl.group_id
          from public.place_ratings r join pl on pl.id = r.place_id where not coalesce(r.draft, false)),
  dr as (select lower(btrim(d.name)) as key, d.name, coalesce(x.points, x.score * 20) as pts, pl.group_id
           from public.dish_ratings x join public.dishes d on d.id = x.dish_id join pl on pl.id = d.place_id
          where x.updated_at >= y0 and x.updated_at < y1),
  g as (select count(distinct group_id) as n from v)
  select jsonb_build_object(
    'year', yr,
    'groups', (select n from g),
    'visits', (select count(*) from v),
    'visits_before', (select count(*) from pv),
    'new_groups', (select count(*) from firsts where first >= y0 and first < y1),
    'repeat_share', (select case when (select n from g) >= 3
                       then round(100.0 * count(*) filter (where n >= 2) / count(*)) end from per_group),
    'saved', (select count(*) from pl where created_at >= y0 and created_at < y1),
    'saved_then_went', (select count(*) from pl where created_at >= y0 and created_at < y1 and status = 'Been'),
    'by_month', (select coalesce(jsonb_agg(jsonb_build_object('m', m, 'n', n) order by m), '[]')
                   from (select extract(month from visited_on)::int as m, count(*) as n from v group by 1) x),
    'by_dow', (select case when (select count(*) from v) >= 8 then coalesce(jsonb_agg(jsonb_build_object('d', d, 'n', n) order by d), '[]') end
                 from (select extract(dow from visited_on)::int as d, count(*) as n from v group by 1) x),
    'rating', (select case when count(distinct group_id) >= 3 then round(avg(pts) / 20.0, 1) end
                 from r where updated_at >= y0 and updated_at < y1),
    'rating_before', (select case when count(distinct group_id) >= 3 then round(avg(pts) / 20.0, 1) end
                        from r where updated_at >= p0 and updated_at < y0),
    'per_head', (select case when count(distinct group_id) >= 3 then round(avg(spend / people), 0) end
                   from v where spend > 0 and people > 0),
    'per_head_before', (select case when count(distinct group_id) >= 3 then round(avg(spend / people), 0) end
                          from pv where spend > 0 and people > 0),
    'takeout_share', (select case when count(*) >= 5
                        then round(100.0 * count(*) filter (where kind in ('takeout', 'delivery')) / count(*)) end from v),
    'occasions', (select case when (select n from g) >= 3 then jsonb_build_object(
                    'date', count(*) filter (where occasion = 'date'),
                    'celebration', count(*) filter (where occasion = 'celebration')) end from v),
    'top_dishes', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'score', score, 'groups', groups) order by score desc), '[]')
                     from (select min(name) as name, round(avg(pts) / 20.0, 1) as score, count(distinct group_id) as groups
                             from dr group by key having count(distinct group_id) >= 3 order by 2 desc limit 5) x),
    'tips', (select count(*) from public.restaurant_tips t where t.restaurant_id = target and t.created_at >= y0 and t.created_at < y1),
    'tips_answered', (select count(*) from public.restaurant_tips t where t.restaurant_id = target and t.created_at >= y0
                        and t.created_at < y1 and t.owner_reply is not null),
    'questions', (select count(*) from public.restaurant_questions q where q.restaurant_id = target and q.created_at >= y0 and q.created_at < y1),
    'wishes', (select coalesce(jsonb_agg(jsonb_build_object('wish', wish, 'n', n) order by n desc), '[]')
                 from (select wish, count(*) as n from public.restaurant_wishes w where w.restaurant_id = target
                        group by wish order by 2 desc limit 3) x)
  ) into result;
  return result;
end $$;
revoke execute on function public.owner_year(uuid, int) from public, anon;
grant execute on function public.owner_year(uuid, int) to authenticated;

-- ============================================================================================
-- #372 (Round 143): a restaurant's top dish on Crumbs: rated 4.2 or better by members of 3 or
-- more groups (a dish counts by its name). Shown on the restaurant's page and in owner tools.
-- ============================================================================================
create or replace function public.restaurant_top_dish(target uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', name, 'score', score, 'groups', groups)
    from (select min(d.name) as name, round(avg(coalesce(x.points, x.score * 20)) / 20.0, 1) as score,
                 count(distinct pl.group_id) as groups
            from public.dish_ratings x join public.dishes d on d.id = x.dish_id
            join public.places pl on pl.id = d.place_id
           where pl.restaurant_id = target
           group by lower(btrim(d.name))
          having count(distinct pl.group_id) >= 3 and avg(coalesce(x.points, x.score * 20)) >= 84
           order by 2 desc, 3 desc limit 1) t
$$;
revoke execute on function public.restaurant_top_dish(uuid) from public;
grant execute on function public.restaurant_top_dish(uuid) to anon, authenticated;

-- ============================================================================================
-- #374 (Round 144): birthdays, month and day only (no year), if you add one. Your groups see it,
-- so they get your favourites the day before.
-- ============================================================================================
alter table public.profiles add column if not exists birthday text
  check (birthday is null or birthday ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
create or replace function public.group_profiles(target_group uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.is_group_member(target_group) then
    coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'display_name', p.display_name, 'avatar_url', p.avatar_url, 'created_at', p.created_at,
        'avoid', p.avoid, 'spice_max', p.spice_max, 'restaurant_owner', p.restaurant_owner,
        'profile_public', p.profile_public, 'handle', case when p.profile_public then p.handle end,
        'birthday', p.birthday))
      from public.group_members m join public.profiles p on p.id = m.user_id
     where m.group_id = target_group), '[]'::jsonb)
  else '[]'::jsonb end
$$;
revoke execute on function public.group_profiles(uuid) from public, anon;
grant execute on function public.group_profiles(uuid) to authenticated;

-- for the daily job: whose birthday is on `day` (Feb 29 birthdays count on Feb 28 in other years),
-- who to tell (their group-mates in shared groups) and the 3 places they rate highest there
create or replace function public.birthdays_on(day date)
returns jsonb language sql stable security definer set search_path = public as $$
  with md as (select to_char(day, 'MM-DD') as d,
                     (extract(month from day) = 2 and extract(day from day) = 28
                      and not (extract(year from day)::int % 4 = 0)) as feb28),
  who as (
    select p.id, p.display_name from public.profiles p, md
     where p.birthday = md.d or (md.feb28 and p.birthday = '02-29')
  )
  select coalesce(jsonb_agg(row), '[]'::jsonb) from (
    select jsonb_build_object(
      'user_id', who.id, 'name', who.display_name, 'group_id', g.id,
      'tell', (select coalesce(jsonb_agg(m2.user_id), '[]') from public.group_members m2
                 where m2.group_id = g.id and m2.user_id <> who.id),
      'favourites', (select coalesce(jsonb_agg(name), '[]') from (
                       select pl.name from public.place_ratings r join public.places pl on pl.id = r.place_id
                        where r.user_id = who.id and pl.group_id = g.id and not coalesce(r.draft, false)
                        order by coalesce(r.points, r.score * 20) desc limit 3) f)) as row
      from who
      join public.group_members m on m.user_id = who.id
      join public.groups g on g.id = m.group_id and not coalesce(g.is_personal, false)
  ) rows
$$;
revoke execute on function public.birthdays_on(date) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.birthdays_on(date) to service_role;
  end if;
end $$;

-- ============================================================================================
-- #379 (Round 144): last chance. A saved place that closed for good, says it's closing, or that
-- 2+ groups said looked closed: the groups with it on their list hear once (per kind).
-- ============================================================================================
create table if not exists public.closure_alerts (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  kind text not null check (kind in ('closed', 'closing', 'maybe')),
  created_at timestamptz not null default now(),
  primary key (restaurant_id, kind)
);
alter table public.closure_alerts enable row level security;
create or replace function public.closures_to_alert()
returns jsonb language sql stable security definer set search_path = public as $$
  with c as (
    select r.id, r.name,
           case when r.business_status = 'CLOSED_PERMANENTLY' and r.updated_at > now() - interval '14 days' then 'closed'
                when r.owner_verified and r.owner_notice ->> 'kind' = 'closed' then 'closing'
                when public.maybe_closed(r.id) is not null then 'maybe' end as kind
      from public.restaurants r
     where exists (select 1 from public.places p where p.restaurant_id = r.id and p.status = 'Want to try')
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'restaurant_id', c.id, 'name', c.name, 'kind', c.kind,
           'people', (select coalesce(jsonb_agg(distinct m.user_id), '[]') from public.places p
                        join public.group_members m on m.group_id = p.group_id
                       where p.restaurant_id = c.id and p.status = 'Want to try'))), '[]'::jsonb)
    from c
   where c.kind is not null
     and not exists (select 1 from public.closure_alerts a where a.restaurant_id = c.id and a.kind = c.kind)
$$;
revoke execute on function public.closures_to_alert() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.closures_to_alert() to service_role;
  end if;
end $$;
-- in the app: your group's want-to-try places with a closing signal
create or replace function public.last_chance(target_group uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.is_group_member(target_group) then
    coalesce((select jsonb_agg(jsonb_build_object('place_id', p.id, 'kind', k.kind, 'until', k.until))
      from public.places p join public.restaurants r on r.id = p.restaurant_id
      cross join lateral (select
          case when r.business_status = 'CLOSED_PERMANENTLY' then 'closed'
               when r.owner_verified and r.owner_notice ->> 'kind' = 'closed' then 'closing'
               when public.maybe_closed(r.id) is not null then 'maybe' end as kind,
          case when r.owner_verified and r.owner_notice ->> 'kind' = 'closed' then r.owner_notice ->> 'at' end as until) k
     where p.group_id = target_group and p.status = 'Want to try' and k.kind is not null), '[]'::jsonb)
  else '[]'::jsonb end
$$;
revoke execute on function public.last_chance(uuid) from public, anon;
grant execute on function public.last_chance(uuid) to authenticated;

-- ============================================================================================
-- #378 (Round 145): trending. Restaurants that 3+ groups saved or visited in the last 30 days,
-- near a point, busiest first; for owners, how they're doing against the 30 days before; for
-- admins, trending places nobody has claimed yet (worth a hello).
-- ============================================================================================
create or replace function public.trend_counts(since timestamptz, until timestamptz)
returns table (restaurant_id uuid, groups bigint)
language sql stable security definer set search_path = public as $$
  -- Round 151 (Aidan): a group counts if it saved the place in the window, or visited it in the
  -- window and rates it highly (its members average 4 or more, drafts left out)
  select p.restaurant_id, count(distinct p.group_id)
    from public.places p
   where p.restaurant_id is not null
     and (p.created_at >= since and p.created_at < until
          or (exists (select 1 from public.place_visits v where v.place_id = p.id
                       and v.visited_on >= since::date and v.visited_on < until::date)
              and (select avg(coalesce(r.points, r.score * 20)) from public.place_ratings r
                    where r.place_id = p.id and not coalesce(r.draft, false)) >= 80))
   group by 1
$$;
revoke execute on function public.trend_counts(timestamptz, timestamptz) from public, anon, authenticated;

create or replace function public.trending_near(lat double precision, lng double precision, km double precision default 5)
returns jsonb language sql stable security definer set search_path = public as $$
  -- Round 151: within the person's own range (up to 25 km), at most 2 per area (about 1.5 km
  -- squares) so one busy strip doesn't fill the list, 8 in all
  with near as (
    select r.id, r.name, r.cuisine, r.formatted_address, r.latitude, r.longitude, t.groups,
           6371 * 2 * asin(sqrt(power(sin(radians(r.latitude - lat) / 2), 2)
             + cos(radians(lat)) * cos(radians(r.latitude)) * power(sin(radians(r.longitude - lng) / 2), 2))) as km_away,
           floor(r.latitude / 0.0135)::text || ':' || floor(r.longitude / 0.0185)::text as area
      from public.trend_counts(now() - interval '30 days', now()) t
      join public.restaurants r on r.id = t.restaurant_id
     where t.groups >= 3 and r.latitude is not null
       and coalesce(r.business_status, 'OPERATIONAL') <> 'CLOSED_PERMANENTLY'
  ),
  ranked as (
    select *, row_number() over (partition by area order by groups desc, km_away) as in_area
      from near where km_away <= least(greatest(km, 0.5), 25)
  )
  select coalesce(jsonb_agg(jsonb_build_object('restaurant_id', id, 'name', name, 'cuisine', cuisine,
           'address', formatted_address, 'latitude', latitude, 'longitude', longitude, 'groups', groups,
           'km', round(km_away::numeric, 1)) order by groups desc, km_away), '[]'::jsonb)
    from (select * from ranked where in_area <= 2 order by groups desc, km_away limit 8) x
$$;
revoke execute on function public.trending_near(double precision, double precision, double precision) from public, anon;
grant execute on function public.trending_near(double precision, double precision, double precision) to authenticated;

create or replace function public.restaurant_trend(target uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.manages_restaurant(target) or public.is_crumbs_admin()) then raise exception 'Owners only'; end if;
  return jsonb_build_object(
    'now', coalesce((select groups from public.trend_counts(now() - interval '30 days', now()) where restaurant_id = target), 0),
    'before', coalesce((select groups from public.trend_counts(now() - interval '60 days', now() - interval '30 days') where restaurant_id = target), 0));
end $$;
revoke execute on function public.restaurant_trend(uuid) from public, anon;
grant execute on function public.restaurant_trend(uuid) to authenticated;

create or replace function public.admin_trending_unclaimed()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_crumbs_admin() then raise exception 'Admins only'; end if;
  return (select coalesce(jsonb_agg(row order by (row ->> 'groups')::int desc), '[]'::jsonb) from (
    select jsonb_build_object('restaurant_id', r.id, 'name', r.name, 'address', r.formatted_address,
             'website', r.website, 'phone', r.phone, 'groups', t.groups,
             'before', coalesce(b.groups, 0)) as row
      from public.trend_counts(now() - interval '30 days', now()) t
      join public.restaurants r on r.id = t.restaurant_id
      left join public.trend_counts(now() - interval '60 days', now() - interval '30 days') b on b.restaurant_id = t.restaurant_id
     where t.groups >= 3
       and not exists (select 1 from public.restaurant_managers m where m.restaurant_id = r.id)
     order by t.groups desc limit 30) x);
end $$;
revoke execute on function public.admin_trending_unclaimed() from public, anon;
grant execute on function public.admin_trending_unclaimed() to authenticated;

-- ============================================================================================
-- #376 (Round 145): an owner's rating over time: the average by quarter for the last two years,
-- once 3+ groups rated in that quarter.
-- ============================================================================================
create or replace function public.owner_rating_trend(target uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.manages_restaurant(target) or public.is_crumbs_admin()) then raise exception 'Owners only'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('quarter', q, 'rating', rating, 'groups', groups) order by q), '[]'::jsonb)
    from (select to_char(date_trunc('quarter', r.updated_at), 'YYYY-"Q"Q') as q,
                 round(avg(coalesce(r.points, r.score * 20)) / 20.0, 2) as rating,
                 count(distinct pl.group_id) as groups
            from public.place_ratings r join public.places pl on pl.id = r.place_id
           where pl.restaurant_id = target and not coalesce(r.draft, false)
             and r.updated_at > date_trunc('quarter', now()) - interval '21 months'
           group by 1 having count(distinct pl.group_id) >= 3) x);
end $$;
revoke execute on function public.owner_rating_trend(uuid) from public, anon;
grant execute on function public.owner_rating_trend(uuid) to authenticated;

-- ============================================================================================
-- #383 (Round 146): events (live music, trivia, a tasting) with a date and time. Shown on the
-- page until they start; groups can turn one into a plan.
-- ============================================================================================
alter table public.restaurant_posts add column if not exists event_at timestamptz;
alter table public.restaurant_posts drop constraint if exists restaurant_posts_kind_check;
alter table public.restaurant_posts add constraint restaurant_posts_kind_check
  check (kind in ('news', 'special', 'limited', 'closure', 'photo_request', 'event'));
alter table public.restaurant_posts drop constraint if exists restaurant_posts_event_ok;
alter table public.restaurant_posts add constraint restaurant_posts_event_ok
  check (kind <> 'event' or event_at is not null);

-- ============================================================================================
-- #386 (Round 147): bringing another group to Crumbs. A group made from someone's "Bring a
-- group" link is linked to theirs; once the new group logs its first visit, both groups can use
-- the Connected badge.
-- ============================================================================================
create table if not exists public.group_referrals (
  new_group uuid primary key references public.groups(id) on delete cascade,
  from_group uuid not null references public.groups(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (new_group <> from_group)
);
alter table public.group_referrals enable row level security;
drop policy if exists group_referrals_read on public.group_referrals;
create policy group_referrals_read on public.group_referrals for select to authenticated
  using (public.is_group_member(new_group) or public.is_group_member(from_group));
create or replace function public.record_group_referral(from_group uuid, new_group uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if not exists (select 1 from public.groups g where g.id = new_group and g.created_by = auth.uid()
                   and g.created_at > now() - interval '7 days' and not coalesce(g.is_personal, false)) then return false; end if;
  if not exists (select 1 from public.groups g where g.id = from_group) or from_group = new_group then return false; end if;
  if public.is_group_member(from_group) then return false; end if;
  insert into public.group_referrals (new_group, from_group) values (new_group, from_group) on conflict do nothing;
  return true;
end $$;
revoke execute on function public.record_group_referral(uuid, uuid) from public, anon;
grant execute on function public.record_group_referral(uuid, uuid) to authenticated;
-- the groups this one brought (that logged a visit) and the one that brought it
create or replace function public.group_connections(target uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.is_group_member(target) then jsonb_build_object(
    'brought', (select count(*) from public.group_referrals r where r.from_group = target
                  and exists (select 1 from public.places p join public.place_visits v on v.place_id = p.id where p.group_id = r.new_group)),
    'waiting', (select count(*) from public.group_referrals r where r.from_group = target
                  and not exists (select 1 from public.places p join public.place_visits v on v.place_id = p.id where p.group_id = r.new_group)),
    'from', (select g.name from public.group_referrals r join public.groups g on g.id = r.from_group where r.new_group = target),
    'active', exists (select 1 from public.group_referrals r where r.new_group = target
                  and exists (select 1 from public.places p join public.place_visits v on v.place_id = p.id where p.group_id = target)))
  end
$$;
revoke execute on function public.group_connections(uuid) from public, anon;
grant execute on function public.group_connections(uuid) to authenticated;

-- #383 / #282 (Round 146): a page's upcoming events and recent photo requests (verified owners
-- only, like the rest of "From the restaurant"). The main page data leaves these two kinds out.
create or replace function public.restaurant_extras(target uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', po.id, 'title', po.title, 'body', po.body, 'event_at', po.event_at) order by po.event_at)
                 from (select * from public.restaurant_posts po
                        where po.restaurant_id = target and po.kind = 'event' and po.event_at > now() - interval '3 hours'
                        order by po.event_at limit 5) po), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(po.title order by po.created_at desc)
                 from (select * from public.restaurant_posts po
                        where po.restaurant_id = target and po.kind = 'photo_request' and po.created_at > now() - interval '30 days'
                        order by po.created_at desc limit 3) po), '[]'::jsonb))
  where exists (select 1 from public.restaurants r where r.id = target and r.owner_verified)
$$;
revoke execute on function public.restaurant_extras(uuid) from public;
grant execute on function public.restaurant_extras(uuid) to anon, authenticated;

-- #374 (Round 150): new accounts get one "A bit about you" screen (name and birthday) right after
-- signing up; this records that it was shown, so it's asked once.
alter table public.profiles add column if not exists about_asked_at timestamptz;

-- ============================================================================================
-- Round 155 (Nov 29): #387 copy a menu, #398 patio open today, #401 / #396 / #411 order online and
-- the restaurant's own waitlist (links to the systems they already use), #402 pinned FAQ,
-- #403 the restaurant's own photos (the first is the cover). Safe to run more than once.
-- ============================================================================================

-- #387: a copy of a menu has the same days, hours and season, and every dish on it is put on the
-- copy too (dishes are one per name in a restaurant, so the copy shares them: a new price shows on
-- both; taking a dish off the copy leaves the original alone).
create or replace function public.owner_menu_copy(target uuid, from_menu uuid, new_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  main constant uuid := '00000000-0000-0000-0000-000000000000';
  src public.restaurant_menus%rowtype;
  mid uuid;
begin
  if not public.manages_restaurant(target) then raise exception 'Only the restaurant can do this'; end if;
  if from_menu is not null and from_menu <> main then
    select * into src from public.restaurant_menus where id = from_menu and restaurant_id = target;
    if not found then raise exception 'That menu isn''t there any more'; end if;
  end if;
  mid := public.owner_menu_save(target, null, new_name,
    case when src.id is null then null else src.days end, src.start_time, src.end_time,
    coalesce(src.season, 'always'), src.from_date, src.to_date);
  -- every dish whose menus include the source gets the copy as well
  update public.restaurant_dishes d
     set menu_ids = (select array_agg(distinct m) from unnest(eff.menus || mid) m)
    from (
      select d2.id,
             coalesce(nullif(d2.menu_ids, '{}'), array[coalesce(s.menu_id, main)]) as menus
        from public.restaurant_dishes d2
        left join public.restaurant_menu_sections s on s.id = d2.section_id
       where d2.restaurant_id = target
    ) eff
   where d.id = eff.id and coalesce(from_menu, main) = any(eff.menus);
  return mid;
end $$;
revoke execute on function public.owner_menu_copy(uuid, uuid, text) from public, anon;
grant execute on function public.owner_menu_copy(uuid, uuid, text) to authenticated;

-- #387: a category copied to another menu: its dishes go on that menu too (same category there)
create or replace function public.owner_category_copy(section uuid, to_menu uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  main constant uuid := '00000000-0000-0000-0000-000000000000';
  rid uuid; home uuid; n integer;
begin
  select restaurant_id, coalesce(menu_id, main) into rid, home from public.restaurant_menu_sections where id = section;
  if rid is null or not public.manages_restaurant(rid) then raise exception 'Only the restaurant can do this'; end if;
  if to_menu is null or (to_menu <> main and not exists (select 1 from public.restaurant_menus where id = to_menu and restaurant_id = rid)) then
    raise exception 'Pick one of your menus';
  end if;
  if to_menu = home then raise exception 'It''s already on that menu'; end if;
  update public.restaurant_dishes
     set menu_ids = (select array_agg(distinct m) from unnest(coalesce(nullif(menu_ids, '{}'), array[home]) || to_menu) m)
   where section_id = section;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.owner_category_copy(uuid, uuid) from public, anon;
grant execute on function public.owner_category_copy(uuid, uuid) to authenticated;

-- #398: "Patio open today" (it goes by itself at midnight, Toronto time)
alter table public.restaurants add column if not exists patio_on date;
create or replace function public.owner_set_patio(target uuid, open_ boolean)
returns void language plpgsql security definer set search_path = public set timezone = 'America/Toronto' as $$
begin
  if not public.manages_restaurant(target) then raise exception 'Only this restaurant''s team can do this'; end if;
  update public.restaurants set patio_on = case when open_ then current_date end where id = target;
end $$;
revoke execute on function public.owner_set_patio(uuid, boolean) from public, anon;
grant execute on function public.owner_set_patio(uuid, boolean) to authenticated;

-- #401 / #396 / #411: links to the restaurant's own ordering and waitlist (Level 1: no second system)
alter table public.restaurants add column if not exists links jsonb;
create or replace function public.owner_set_links(target uuid, order_links jsonb, waitlist jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  item jsonb;
  clean_orders jsonb := '[]'::jsonb;
  clean_wait jsonb;
  ok_url constant text := '^https://[^[:space:]]{4,}$';
begin
  if not public.manages_restaurant(target) then raise exception 'Only this restaurant''s team can do this'; end if;
  if order_links is not null and jsonb_typeof(order_links) <> 'array' then raise exception 'Those links aren''t right'; end if;
  if jsonb_array_length(coalesce(order_links, '[]'::jsonb)) > 5 then raise exception 'Up to 5 ordering links'; end if;
  for item in select * from jsonb_array_elements(coalesce(order_links, '[]'::jsonb)) loop
    if coalesce(item->>'kind', '') not in ('ubereats', 'doordash', 'skip', 'own', 'other') then raise exception 'Pick where the link goes'; end if;
    if coalesce(item->>'url', '') !~ ok_url or char_length(item->>'url') > 300 then raise exception 'Links start with https://'; end if;
    clean_orders := clean_orders || jsonb_build_array(jsonb_build_object('kind', item->>'kind', 'url', item->>'url'));
  end loop;
  if waitlist is not null and jsonb_typeof(waitlist) = 'object' then
    if coalesce(waitlist->>'kind', '') not in ('yelp', 'opentable', 'resy', 'waitwhile', 'tock', 'sevenrooms', 'other') then
      raise exception 'Pick which waitlist you use';
    end if;
    if coalesce(waitlist->>'url', '') !~ ok_url or char_length(waitlist->>'url') > 300 then raise exception 'Links start with https://'; end if;
    clean_wait := jsonb_build_object('kind', waitlist->>'kind', 'url', waitlist->>'url');
  end if;
  update public.restaurants
     set links = nullif(jsonb_strip_nulls(jsonb_build_object(
           'order', case when jsonb_array_length(clean_orders) > 0 then clean_orders end,
           'waitlist', clean_wait)), '{}'::jsonb)
   where id = target;
  return (select links from public.restaurants where id = target);
end $$;
revoke execute on function public.owner_set_links(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.owner_set_links(uuid, jsonb, jsonb) to authenticated;

-- #403: the restaurant's own photos, in the owner's order; the first is the cover
alter table public.restaurants add column if not exists gallery text[];
create or replace function public.owner_set_gallery(target uuid, paths text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.manages_restaurant(target) then raise exception 'Only this restaurant''s team can do this'; end if;
  if cardinality(coalesce(paths, '{}')) > 8 then raise exception 'Up to 8 photos'; end if;
  -- only photos filed under this restaurant (where the owner's uploads go)
  if exists (select 1 from unnest(coalesce(paths, '{}')) p where p !~ ('^' || target::text || '/[A-Za-z0-9._/-]{1,200}$')) then
    raise exception 'That photo isn''t this restaurant''s';
  end if;
  update public.restaurants set gallery = nullif(paths, '{}') where id = target;
end $$;
revoke execute on function public.owner_set_gallery(uuid, text[]) from public, anon;
grant execute on function public.owner_set_gallery(uuid, text[]) to authenticated;

-- what's going on at a place right now, for its page (the public page too): the live wait, the
-- patio, the owner's links and photos. Only from verified restaurants, like "From the restaurant".
create or replace function public.restaurant_now(target uuid)
returns jsonb language sql stable security definer set search_path = public set timezone = 'America/Toronto' as $$
  select jsonb_build_object(
    'wait', case when r.wait_until > now() then jsonb_build_object('status', r.wait_status, 'until', r.wait_until) end,
    'patio', coalesce(r.owner_verified and r.patio_on = current_date, false),
    'links', case when r.owner_verified then r.links end,
    'gallery', case when r.owner_verified then to_jsonb(coalesce(r.gallery, '{}')) else '[]'::jsonb end)
  from public.restaurants r where r.id = target
$$;
revoke execute on function public.restaurant_now(uuid) from public;
grant execute on function public.restaurant_now(uuid) to anon, authenticated;

-- #402: answered questions the owner pins show first, as the place's FAQ
alter table public.restaurant_questions add column if not exists pinned boolean not null default false;
create or replace function public.owner_pin_question(question uuid, pin boolean)
returns void language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  select restaurant_id into rid from public.restaurant_questions where id = question;
  if rid is null or not public.manages_restaurant(rid) then raise exception 'Only this restaurant''s team can do this'; end if;
  if pin then
    if not exists (select 1 from public.restaurant_answers a where a.question_id = question and a.by_owner) then
      raise exception 'Answer it first, then pin it';
    end if;
    if (select count(*) from public.restaurant_questions where restaurant_id = rid and pinned and id <> question) >= 8 then
      raise exception 'Up to 8 pinned questions';
    end if;
  end if;
  update public.restaurant_questions set pinned = pin where id = question;
end $$;
revoke execute on function public.owner_pin_question(uuid, boolean) from public, anon;
grant execute on function public.owner_pin_question(uuid, boolean) to authenticated;

-- ============================================================================================
-- Round 156 (Nov 29): "of the day", coming soon, the New label, allergens, members' photos.
-- #389: a dish switched on in an "Of the day" category shows today (or until switched off when the
-- category keeps its picks). #393: coming soon, and who asked to be told. #391: the allergens the
-- restaurant has checked (null = not checked; {} = checked, none of the 12).
alter table public.restaurant_dishes add column if not exists daily_on date;
alter table public.restaurant_dishes add column if not exists coming_soon boolean not null default false;
alter table public.restaurant_dishes add column if not exists allergens text[];
alter table public.restaurant_dishes drop constraint if exists restaurant_dishes_allergens_ok;
alter table public.restaurant_dishes add constraint restaurant_dishes_allergens_ok check (
  allergens is null or allergens <@ array['Peanuts', 'Tree nuts', 'Sesame', 'Milk', 'Eggs', 'Fish', 'Shellfish',
                                          'Soy', 'Wheat', 'Gluten', 'Mustard', 'Sulphites']);

create or replace function public.owner_dish_daily(target_dish uuid, on_ boolean)
returns date language plpgsql security definer set search_path = public as $$
declare rid uuid; today date := (now() at time zone 'America/Toronto')::date;
begin
  select restaurant_id into rid from public.restaurant_dishes where id = target_dish;
  if rid is null or not public.manages_restaurant(rid) then raise exception 'Only the restaurant can do this'; end if;
  update public.restaurant_dishes set daily_on = case when on_ then today end where id = target_dish;
  return case when on_ then today end;
end $$;
revoke execute on function public.owner_dish_daily(uuid, boolean) from public, anon;
grant execute on function public.owner_dish_daily(uuid, boolean) to authenticated;

-- Coming soon and allergens. Returns true when the dish just came off "coming soon" (the app then
-- tells whoever asked).
create or replace function public.owner_dish_more(target_dish uuid, coming boolean, dish_allergens text[])
returns boolean language plpgsql security definer set search_path = public as $$
declare rid uuid; was boolean;
begin
  select restaurant_id, coming_soon into rid, was from public.restaurant_dishes where id = target_dish;
  if rid is null or not public.manages_restaurant(rid) then raise exception 'Only the restaurant can do this'; end if;
  if dish_allergens is not null and not dish_allergens <@ array['Peanuts', 'Tree nuts', 'Sesame', 'Milk', 'Eggs', 'Fish',
       'Shellfish', 'Soy', 'Wheat', 'Gluten', 'Mustard', 'Sulphites'] then
    raise exception 'That isn''t one of the allergens';
  end if;
  update public.restaurant_dishes
     set coming_soon = coalesce(coming, coming_soon),
         allergens = (select array_agg(distinct a order by a) from unnest(dish_allergens) a),
         owner_ok = true
   where id = target_dish;
  -- array_agg of nothing is null: keep "checked, none" as an empty list
  if dish_allergens is not null and cardinality(dish_allergens) = 0 then
    update public.restaurant_dishes set allergens = '{}' where id = target_dish;
  end if;
  return was and coming is false;
end $$;
revoke execute on function public.owner_dish_more(uuid, boolean, text[]) from public, anon;
grant execute on function public.owner_dish_more(uuid, boolean, text[]) to authenticated;

-- "Tell me when it's on": one row per person per coming-soon dish, gone once they're told.
create table if not exists public.dish_watches (
  dish_id uuid not null references public.restaurant_dishes(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (dish_id, user_id)
);
alter table public.dish_watches enable row level security;
drop policy if exists dish_watches_own on public.dish_watches;
create policy dish_watches_own on public.dish_watches for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.watch_dish(dish uuid, on_ boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if on_ then
    if not exists (select 1 from public.restaurant_dishes where id = dish and coming_soon and not hidden) then
      raise exception 'That dish isn''t coming soon';
    end if;
    insert into public.dish_watches (dish_id, user_id) values (dish, auth.uid()) on conflict do nothing;
  else
    delete from public.dish_watches where dish_id = dish and user_id = auth.uid();
  end if;
  return on_;
end $$;
revoke execute on function public.watch_dish(uuid, boolean) from public, anon;
grant execute on function public.watch_dish(uuid, boolean) to authenticated;

-- The server (after the owner launches the dish): who asked, then forget them.
create or replace function public.dish_watchers_take(dish uuid)
returns uuid[] language plpgsql security definer set search_path = public as $$
declare people uuid[];
begin
  if exists (select 1 from public.restaurant_dishes where id = dish and coming_soon) then return '{}'; end if;
  with gone as (delete from public.dish_watches where dish_id = dish returning user_id)
  select coalesce(array_agg(user_id), '{}') into people from gone;
  return people;
end $$;
revoke execute on function public.dish_watchers_take(uuid) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.dish_watchers_take(uuid) to service_role;
  end if;
end $$;

-- #395: the restaurant asks to use a member's photo of a dish. Only people who logged that dish
-- there with a photo are asked; the restaurant sees a photo only after its member says yes.
create table if not exists public.menu_photo_asks (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  dish_id uuid not null unique references public.restaurant_dishes(id) on delete cascade,
  asked_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  notified_at timestamptz,
  done_at timestamptz
);
create table if not exists public.menu_photo_answers (
  ask_id uuid not null references public.menu_photo_asks(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  yes boolean not null,
  created_at timestamptz not null default now(),
  primary key (ask_id, user_id)
);
alter table public.menu_photo_asks enable row level security;
alter table public.menu_photo_answers enable row level security;
drop policy if exists menu_photo_asks_team on public.menu_photo_asks;
create policy menu_photo_asks_team on public.menu_photo_asks for select to authenticated using (public.manages_restaurant(restaurant_id));

-- the photos this person logged of the ask's dish, at a place linked to the restaurant
create or replace function public.menu_photo_matches(ask uuid, person uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct d.photo_path), '{}')
    from public.menu_photo_asks a
    join public.restaurant_dishes rd on rd.id = a.dish_id
    join public.places p on p.restaurant_id = a.restaurant_id
    join public.dishes d on d.place_id = p.id
   where a.id = ask and d.created_by = person and d.photo_path is not null
     and public.dish_key(d.name) = rd.name_key
$$;
revoke execute on function public.menu_photo_matches(uuid, uuid) from public, anon, authenticated;

create or replace function public.owner_ask_menu_photo(target_dish uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rid uuid; k text; aid uuid; people integer;
begin
  select restaurant_id, name_key into rid, k from public.restaurant_dishes where id = target_dish;
  if rid is null or not public.manages_restaurant(rid) then raise exception 'Only the restaurant can do this'; end if;
  insert into public.menu_photo_asks (restaurant_id, dish_id) values (rid, target_dish)
  on conflict (dish_id) do update set done_at = null,
    notified_at = case when menu_photo_asks.done_at is not null then null else menu_photo_asks.notified_at end,
    created_at = case when menu_photo_asks.done_at is not null then now() else menu_photo_asks.created_at end
  returning id into aid;
  select count(distinct d.created_by) into people
    from public.places p join public.dishes d on d.place_id = p.id
   where p.restaurant_id = rid and d.photo_path is not null and d.created_by is not null and public.dish_key(d.name) = k
     and not exists (select 1 from public.menu_photo_answers x where x.ask_id = aid and x.user_id = d.created_by);
  return jsonb_build_object('id', aid, 'people', people);
end $$;
revoke execute on function public.owner_ask_menu_photo(uuid) from public, anon;
grant execute on function public.owner_ask_menu_photo(uuid) to authenticated;

-- The server: who to tell about an ask (once).
create or replace function public.menu_photo_people(ask uuid)
returns uuid[] language plpgsql security definer set search_path = public as $$
declare rid uuid; k text; people uuid[];
begin
  update public.menu_photo_asks set notified_at = now()
   where id = ask and notified_at is null and done_at is null
  returning restaurant_id, (select name_key from public.restaurant_dishes where id = dish_id) into rid, k;
  if rid is null then return '{}'; end if;
  select coalesce(array_agg(distinct d.created_by), '{}') into people
    from public.places p join public.dishes d on d.place_id = p.id
   where p.restaurant_id = rid and d.photo_path is not null and d.created_by is not null and public.dish_key(d.name) = k
     and not exists (select 1 from public.menu_photo_answers x where x.ask_id = ask and x.user_id = d.created_by);
  return people;
end $$;
revoke execute on function public.menu_photo_people(uuid) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.menu_photo_people(uuid) to service_role;
  end if;
end $$;

-- What a member is being asked (last 30 days, not answered, still open, and they have a photo).
create or replace function public.my_menu_photo_asks()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'restaurant', r.name, 'dish', rd.name,
                                               'photos', to_jsonb(m.photos[1:4])) order by a.created_at desc), '[]'::jsonb)
    from public.menu_photo_asks a
    join public.restaurants r on r.id = a.restaurant_id
    join public.restaurant_dishes rd on rd.id = a.dish_id
    cross join lateral (select public.menu_photo_matches(a.id, auth.uid()) as photos) m
   where auth.uid() is not null and a.done_at is null and a.created_at > now() - interval '30 days'
     and cardinality(m.photos) > 0
     and not exists (select 1 from public.menu_photo_answers x where x.ask_id = a.id and x.user_id = auth.uid())
$$;
revoke execute on function public.my_menu_photo_asks() from public, anon;
grant execute on function public.my_menu_photo_asks() to authenticated;

create or replace function public.answer_menu_photo_ask(ask uuid, yes boolean, photo text)
returns boolean language plpgsql security definer set search_path = public as $$
declare a public.menu_photo_asks;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into a from public.menu_photo_asks where id = ask;
  if a.id is null then raise exception 'That request has gone'; end if;
  if yes then
    if a.done_at is not null then raise exception 'They already have a photo of it. Thank you!'; end if;
    if photo is null or not (photo = any (public.menu_photo_matches(ask, auth.uid()))) then
      raise exception 'That isn''t one of your photos of this dish';
    end if;
    update public.restaurant_dishes set photo_path = photo where id = a.dish_id;
    update public.menu_photo_asks set done_at = now() where id = ask;
  end if;
  insert into public.menu_photo_answers (ask_id, user_id, yes) values (ask, auth.uid(), yes)
  on conflict (ask_id, user_id) do update set yes = excluded.yes;
  return yes;
end $$;
revoke execute on function public.answer_menu_photo_ask(uuid, boolean, text) from public, anon;
grant execute on function public.answer_menu_photo_ask(uuid, boolean, text) to authenticated;

-- owner_dish_look again: a dish can keep a photo a member gave (it isn't in the restaurant's folder)
create or replace function public.owner_dish_look(target_dish uuid, section uuid, size_prices numeric[],
                                                  dish_badges text[], dish_diet text[], dish_swatch text, local text,
                                                  dish_spice integer, pairs text, photo text, dish_menus uuid[] default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare rid uuid; had text;
begin
  select restaurant_id, photo_path into rid, had from public.restaurant_dishes where id = target_dish;
  if rid is null or not public.manages_restaurant(rid) then raise exception 'Only the restaurant can do this'; end if;
  if section is not null and not exists (select 1 from public.restaurant_menu_sections where id = section and restaurant_id = rid) then
    raise exception 'That category isn''t on this menu';
  end if;
  if photo is not null and photo is distinct from had and not (photo like rid::text || '/%' or photo like 'r2:' || rid::text || '/%') then
    raise exception 'That photo isn''t one of this restaurant''s photos';
  end if;
  if dish_diet is not null and not dish_diet <@ array['Vegetarian', 'Vegan', 'Gluten-free', 'Dairy-free', 'Halal'] then
    raise exception 'That isn''t one of the diet labels';
  end if;
  if dish_menus is not null and exists (select 1 from unnest(dish_menus) m
                                         where m <> '00000000-0000-0000-0000-000000000000'::uuid
                                           and not exists (select 1 from public.restaurant_menus x where x.id = m and x.restaurant_id = rid)) then
    raise exception 'That menu isn''t this restaurant''s';
  end if;
  if size_prices is not null and cardinality(size_prices) = 1 then size_prices := null; end if;
  update public.restaurant_dishes
     set section_id = section,
         prices = size_prices,
         price = case when size_prices is not null then size_prices[1] else price end,
         badges = nullif(dish_badges, '{}'),
         dietary = coalesce(dish_diet, dietary),
         swatch = nullif(btrim(coalesce(dish_swatch, '')), ''),
         name_local = nullif(btrim(coalesce(local, '')), ''),
         spice = nullif(dish_spice, 0),
         pairs_with = nullif(btrim(coalesce(pairs, '')), ''),
         photo_path = photo,
         menu_ids = (select nullif(array_agg(distinct m), '{}') from unnest(dish_menus) m),
         menu_name = null,
         owner_ok = true, hidden = false
   where id = target_dish;
  update public.restaurant_managers set last_active_at = now() where restaurant_id = rid and user_id = auth.uid();
  return true;
end $$;
revoke execute on function public.owner_dish_look(uuid, uuid, numeric[], text[], text[], text, text, integer, text, text, uuid[]) from public, anon;
grant execute on function public.owner_dish_look(uuid, uuid, numeric[], text[], text[], text, text, integer, text, text, uuid[]) to authenticated;


-- ============================================================================================
-- Round 157 (Nov 29): scheduled changes, TV menus.
-- #390: a change the owner sets for a date: a dish's new price, a dish leaving the menu, a
-- coming-soon dish going on, or every price up or down by a percent. Done on the morning of that
-- day (the daily job, ~9 am Toronto) or sooner when the owner opens their tools.
create table if not exists public.restaurant_changes (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  dish_id uuid references public.restaurant_dishes(id) on delete cascade,
  kind text not null check (kind in ('price', 'leave', 'launch', 'percent')),
  amount numeric(10,2),
  on_date date not null,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  constraint restaurant_changes_ok check (
    (kind = 'price' and dish_id is not null and amount >= 0 and amount < 10000)
    or (kind in ('leave', 'launch') and dish_id is not null and amount is null)
    or (kind = 'percent' and dish_id is null and amount between -50 and 100 and amount <> 0))
);
create index if not exists restaurant_changes_due_idx on public.restaurant_changes (on_date) where done_at is null;
alter table public.restaurant_changes enable row level security;
drop policy if exists restaurant_changes_team on public.restaurant_changes;
create policy restaurant_changes_team on public.restaurant_changes for select to authenticated using (public.manages_restaurant(restaurant_id));

create or replace function public.owner_schedule_change(target uuid, change_kind text, dish uuid, change_amount numeric, day date)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid; d public.restaurant_dishes;
begin
  if not public.manages_restaurant(target) then raise exception 'Only the restaurant can do this'; end if;
  if day is null or day <= (now() at time zone 'America/Toronto')::date then raise exception 'Pick a day after today'; end if;
  if day > (now() at time zone 'America/Toronto')::date + 366 then raise exception 'Pick a day within a year'; end if;
  if (select count(*) from public.restaurant_changes where restaurant_id = target and done_at is null) >= 50 then
    raise exception 'Up to 50 changes waiting at a time';
  end if;
  if change_kind <> 'percent' then
    select * into d from public.restaurant_dishes where id = dish and restaurant_id = target;
    if d.id is null then raise exception 'That dish isn''t on this menu'; end if;
    if change_kind = 'launch' and not d.coming_soon then raise exception 'That dish isn''t coming soon'; end if;
    if change_kind = 'price' and d.prices is not null then raise exception 'That dish has a price for each size: change it on the day'; end if;
  end if;
  insert into public.restaurant_changes (restaurant_id, dish_id, kind, amount, on_date)
  values (target, case when change_kind = 'percent' then null else dish end, change_kind,
          case when change_kind in ('price', 'percent') then change_amount end, day)
  returning id into cid;
  return cid;
end $$;
revoke execute on function public.owner_schedule_change(uuid, text, uuid, numeric, date) from public, anon;
grant execute on function public.owner_schedule_change(uuid, text, uuid, numeric, date) to authenticated;

create or replace function public.owner_unschedule_change(change uuid)
returns void language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  select restaurant_id into rid from public.restaurant_changes where id = change and done_at is null;
  if rid is null or not public.manages_restaurant(rid) then raise exception 'Only the restaurant can do this'; end if;
  delete from public.restaurant_changes where id = change;
end $$;
revoke execute on function public.owner_unschedule_change(uuid) from public, anon;
grant execute on function public.owner_unschedule_change(uuid) to authenticated;

-- Does what's due (for one restaurant, or all). Returns the dishes that just went on, so whoever
-- asked to be told can be.
create or replace function public.apply_changes_for(target uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.restaurant_changes; launched jsonb := '[]'::jsonb; touched uuid[] := '{}'; rid uuid;
  today date := (now() at time zone 'America/Toronto')::date;
begin
  for c in select * from public.restaurant_changes
            where done_at is null and on_date <= today and (target is null or restaurant_id = target)
            order by on_date, created_at for update skip locked loop
    if c.kind = 'price' then
      update public.restaurant_dishes set price = c.amount, price_set_at = now(), price_checked_at = now(), owner_ok = true
       where id = c.dish_id and prices is null;
    elsif c.kind = 'leave' then
      delete from public.restaurant_dishes where id = c.dish_id;
    elsif c.kind = 'launch' then
      update public.restaurant_dishes set coming_soon = false where id = c.dish_id and coming_soon;
      if found then
        launched := launched || jsonb_build_object('dish', c.dish_id, 'restaurant', c.restaurant_id);
      end if;
    elsif c.kind = 'percent' then
      update public.restaurant_dishes
         set price = case when price is not null then least(9999.99, round(price * (1 + c.amount / 100), 2)) end,
             prices = case when prices is not null then
               (select array_agg(least(9999.99, round(x * (1 + c.amount / 100), 2)) order by n) from unnest(prices) with ordinality u(x, n)) end,
             price_set_at = now(), price_checked_at = now()
       where restaurant_id = c.restaurant_id and not hidden;
    end if;
    update public.restaurant_changes set done_at = now() where id = c.id;
    touched := touched || c.restaurant_id;
  end loop;
  foreach rid in array coalesce((select array_agg(distinct x) from unnest(touched) x), '{}') loop
    perform public.refresh_menu_price(rid);
  end loop;
  return launched;
end $$;
revoke execute on function public.apply_changes_for(uuid) from public, anon, authenticated;

create or replace function public.owner_apply_due(target uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.manages_restaurant(target) then raise exception 'Only the restaurant can do this'; end if;
  return public.apply_changes_for(target);
end $$;
revoke execute on function public.owner_apply_due(uuid) from public, anon;
grant execute on function public.owner_apply_due(uuid) to authenticated;

create or replace function public.apply_due_changes()
returns jsonb language sql security definer set search_path = public as $$
  select public.apply_changes_for(null)
$$;
revoke execute on function public.apply_due_changes() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.apply_due_changes() to service_role;
  end if;
end $$;

-- #392: a menu can be a TV menu: shown full screen on a TV from its own link, never in the list
-- diners pick from.
alter table public.restaurant_menus add column if not exists format text not null default 'table';
alter table public.restaurant_menus drop constraint if exists restaurant_menus_format_ok;
alter table public.restaurant_menus add constraint restaurant_menus_format_ok check (format in ('table', 'tv'));
create or replace function public.owner_set_menu_format(menu uuid, fmt text)
returns void language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  select restaurant_id into rid from public.restaurant_menus where id = menu;
  if rid is null or not public.manages_restaurant(rid) then raise exception 'Only the restaurant can do this'; end if;
  if fmt not in ('table', 'tv') then raise exception 'That isn''t a menu format'; end if;
  update public.restaurant_menus set format = fmt where id = menu;
end $$;
revoke execute on function public.owner_set_menu_format(uuid, text) from public, anon;
grant execute on function public.owner_set_menu_format(uuid, text) to authenticated;

-- The table menu also gets today's picks, coming soon, allergens and when a dish was added (Round 156),
-- and each menu's format (Round 157).
create or replace function public.restaurant_menu_bits(target uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'menu_design', case when r.owner_verified then r.menu_design end,
    'menus', case when r.owner_verified then
        (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'days', to_jsonb(m.days),
                                                      'start', to_char(m.start_time, 'HH24:MI'), 'end', to_char(m.end_time, 'HH24:MI'),
                                                      'season', m.season, 'from', m.from_date, 'to', m.to_date, 'format', m.format)
                                   order by m.position, m.created_at), '[]'::jsonb)
           from public.restaurant_menus m where m.restaurant_id = target) else '[]'::jsonb end,
    'menu_sections', case when r.owner_verified then
        (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'name_local', s.name_local,
                                                      'menu_name', s.menu_name, 'menu_id', s.menu_id, 'display', s.display)
                                   order by s.position, s.created_at), '[]'::jsonb)
           from public.restaurant_menu_sections s where s.restaurant_id = target) else '[]'::jsonb end,
    'menu_items', case when r.owner_verified then
        (select coalesce(jsonb_agg(jsonb_build_object(
                  'id', d.id, 'name', d.name, 'section', d.section_id, 'position', d.position, 'prices', to_jsonb(d.prices),
                  'sold_out_on', d.sold_out_on, 'badges', to_jsonb(d.badges), 'swatch', d.swatch, 'name_local', d.name_local,
                  'spice', d.spice, 'pairs_with', d.pairs_with, 'photo_path', d.photo_path, 'dietary', to_jsonb(d.dietary),
                  'menu_ids', to_jsonb(d.menu_ids), 'daily_on', d.daily_on, 'coming_soon', d.coming_soon,
                  'allergens', to_jsonb(d.allergens), 'added', (d.created_at at time zone 'America/Toronto')::date)
                order by d.position nulls last, d.name), '[]'::jsonb)
           from public.restaurant_dishes d
          where d.restaurant_id = target and not d.hidden
            and (d.section_id is not null or d.position is not null or d.prices is not null or d.sold_out_on is not null
                 or d.badges is not null or d.swatch is not null or d.name_local is not null or d.spice is not null
                 or d.pairs_with is not null or d.photo_path is not null or d.menu_ids is not null
                 or d.daily_on is not null or d.coming_soon or d.allergens is not null
                 or d.created_at > now() - interval '31 days')) else '[]'::jsonb end)
    from public.restaurants r where r.id = target
$$;
revoke execute on function public.restaurant_menu_bits(uuid) from public, anon, authenticated;

select public.crumbs_local_days();
insert into public.crumbs_migrations (name) values ('20261206_round124') on conflict (name) do nothing;
