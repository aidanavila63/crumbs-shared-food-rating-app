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

select public.crumbs_local_days();
insert into public.crumbs_migrations (name) values ('20261206_round124') on conflict (name) do nothing;
