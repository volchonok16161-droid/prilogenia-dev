-- Empty Dev checklist storage for the cloud-checklist-progress application.
-- Deliberately creates schema only; no users, filled checklists, photos, or history are imported.
create table if not exists public.checklists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Новый чек-лист',
  equipment_type text not null default '',
  payload jsonb not null default '{}'::jsonb,
  revision bigint not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists checklists_owner_updated_idx
  on public.checklists (owner_id, updated_at desc);
alter table public.checklists enable row level security;
drop policy if exists "checklists_select_owner_or_admin" on public.checklists;
create policy "checklists_select_owner_or_admin"
  on public.checklists for select to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role in ('admin','developer')
    )
  );
drop policy if exists "checklists_insert_owner" on public.checklists;
create policy "checklists_insert_owner"
  on public.checklists for insert to authenticated
  with check (owner_id = (select auth.uid()));
drop policy if exists "checklists_update_owner" on public.checklists;
create policy "checklists_update_owner"
  on public.checklists for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
drop policy if exists "checklists_delete_owner" on public.checklists;
create policy "checklists_delete_owner"
  on public.checklists for delete to authenticated
  using (owner_id = (select auth.uid()));
create or replace function public.enforce_checklist_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.revision := 1;
    new.updated_at := coalesce(new.created_at, pg_catalog.now());
    return new;
  end if;
  if new.owner_id is distinct from old.owner_id then
    raise exception 'checklist owner_id is immutable' using errcode = '42501';
  end if;
  if new.revision is distinct from old.revision + 1 then
    raise exception 'checklist revision must increase by exactly one' using errcode = '22023';
  end if;
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;
drop trigger if exists checklists_revision_guard on public.checklists;
create trigger checklists_revision_guard
before insert or update on public.checklists
for each row execute function public.enforce_checklist_revision();
