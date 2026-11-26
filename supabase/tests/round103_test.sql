-- Round 103: menus with their own times (Brunch on weekends, Summer patio every year).
-- Expected refusals: 7
--   1 a member who isn't the owner adds a menu
--   2 a one-time season that ends before it starts
--   3 a day of the week that doesn't exist
--   4 a start time with no end time
--   5 a category put on another restaurant's menu
--   6 a dish put on another restaurant's menu
--   7 a member removes the owner's menu
\set own '99999999-0000-0000-0000-000000000031'
\set mem '99999999-0000-0000-0000-000000000032'
\set r '99999999-0000-0000-0000-0000000003e1'
\set r2 '99999999-0000-0000-0000-0000000003e2'
insert into auth.users (id, email) values (:'own', 'o103@example.com'), (:'mem', 'm103@example.com') on conflict do nothing;
delete from restaurants where id in (:'r', :'r2');
insert into restaurants (id, source_key, name, owner_verified) values (:'r', 'osm:103e1', 'r103 Diner', true), (:'r2', 'osm:103e2', 'r103 Other', true);
insert into restaurant_managers (restaurant_id, user_id) values (:'r', :'own'), (:'r2', :'mem') on conflict do nothing;
insert into restaurant_dishes (id, restaurant_id, name, name_key, price, course) values
  ('99999999-0000-0000-0000-0000000003d1', :'r', 'Pancakes', 'pancakes', 12, 'main'),
  ('99999999-0000-0000-0000-0000000003d2', :'r', 'Lemonade', 'lemonade', 5, 'drink');
insert into restaurant_menus (id, restaurant_id, name) values ('99999999-0000-0000-0000-0000000003a9', :'r2', 'Their menu');

begin; set local role authenticated; set local request.jwt.claim.sub = :'mem';
select public.owner_menu_save(:'r', null, 'Brunch', null, null, null, 'always', null, null);  -- [refusal 1]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'own';
select public.owner_menu_save(:'r', null, 'Holiday tasting', null, null, null, 'once', '2026-12-20', '2026-12-01');  -- [refusal 2]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'own';
select public.owner_menu_save(:'r', null, 'Brunch', array[6, 7]::smallint[], null, null, 'always', null, null);  -- [refusal 3]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'own';
select public.owner_menu_save(:'r', null, 'Brunch', null, '09:00', null, 'always', null, null);  -- [refusal 4]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'own';
select public.owner_menu_section_save(:'r', null, 'Brunch plates', null, '99999999-0000-0000-0000-0000000003a9', '{}');  -- [refusal 5]
rollback;
begin; set local role authenticated; set local request.jwt.claim.sub = :'own';
select public.owner_dish_look('99999999-0000-0000-0000-0000000003d1', null, null, null, null, null, null, null, null, null,
                              array['99999999-0000-0000-0000-0000000003a9']::uuid[]);  -- [refusal 6]
rollback;

-- The owner adds Brunch (Sat & Sun mornings) and Summer patio (every year), puts a category on
-- Brunch and lemonade on the patio menu too.
begin; set local role authenticated; set local request.jwt.claim.sub = :'own';
select public.owner_menu_save(:'r', null, ' Brunch ', array[6, 0, 6]::smallint[], '09:00', '14:00', 'always', '2026-01-01', '2026-02-01') is not null as brunch;
select public.owner_menu_save(:'r', null, 'Summer patio', null, null, null, 'yearly', '2026-06-01', '2026-09-15') is not null as patio;
select public.owner_menu_section_save(:'r', null, 'Brunch plates', null,
                                      (select id from restaurant_menus where restaurant_id = :'r' and name = 'Brunch'), '{"effect": "list"}') is not null as cat;
select public.owner_dish_look('99999999-0000-0000-0000-0000000003d2', null, null, null, null, null, null, null, null, null,
                              array['00000000-0000-0000-0000-000000000000'::uuid, (select id from restaurant_menus where restaurant_id = :'r' and name = 'Summer patio')]);
commit;

begin; set local role authenticated; set local request.jwt.claim.sub = :'mem';
select public.owner_menu_remove((select id from restaurant_menus where restaurant_id = :'r' and name = 'Brunch'));  -- [refusal 7]
rollback;

-- Days kept in order without repeats; dates dropped for an always-on menu; both menus on the page.
select 1 / (case when (select days from restaurant_menus where restaurant_id = :'r' and name = 'Brunch') = array[0, 6]::smallint[]
                  and (select from_date from restaurant_menus where restaurant_id = :'r' and name = 'Brunch') is null
                  and jsonb_array_length(public.restaurant_menu_bits(:'r') -> 'menus') = 2
                  and (select count(*) from jsonb_array_elements(public.restaurant_menu_bits(:'r') -> 'menu_items') m
                        where m ->> 'name' = 'Lemonade' and jsonb_array_length(m -> 'menu_ids') = 2) = 1
                 then 1 else 0 end) as menus_saved;

-- Removing the patio menu takes lemonade off it, and the Brunch category back to the main menu when Brunch goes.
begin; set local role authenticated; set local request.jwt.claim.sub = :'own';
select public.owner_menu_remove((select id from restaurant_menus where restaurant_id = :'r' and name = 'Summer patio'));
select public.owner_menu_remove((select id from restaurant_menus where restaurant_id = :'r' and name = 'Brunch'));
commit;
select 1 / (case when (select menu_ids from restaurant_dishes where id = '99999999-0000-0000-0000-0000000003d2') = array['00000000-0000-0000-0000-000000000000']::uuid[]
                  and (select menu_id from restaurant_menu_sections where restaurant_id = :'r' and name = 'Brunch plates') is null
                 then 1 else 0 end) as removed_cleanly;
