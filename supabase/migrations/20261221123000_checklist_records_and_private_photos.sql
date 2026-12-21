create table if not exists public.checklist_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  center_id uuid not null references public.centers(id) on delete restrict,
  mode text not null,
  title text,
  series text,
  loco_number text,
  status text not null default 'draft' check (status in ('draft','completed','cancelled')),
  percent integer not null default 0 check (percent between 0 and 100),
  payload jsonb not null default '{}'::jsonb,
  photo_paths jsonb not null default '[]'::jsonb,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint checklist_records_photo_paths_array check (jsonb_typeof(photo_paths) = 'array')
);

create index if not exists checklist_records_center_created_idx
  on public.checklist_records(center_id, created_at desc);
create index if not exists checklist_records_owner_updated_idx
  on public.checklist_records(owner_id, updated_at desc);
create index if not exists checklist_records_center_mode_status_idx
  on public.checklist_records(center_id, mode, status, updated_at desc);

alter table public.checklist_records enable row level security;

create policy checklist_records_read_scoped
on public.checklist_records for select to authenticated
using ((select private.is_admin_or_developer())
  or center_id = (select private.current_center_id()));

create policy checklist_records_insert_scoped
on public.checklist_records for insert to authenticated
with check ((select private.is_admin_or_developer())
  or (owner_id = (select auth.uid()) and center_id = (select private.current_center_id())));

create policy checklist_records_update_scoped
on public.checklist_records for update to authenticated
using ((select private.is_admin_or_developer())
  or (owner_id = (select auth.uid()) and center_id = (select private.current_center_id())))
with check ((select private.is_admin_or_developer())
  or (owner_id = (select auth.uid()) and center_id = (select private.current_center_id())));

create policy checklist_records_delete_scoped
on public.checklist_records for delete to authenticated
using ((select private.is_admin_or_developer())
  or (owner_id = (select auth.uid()) and center_id = (select private.current_center_id())));

grant select, insert, update, delete on public.checklist_records to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('checklist-photos', 'checklist-photos', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set public = false, file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg','image/png','image/webp'];

create policy checklist_photos_read_scoped
on storage.objects for select to authenticated
using (bucket_id = 'checklist-photos'
  and ((select private.is_admin_or_developer())
    or (storage.foldername(name))[1] = (select private.current_center_id())::text));

create policy checklist_photos_insert_scoped
on storage.objects for insert to authenticated
with check (bucket_id = 'checklist-photos'
  and ((select private.is_admin_or_developer())
    or (storage.foldername(name))[1] = (select private.current_center_id())::text));

create policy checklist_photos_update_scoped
on storage.objects for update to authenticated
using (bucket_id = 'checklist-photos'
  and ((select private.is_admin_or_developer())
    or (storage.foldername(name))[1] = (select private.current_center_id())::text))
with check (bucket_id = 'checklist-photos'
  and ((select private.is_admin_or_developer())
    or (storage.foldername(name))[1] = (select private.current_center_id())::text));

create policy checklist_photos_delete_scoped
on storage.objects for delete to authenticated
using (bucket_id = 'checklist-photos'
  and ((select private.is_admin_or_developer())
    or (storage.foldername(name))[1] = (select private.current_center_id())::text));
