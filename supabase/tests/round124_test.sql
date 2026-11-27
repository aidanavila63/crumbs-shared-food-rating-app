-- Rounds 124+ (the "all of #310–#347" rounds).
-- Expected refusals: 1
--   1 a signed-in person asks for the visits to nudge (the daily job's list)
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
  got := public.visits_to_rate(date '2031-03-03');
  if jsonb_array_length(got) <> 1 or got->0->>'place' <> 'Hana 124' then raise exception 'visits_to_rate: %', got; end if;
  insert into public.profiles (id, display_name) values ('99999999-0000-0000-0000-000000000124', 'R124') on conflict (id) do nothing;
  update public.profiles set notify = '{"rate": false}' where id = '99999999-0000-0000-0000-000000000124';
  if jsonb_array_length(public.visits_to_rate(date '2031-03-03')) <> 0 then raise exception 'rate switched off still nudged'; end if;
  delete from public.groups where id = g;
end $$;
