create or replace function public.tmh_test_center_plan_membership_overview()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare result jsonb;
begin
  if not coalesce(private.is_admin_or_developer(), false) then
    raise exception 'Недостаточно прав для просмотра списка ГЦ' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'centerId', c.id,
      'center', c.name,
      'center_name', c.name,
      'enabled', c.is_active,
      'accounts', coalesce((
        select jsonb_agg(jsonb_build_object(
          'userId', p.id,
          'displayName', coalesce(p.display_name, p.role),
          'role', p.role
        ) order by p.created_at)
        from public.profiles p where p.center_id = c.id
      ), '[]'::jsonb)
    ) order by c.name
  ), '[]'::jsonb) into result from public.centers c;
  return result;
end;
$$;
revoke all on function public.tmh_test_center_plan_membership_overview() from public, anon;
grant execute on function public.tmh_test_center_plan_membership_overview() to authenticated;
