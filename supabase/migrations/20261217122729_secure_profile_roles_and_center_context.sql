-- Applied to Supabase project fecigiwjtbtabnsfsdym as migration 20261217122729.
drop policy if exists profiles_update_self on public.profiles;
revoke update on table public.profiles from anon, authenticated;

create or replace function public.current_user_auth_context()
returns table (user_id uuid, display_name text, role text, center_id integer, center_name text)
language sql stable security definer set search_path = ''
as $function$
  select p.id, p.display_name, p.role, ca.center_id, c.name
  from public.profiles p
  left join tmh_test_center_plan.center_accounts ca on ca.user_id = p.id
  left join tmh_test_center_plan.centers c on c.id = ca.center_id
  where p.id = (select auth.uid());
$function$;

revoke all on function public.current_user_auth_context() from public, anon;
grant execute on function public.current_user_auth_context() to authenticated;
comment on function public.current_user_auth_context() is
  'Returns the authenticated user profile and assigned center only for auth.uid(); used by the GitHub Pages login flow.';
