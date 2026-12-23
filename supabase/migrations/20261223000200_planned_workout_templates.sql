begin;

-- Link to the user's current template. Deletion unlinks but keeps the plan.
alter table public.scheduled_plans
  add column workout_template_id uuid
  references public.workout_templates(id) on delete set null;

alter table public.scheduled_plans
  add constraint scheduled_plans_strength_template_only
  check (workout_template_id is null or kind = 'strength');

create index scheduled_plans_workout_template_idx
  on public.scheduled_plans(workout_template_id)
  where workout_template_id is not null;

-- Preserve the existing schedule ownership and age restrictions, and require
-- that a linked template belongs to the authenticated schedule owner.
create policy "Apollo own planned workout template" on public.scheduled_plans
as restrictive for all to public
using (true)
with check (
  workout_template_id is null or exists (
    select 1 from public.workout_templates t
    where t.id = scheduled_plans.workout_template_id
      and t.user_id = (select auth.uid())
  )
);

notify pgrst, 'reload schema';
commit;
