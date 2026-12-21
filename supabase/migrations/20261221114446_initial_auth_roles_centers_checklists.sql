create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.centers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  login_slug text not null unique,
  auth_email text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint centers_name_not_blank check (length(btrim(name)) > 0),
  constraint centers_login_slug_not_blank check (length(btrim(login_slug)) > 0),
  constraint centers_auth_email_not_blank check (length(btrim(auth_email)) > 0)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('developer', 'admin', 'employee', 'assistant')),
  center_id uuid references public.centers(id) on delete restrict,
  display_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_role_center_consistency check (
    (role in ('employee', 'assistant') and center_id is not null)
    or (role in ('developer', 'admin') and center_id is null)
  )
);
create index profiles_center_id_idx on public.profiles(center_id);

create table public.center_checklist_progress (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  center_id uuid not null references public.centers(id) on delete restrict,
  mode text,
  series text,
  loco_number text,
  percent integer not null default 0 check (percent between 0 and 100),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index center_checklist_progress_center_updated_idx
  on public.center_checklist_progress(center_id, updated_at desc);
create index center_checklist_progress_owner_updated_idx
  on public.center_checklist_progress(owner_id, updated_at desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function private.current_role()
returns text language sql stable security definer set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = (select auth.uid()) and p.is_active = true limit 1
$$;

create or replace function private.current_center_id()
returns uuid language sql stable security definer set search_path = ''
as $$
  select p.center_id from public.profiles p
  where p.id = (select auth.uid()) and p.is_active = true limit 1
$$;

create or replace function private.is_admin_or_developer()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(private.current_role() in ('admin', 'developer'), false) $$;

create or replace function private.is_developer()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(private.current_role() = 'developer', false) $$;

revoke all on function private.current_role() from public, anon;
revoke all on function private.current_center_id() from public, anon;
revoke all on function private.is_admin_or_developer() from public, anon;
revoke all on function private.is_developer() from public, anon;
grant execute on function private.current_role() to authenticated;
grant execute on function private.current_center_id() to authenticated;
grant execute on function private.is_admin_or_developer() to authenticated;
grant execute on function private.is_developer() to authenticated;

create or replace function private.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_role text; v_center_id uuid;
begin
  if lower(coalesce(new.email, '')) = 'volchonok16161@gmail.com' then
    v_role := 'developer'; v_center_id := null;
  elsif lower(coalesce(new.email, '')) = 'oogo-baza@accounts.invalid' then
    v_role := 'admin'; v_center_id := null;
  else
    select c.id into v_center_id from public.centers c
    where lower(c.auth_email) = lower(coalesce(new.email, ''))
      and c.is_active = true limit 1;
    if v_center_id is null then return new; end if;
    v_role := 'employee';
  end if;
  insert into public.profiles (id, role, center_id, display_name)
  values (new.id, v_role, v_center_id,
    case when v_role = 'developer' then 'Разработчик'
         when v_role = 'admin' then 'ООГО (База)' else null end)
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function private.handle_new_auth_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_prilogenia_dev on auth.users;
create trigger on_auth_user_created_prilogenia_dev
  after insert on auth.users for each row
  execute function private.handle_new_auth_user();

create or replace function public.current_user_auth_context()
returns table (user_id uuid, role text, center_id uuid, center_name text, display_name text, is_active boolean)
language sql stable security invoker set search_path = ''
as $$
  select p.id, p.role, p.center_id, c.name, p.display_name, p.is_active
  from public.profiles p left join public.centers c on c.id = p.center_id
  where p.id = (select auth.uid()) and p.is_active = true
$$;

create or replace function public.tmh_test_center_plan_membership_overview()
returns jsonb language plpgsql stable security invoker set search_path = ''
as $$
declare result jsonb;
begin
  if not coalesce(private.is_admin_or_developer(), false) then
    raise exception 'Недостаточно прав для просмотра списка ГЦ' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'center', c.name, 'center_name', c.name, 'enabled', c.is_active,
      'accounts', coalesce((
        select jsonb_agg(jsonb_build_object(
          'userId', p.id, 'displayName', coalesce(p.display_name, p.role), 'role', p.role
        ) order by p.created_at)
        from public.profiles p where p.center_id = c.id
      ), '[]'::jsonb)
    ) order by c.name
  ), '[]'::jsonb) into result from public.centers c;
  return result;
end;
$$;

alter table public.centers enable row level security;
alter table public.profiles enable row level security;
alter table public.center_checklist_progress enable row level security;
alter table public.audit_logs enable row level security;

create policy centers_read_scoped on public.centers for select to authenticated
using ((select private.is_admin_or_developer()) or id = (select private.current_center_id()));
create policy centers_admin_insert on public.centers for insert to authenticated
with check ((select private.is_admin_or_developer()));
create policy centers_admin_update on public.centers for update to authenticated
using ((select private.is_admin_or_developer())) with check ((select private.is_admin_or_developer()));
create policy centers_admin_delete on public.centers for delete to authenticated
using ((select private.is_admin_or_developer()));

create policy profiles_read_scoped on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select private.is_admin_or_developer()));

create policy checklist_progress_read_scoped on public.center_checklist_progress for select to authenticated
using (owner_id = (select auth.uid()) or center_id = (select private.current_center_id())
  or (select private.is_admin_or_developer()));
create policy checklist_progress_insert_scoped on public.center_checklist_progress for insert to authenticated
with check ((select private.is_admin_or_developer()) or
  (owner_id = (select auth.uid()) and center_id = (select private.current_center_id())));
create policy checklist_progress_update_scoped on public.center_checklist_progress for update to authenticated
using (owner_id = (select auth.uid()) or (select private.is_admin_or_developer()))
with check ((select private.is_admin_or_developer()) or
  (owner_id = (select auth.uid()) and center_id = (select private.current_center_id())));
create policy checklist_progress_delete_scoped on public.center_checklist_progress for delete to authenticated
using (owner_id = (select auth.uid()) or (select private.is_admin_or_developer()));

create policy audit_logs_read_admin on public.audit_logs for select to authenticated
using ((select private.is_admin_or_developer()));

grant select, insert, update, delete on public.centers to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.center_checklist_progress to authenticated;
grant select on public.audit_logs to authenticated;
grant execute on function public.current_user_auth_context() to authenticated;
grant execute on function public.tmh_test_center_plan_membership_overview() to authenticated;
revoke all on function public.current_user_auth_context() from public, anon;
revoke all on function public.tmh_test_center_plan_membership_overview() from public, anon;
