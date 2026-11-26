-- Round 103 (Nov 25): owner tools redesign — menus with their own times.
-- An owner can add menus besides the main one (Brunch, Summer patio, Holiday tasting), each with
-- days, hours and a season that repeats every year or runs once. A category belongs to one menu
-- (none = the main menu); a dish follows its category unless the owner puts it on chosen menus.
-- Round 97's menu names (restaurant_dishes.menu_name, restaurant_menu_sections.menu_name) become
-- menus here, so nothing an owner set up disappears. Safe to run twice.

create table if not exists public.restaurant_menus (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  position integer not null default 0,
  days smallint[] check (days is null or (days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[] and cardinality(days) between 1 and 7)),
  start_time time,
  end_time time,
  season text not null default 'always' check (season in ('always', 'yearly', 'once')),
  from_date date,
  to_date date,
  created_at timestamptz not null default now(),
  constraint restaurant_menus_hours_ok check ((start_time is null) = (end_time is null) and (start_time is null or start_time <> end_time)),
  constraint restaurant_menus_season_ok check (
    (season = 'always' and from_date is null and to_date is null)
    or (season = 'yearly' and from_date is not null and to_date is not null)
    or (season = 'once' and from_date is not null and to_date is not null and from_date <= to_date))
);
create index if not exists restaurant_menus_restaurant on public.restaurant_menus (restaurant_id, position);
create unique index if not exists restaurant_menus_name on public.restaurant_menus (restaurant_id, lower(name));
alter table public.restaurant_menus enable row level security;
drop policy if exists "restaurant menus readable" on public.restaurant_menus;
create policy "restaurant menus readable" on public.restaurant_menus for select to authenticated using (true);

alter table public.restaurant_menu_sections add column if not exists menu_id uuid references public.restaurant_menus(id) on delete set null;
alter table public.restaurant_dishes add column if not exists menu_ids uuid[];

-- Round 97's named menus become real menus (always on, as before).
insert into public.restaurant_menus (restaurant_id, name, position)
select restaurant_id, name, (row_number() over (partition by restaurant_id order by name))::integer
  from (select distinct restaurant_id, btrim(menu_name) as name from public.restaurant_dishes where nullif(btrim(menu_name), '') is not null
        union select distinct restaurant_id, btrim(menu_name) from public.restaurant_menu_sections where nullif(btrim(menu_name), '') is not null) n
 where not exists (select 1 from public.restaurant_menus m where m.restaurant_id = n.restaurant_id and lower(m.name) = lower(n.name));
update public.restaurant_menu_sections s set menu_id = m.id
  from public.restaurant_menus m
 where s.menu_id is null and nullif(btrim(s.menu_name), '') is not null and m.restaurant_id = s.restaurant_id and lower(m.name) = lower(btrim(s.menu_name));
update public.restaurant_dishes d set menu_ids = array[m.id]
  from public.restaurant_menus m
 where d.menu_ids is null and nullif(btrim(d.menu_name), '') is not null and m.restaurant_id = d.restaurant_id and lower(m.name) = lower(btrim(d.menu_name));

-- Add or change a menu. Returns its id. Up to 12 besides the main menu.
create or replace function public.owner_menu_save(target uuid, menu uuid, m_name text, m_days smallint[], m_start time, m_end time,
                                                  m_season text, m_from date, m_to date)
returns uuid language plpgsql security definer set search_path = public as $$
declare mid uuid; n integer; nm text := left(btrim(coalesce(m_name, '')), 30);
begin
  if not public.manages_restaurant(target) then raise exception 'Only the restaurant can do this'; end if;
  if nm = '' then raise exception 'Give the menu a name'; end if;
  if lower(nm) in ('main', 'main menu') then raise exception 'Your main menu is already there'; end if;
  if m_days is not null and (cardinality(m_days) = 0 or not m_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]) then
    raise exception 'Those days aren''t right';
  end if;
  if (m_start is null) <> (m_end is null) or (m_start is not null and m_start = m_end) then
    raise exception 'Give the menu a start and an end time';
  end if;
  if coalesce(m_season, 'always') not in ('always', 'yearly', 'once')
     or (m_season in ('yearly', 'once') and (m_from is null or m_to is null))
     or (m_season = 'once' and m_from > m_to) then
    raise exception 'Those season dates aren''t right';
  end if;
  if exists (select 1 from public.restaurant_menus where restaurant_id = target and lower(name) = lower(nm) and id is distinct from menu) then
    raise exception 'You already have a menu called %', nm;
  end if;
  if menu is null then
    select count(*) into n from public.restaurant_menus where restaurant_id = target;
    if n >= 12 then raise exception 'That''s the most menus a restaurant can have (12)'; end if;
    insert into public.restaurant_menus (restaurant_id, name, position, days, start_time, end_time, season, from_date, to_date)
    values (target, nm, n + 1, (select array_agg(distinct d order by d) from unnest(m_days) d), m_start, m_end, coalesce(m_season, 'always'),
            case when coalesce(m_season, 'always') <> 'always' then m_from end, case when coalesce(m_season, 'always') <> 'always' then m_to end)
    returning id into mid;
  else
    update public.restaurant_menus
       set name = nm, days = (select array_agg(distinct d order by d) from unnest(m_days) d), start_time = m_start, end_time = m_end,
           season = coalesce(m_season, 'always'),
           from_date = case when coalesce(m_season, 'always') <> 'always' then m_from end,
           to_date = case when coalesce(m_season, 'always') <> 'always' then m_to end
     where id = menu and restaurant_id = target
    returning id into mid;
    if mid is null then raise exception 'That menu isn''t this restaurant''s'; end if;
  end if;
  update public.restaurant_managers set last_active_at = now() where restaurant_id = target and user_id = auth.uid();
  return mid;
end $$;
revoke execute on function public.owner_menu_save(uuid, uuid, text, smallint[], time, time, text, date, date) from public, anon;
grant execute on function public.owner_menu_save(uuid, uuid, text, smallint[], time, time, text, date, date) to authenticated;

-- Remove a menu: its categories go back to the main menu, and dishes put on it come off it.
create or replace function public.owner_menu_remove(menu uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  select restaurant_id into rid from public.restaurant_menus where id = menu;
  if rid is null or not public.manages_restaurant(rid) then raise exception 'Only the restaurant can do this'; end if;
  update public.restaurant_dishes set menu_ids = nullif(array_remove(menu_ids, menu), '{}') where restaurant_id = rid and menu = any(menu_ids);
  delete from public.restaurant_menus where id = menu;
  return true;
end $$;
revoke execute on function public.owner_menu_remove(uuid) from public, anon;
grant execute on function public.owner_menu_remove(uuid) to authenticated;

-- A category now names its menu by id (Round 99's took a menu name).
drop function if exists public.owner_menu_section_save(uuid, uuid, text, text, text, jsonb);
create or replace function public.owner_menu_section_save(target uuid, section uuid, sec_name text,
                                                         sec_local text, sec_menu uuid, disp jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid; n integer;
begin
  if not public.manages_restaurant(target) then raise exception 'Only the restaurant can do this'; end if;
  if btrim(coalesce(sec_name, '')) = '' then raise exception 'Give the category a name'; end if;
  if disp is not null and (jsonb_typeof(disp) <> 'object' or pg_column_size(disp) >= 2000) then
    raise exception 'Those category settings aren''t right';
  end if;
  if sec_menu is not null and not exists (select 1 from public.restaurant_menus where id = sec_menu and restaurant_id = target) then
    raise exception 'That menu isn''t this restaurant''s';
  end if;
  if section is null then
    select count(*) into n from public.restaurant_menu_sections where restaurant_id = target;
    if n >= 40 then raise exception 'That''s the most categories a menu can have (40)'; end if;
    insert into public.restaurant_menu_sections (restaurant_id, name, name_local, menu_id, display, position)
    values (target, left(btrim(sec_name), 40), nullif(left(btrim(coalesce(sec_local, '')), 40), ''),
            sec_menu, coalesce(disp, '{}'::jsonb), n)
    returning id into sid;
  else
    update public.restaurant_menu_sections
       set name = left(btrim(sec_name), 40), name_local = nullif(left(btrim(coalesce(sec_local, '')), 40), ''),
           menu_id = sec_menu, menu_name = null, display = coalesce(disp, display)
     where id = section and restaurant_id = target
    returning id into sid;
    if sid is null then raise exception 'That category isn''t on this menu'; end if;
  end if;
  update public.restaurant_managers set last_active_at = now() where restaurant_id = target and user_id = auth.uid();
  return sid;
end $$;
revoke execute on function public.owner_menu_section_save(uuid, uuid, text, text, uuid, jsonb) from public, anon;
grant execute on function public.owner_menu_section_save(uuid, uuid, text, text, uuid, jsonb) to authenticated;

-- A dish can be put on chosen menus (none = wherever its category is; the all-zero id = the main menu).
drop function if exists public.owner_dish_look(uuid, uuid, numeric[], text[], text[], text, text, integer, text, text);
create or replace function public.owner_dish_look(target_dish uuid, section uuid, size_prices numeric[],
                                                  dish_badges text[], dish_diet text[], dish_swatch text, local text,
                                                  dish_spice integer, pairs text, photo text, dish_menus uuid[] default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  select restaurant_id into rid from public.restaurant_dishes where id = target_dish;
  if rid is null or not public.manages_restaurant(rid) then raise exception 'Only the restaurant can do this'; end if;
  if section is not null and not exists (select 1 from public.restaurant_menu_sections where id = section and restaurant_id = rid) then
    raise exception 'That category isn''t on this menu';
  end if;
  if photo is not null and not (photo like rid::text || '/%' or photo like 'r2:' || rid::text || '/%') then
    raise exception 'That photo isn''t one of this restaurant''s photos';
  end if;
  if dish_diet is not null and not dish_diet <@ array['Vegetarian', 'Vegan', 'Gluten-free', 'Dairy-free', 'Halal'] then
    raise exception 'That isn''t one of the diet labels';
  end if;
  -- the all-zero id stands for the main menu (it has no row)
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
         -- the menus above replace Round 97's single menu name
         menu_name = null,
         owner_ok = true, hidden = false
   where id = target_dish;
  update public.restaurant_managers set last_active_at = now() where restaurant_id = rid and user_id = auth.uid();
  return true;
end $$;
revoke execute on function public.owner_dish_look(uuid, uuid, numeric[], text[], text[], text, text, integer, text, text, uuid[]) from public, anon;
grant execute on function public.owner_dish_look(uuid, uuid, numeric[], text[], text[], text, text, integer, text, text, uuid[]) to authenticated;

-- The table menu also gets the menus, each category's menu and each dish's chosen menus.
create or replace function public.restaurant_menu_bits(target uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'menu_design', case when r.owner_verified then r.menu_design end,
    'menus', case when r.owner_verified then
        (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'days', to_jsonb(m.days),
                                                      'start', to_char(m.start_time, 'HH24:MI'), 'end', to_char(m.end_time, 'HH24:MI'),
                                                      'season', m.season, 'from', m.from_date, 'to', m.to_date)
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
                  'menu_ids', to_jsonb(d.menu_ids))
                order by d.position nulls last, d.name), '[]'::jsonb)
           from public.restaurant_dishes d
          where d.restaurant_id = target and not d.hidden
            and (d.section_id is not null or d.position is not null or d.prices is not null or d.sold_out_on is not null
                 or d.badges is not null or d.swatch is not null or d.name_local is not null or d.spice is not null
                 or d.pairs_with is not null or d.photo_path is not null or d.menu_ids is not null)) else '[]'::jsonb end)
    from public.restaurants r where r.id = target
$$;
revoke execute on function public.restaurant_menu_bits(uuid) from public, anon, authenticated;

select public.crumbs_local_days();
insert into public.crumbs_migrations (name) values ('20261205_round103') on conflict (name) do nothing;
