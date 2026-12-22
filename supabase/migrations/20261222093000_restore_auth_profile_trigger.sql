-- Ensure every Supabase Auth user gets the server-controlled application profile.
-- The handler maps known developer/admin emails and existing center auth_email values.
do $$
begin
  if not exists (
    select 1
    from pg_trigger t
    join pg_class c on c.oid=t.tgrelid
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='auth'
      and c.relname='users'
      and t.tgname='on_auth_user_created'
      and not t.tgisinternal
  ) then
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute function private.handle_new_auth_user();
  end if;
end
$$;
