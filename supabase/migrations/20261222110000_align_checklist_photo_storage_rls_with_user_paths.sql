drop policy if exists checklist_photos_read_scoped on storage.objects;
drop policy if exists checklist_photos_insert_scoped on storage.objects;
drop policy if exists checklist_photos_update_scoped on storage.objects;
drop policy if exists checklist_photos_delete_scoped on storage.objects;

create policy checklist_photos_read_scoped
on storage.objects for select to authenticated
using (
  bucket_id = 'checklist-photos'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select private.is_admin_or_developer())
    or exists (
      select 1
      from public.checklist_records r
      where r.id::text = (storage.foldername(name))[2]
        and r.center_id = (select private.current_center_id())
    )
  )
);

create policy checklist_photos_insert_scoped
on storage.objects for insert to authenticated
with check (
  bucket_id = 'checklist-photos'
  and (
    (select private.is_admin_or_developer())
    or (
      (storage.foldername(name))[1] = (select auth.uid())::text
      and exists (
        select 1
        from public.checklist_records r
        where r.id::text = (storage.foldername(name))[2]
          and r.owner_id = (select auth.uid())
          and r.center_id = (select private.current_center_id())
      )
    )
  )
);

create policy checklist_photos_update_scoped
on storage.objects for update to authenticated
using (
  bucket_id = 'checklist-photos'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select private.is_admin_or_developer())
    or exists (
      select 1
      from public.checklist_records r
      where r.id::text = (storage.foldername(name))[2]
        and r.center_id = (select private.current_center_id())
    )
  )
)
with check (
  bucket_id = 'checklist-photos'
  and (
    (select private.is_admin_or_developer())
    or (
      (storage.foldername(name))[1] = (select auth.uid())::text
      and exists (
        select 1
        from public.checklist_records r
        where r.id::text = (storage.foldername(name))[2]
          and r.owner_id = (select auth.uid())
          and r.center_id = (select private.current_center_id())
      )
    )
  )
);

create policy checklist_photos_delete_scoped
on storage.objects for delete to authenticated
using (
  bucket_id = 'checklist-photos'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select private.is_admin_or_developer())
    or exists (
      select 1
      from public.checklist_records r
      where r.id::text = (storage.foldername(name))[2]
        and r.center_id = (select private.current_center_id())
    )
  )
);
