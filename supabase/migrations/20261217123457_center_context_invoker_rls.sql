-- Applied to Supabase project fecigiwjtbtabnsfsdym as migration 20261217123457.
-- Expose only the current employee's own center assignment through RLS.
alter table tmh_test_center_plan.center_accounts enable row level security;
alter table tmh_test_center_plan.centers enable row level security;

drop policy if exists center_accounts_select_self on tmh_test_center_plan.center_accounts;
create policy center_accounts_select_self
on tmh_test_center_plan.center_accounts
for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists centers_select_assigned on tmh_test_center_plan.centers;
create policy centers_select_assigned
on tmh_test_center_plan.centers
for select to authenticated
using (
  exists (
    select 1
    from tmh_test_center_plan.center_accounts as ca
    where ca.center_id = centers.id
      and ca.user_id = (select auth.uid())
  )
);

revoke all on table tmh_test_center_plan.center_accounts from anon, authenticated;
revoke all on table tmh_test_center_plan.centers from anon, authenticated;
grant usage on schema tmh_test_center_plan to authenticated;
grant select (user_id, center_id) on table tmh_test_center_plan.center_accounts to authenticated;
grant select (id, name) on table tmh_test_center_plan.centers to authenticated;

create or replace function public.current_user_auth_context()
returns table (
  user_id uuid,
  display_name text,
  role text,
  center_id integer,
  center_name text
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select p.id, p.display_name, p.role, ca.center_id, c.name
  from public.profiles as p
  left join tmh_test_center_plan.center_accounts as ca on ca.user_id = p.id
  left join tmh_test_center_plan.centers as c on c.id = ca.center_id
  where p.id = (select auth.uid());
$function$;

revoke all on function public.current_user_auth_context() from public, anon;
grant execute on function public.current_user_auth_context() to authenticated;
comment on function public.current_user_auth_context() is
  'Returns the authenticated user profile and assigned center; profile, center-account and center rows are restricted by RLS.';
