-- Add optimistic concurrency protection to GC-scoped checklist records.
-- Existing records start at revision 1; ownership and center assignment are immutable.
alter table public.checklist_records
  add column if not exists revision bigint not null default 1;

create index if not exists checklist_records_owner_updated_idx
  on public.checklist_records (owner_id, updated_at desc);

create or replace function private.enforce_checklist_record_revision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.revision := 1;
    new.updated_at := pg_catalog.coalesce(new.updated_at, pg_catalog.now());
    return new;
  end if;

  if new.owner_id is distinct from old.owner_id
     or new.center_id is distinct from old.center_id then
    raise exception 'checklist record ownership and center are immutable'
      using errcode = '42501';
  end if;

  if new.revision is distinct from old.revision + 1 then
    raise exception 'checklist record revision must increase by exactly one'
      using errcode = '22023';
  end if;

  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function private.enforce_checklist_record_revision() from public, anon, authenticated;

drop trigger if exists checklist_records_revision_guard on public.checklist_records;
create trigger checklist_records_revision_guard
before insert or update on public.checklist_records
for each row execute function private.enforce_checklist_record_revision();
