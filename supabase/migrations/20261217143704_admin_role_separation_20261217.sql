-- Separate the OOGO administrator from the developer role.
-- Admins can oversee all centers and progress, while developer-only
-- configuration and maintenance functions remain protected by is_developer().

create or replace function tmh_test_center_plan.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
    and public.is_auth_session_active_for_user(
      nullif((select auth.jwt() ->> 'session_id'), '')::uuid,
      (select auth.uid())
    );
$function$;

revoke all on function tmh_test_center_plan.is_admin() from public, anon;
grant execute on function tmh_test_center_plan.is_admin() to authenticated;
comment on function tmh_test_center_plan.is_admin() is
  'True only for an authenticated admin profile with a currently active Supabase session.';

drop policy if exists center_accounts_select_self on tmh_test_center_plan.center_accounts;
create policy center_accounts_select_self
on tmh_test_center_plan.center_accounts
for select to authenticated
using (
  user_id = (select auth.uid())
  or (select tmh_test_center_plan.is_admin())
);

drop policy if exists centers_select_assigned on tmh_test_center_plan.centers;
create policy centers_select_assigned
on tmh_test_center_plan.centers
for select to authenticated
using (
  (select tmh_test_center_plan.is_admin())
  or exists (
    select 1
    from tmh_test_center_plan.center_accounts as ca
    where ca.center_id = centers.id
      and ca.user_id = (select auth.uid())
  )
);

drop policy if exists center_progress_read_developer on public.center_checklist_progress;
drop policy if exists center_progress_read_own on public.center_checklist_progress;
create policy center_progress_read_scoped
on public.center_checklist_progress
for select to authenticated
using (
  owner_id = (select auth.uid())
  or (select tmh_test_center_plan.is_developer())
  or (select tmh_test_center_plan.is_admin())
);

create or replace function tmh_test_center_plan.get_dashboard(
  p_import bigint default null,
  p_before bigint default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare v_id bigint; v_result jsonb;
begin
 if not (tmh_test_center_plan.is_developer() or tmh_test_center_plan.is_admin()) then
   raise exception 'Доступ запрещён';
 end if;
 select coalesce(p_import,max(id)) into v_id from tmh_test_center_plan.imports;
 if p_import is not null and not exists(select 1 from tmh_test_center_plan.imports where id=p_import) then
   raise exception 'Загрузка не найдена';
 end if;
 select jsonb_build_object(
 'mappingRevision',(select coalesce(max(id),0) from tmh_test_center_plan.location_mapping_history),
 'historical',p_import is not null,'selectedImport',v_id,'latestImport',(select max(id) from tmh_test_center_plan.imports),
 'rules',(select coalesce(jsonb_agg(to_jsonb(r) order by code),'[]') from tmh_test_center_plan.rules r),
 'centers',(select coalesce(jsonb_agg(to_jsonb(c) order by name),'[]') from tmh_test_center_plan.centers c),
 'locations',(select coalesce(jsonb_agg(to_jsonb(l) order by name),'[]') from tmh_test_center_plan.locations l),
 'centerAccounts',(select coalesce(jsonb_agg(jsonb_build_object('user_id',ca.user_id,'center_id',ca.center_id,'linked_at',ca.linked_at) order by ca.center_id,ca.user_id),'[]'::jsonb) from tmh_test_center_plan.center_accounts ca),
 'imports',(select coalesce(jsonb_agg(to_jsonb(i) order by id desc),'[]'::jsonb) from (select id,source_date,file_name,sha256,file_size,imported_at,summary from tmh_test_center_plan.imports where p_before is null or id<p_before order by id desc limit 30) i),
 'rows',(select coalesce(jsonb_agg(jsonb_build_object(
 'series',l.series,'number',l.number,'location',p.name,'center',c.name,'depot',o.depot,'repair',o.repair,
 'event',o.event_text,'exit',o.exit_text,'mileage',o.mileage,'present',o.present,'needsReview',o.needs_review,
 'caseId',o.case_id,'eligible',o.eligible_codes,
 'execution',case when p_import is not null then '[]'::jsonb else
  (select coalesce(jsonb_agg(jsonb_build_object('code',a.code,'id',a.id,'title',r.title,'state',
   case when not o.present or o.needs_review or rc.status<>'active' or p.center_id is null or
    (s.owner_id is not null and not exists(select 1 from tmh_test_center_plan.center_accounts m where m.user_id=s.owner_id and m.center_id=p.center_id))
   then jsonb_build_object('status','review') else tmh_test_center_plan.assignment_execution(a.id,s.owner_id,p.name,o.repair) end) order by r.title),'[]'::jsonb)
   from tmh_test_center_plan.assignments a join tmh_test_center_plan.rules r on r.code=a.code
   join tmh_test_center_plan.repair_cases rc on rc.id=a.case_id
   left join tmh_test_center_plan.assignment_starts s on s.assignment_id=a.id
   where a.case_id=o.case_id and a.code=any(o.eligible_codes)) end,
 'tasks',(select coalesce(jsonb_agg(t.title order by t.title),'[]') from tmh_test_center_plan.labels t where t.id=any(o.source_labels))
 ) order by l.series,l.number),'[]'::jsonb)
 from tmh_test_center_plan.observations o join tmh_test_center_plan.locomotives l on l.id=o.locomotive_id
 join tmh_test_center_plan.locations p on p.id=o.location_id
 left join tmh_test_center_plan.centers c on c.id=case when p_import is null then p.center_id else o.center_id end
 where o.from_import<=v_id and (o.to_import is null or o.to_import>v_id) and (o.present or o.from_import=v_id))
 ) into v_result;
 return v_result;
end
$function$;

create or replace function tmh_test_center_plan.membership_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
 if not (tmh_test_center_plan.is_developer() or tmh_test_center_plan.is_admin()) then
   raise exception 'Доступ запрещён';
 end if;
 return (
  select coalesce(jsonb_agg(
   jsonb_build_object(
    'centerId',c.id,
    'center',c.name,
    'enabled',r.center_id is not null,
    'accounts',(
     select coalesce(jsonb_agg(
      jsonb_build_object('userId',m.user_id,'displayName',p.display_name,'role',p.role)
      order by p.display_name,m.user_id
     ),'[]'::jsonb)
     from tmh_test_center_plan.center_accounts m
     join public.profiles p on p.id=m.user_id and p.role in ('employee','assistant')
     where m.center_id=c.id
    )
   ) order by c.name
  ),'[]'::jsonb)
  from tmh_test_center_plan.centers c
  left join tmh_test_center_plan.employee_plan_rollout r on r.center_id=c.id
 );
end
$function$;
