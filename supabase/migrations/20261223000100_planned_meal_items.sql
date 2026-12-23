begin;

-- Additive migration: existing plans are unchanged and default to no items.
alter table public.scheduled_plans
  add column meal_items jsonb not null default '[]'::jsonb;

-- Validate the bounded snapshot format without accessing any other tables.
create function public.apollo_valid_planned_meal_items(items jsonb)
returns boolean language plpgsql immutable set search_path = ''
as $$
declare
  item jsonb;
  nutrient text;
begin
  if jsonb_typeof(items) is distinct from 'array' then return false; end if;
  if jsonb_array_length(items) > 50 then return false; end if;
  for item in select value from jsonb_array_elements(items) loop
    if jsonb_typeof(item) is distinct from 'object' then return false; end if;
    if item - array['source','name','serving','quantity','calories','protein','carbs','fat'] <> '{}'::jsonb then return false; end if;
    if jsonb_typeof(item->'source') is distinct from 'string'
       or item->>'source' not in ('recipe','history') then return false; end if;
    if jsonb_typeof(item->'name') is distinct from 'string'
       or char_length(btrim(item->>'name')) not between 1 and 200 then return false; end if;
    if jsonb_typeof(item->'serving') is distinct from 'string'
       or char_length(item->>'serving') > 200 then return false; end if;
    if jsonb_typeof(item->'quantity') is distinct from 'number' then return false; end if;
    if (item->>'quantity')::numeric not between 0.25 and 100 then return false; end if;
    foreach nutrient in array array['calories','protein','carbs','fat'] loop
      if jsonb_typeof(item->nutrient) is distinct from 'number' then return false; end if;
      if (item->>nutrient)::numeric not between 0 and 1000000 then return false; end if;
    end loop;
  end loop;
  return true;
end;
$$;

alter table public.scheduled_plans add constraint scheduled_plans_meal_items_valid
  check (public.apollo_valid_planned_meal_items(meal_items)
    and (kind in ('Breakfast','Lunch','Dinner','Snacks') or meal_items = '[]'::jsonb));

-- The existing ownership and confirmed-age policies remain in force.
-- Teen accounts can still schedule meals, but cannot save/access nutrition snapshots.
create policy "Apollo adult planned nutrition" on public.scheduled_plans
as restrictive for all to public
using (meal_items = '[]'::jsonb or (select public.apollo_age_band()) = 'adult')
with check (meal_items = '[]'::jsonb or (select public.apollo_age_band()) = 'adult');

notify pgrst, 'reload schema';
commit;
