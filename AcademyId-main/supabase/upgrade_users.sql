-- =====================================================================
-- Smart Academy - UPGRADE Manajemen Pengguna
-- Jalankan SEKALI di: Supabase Dashboard > SQL Editor > New query > Run
-- Aman dijalankan ulang (idempotent). Tidak menghapus data apa pun.
-- Menambah: kolom email & status aktif, hapus akun oleh admin, proteksi status.
-- =====================================================================

-- 1. Kolom baru
alter table public.profiles add column if not exists email  text;
alter table public.profiles add column if not exists active boolean not null default true;

-- 2. Isi email profil lama (dipakai tombol "Reset Password")
update public.profiles p set email = u.email
  from auth.users u where u.id = p.id and (p.email is null or p.email = '');

-- 3. Fungsi bantu (akun nonaktif tidak lagi dianggap admin)
create or replace function public.is_admin()
returns boolean language sql security definer stable set search_path = public as $$
  select coalesce((select role = 'admin' and active from public.profiles where id = auth.uid()), false)
$$;
create or replace function public.my_active()
returns boolean language sql security definer stable set search_path = public as $$
  select coalesce((select active from public.profiles where id = auth.uid()), true)
$$;

-- 4. Pengguna tidak boleh mengubah role ATAU status aktif dirinya sendiri
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.my_role() and active = public.my_active());

-- 5. Pendaftar baru otomatis menyimpan email
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, name, role, email)
  values (
    new.id,
    split_part(new.email, '@', 1),
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)),
    'peserta',
    new.email
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- 6. Hak akses: update per kolom (email & created_at tidak bisa diubah dari browser)
revoke update on public.profiles from authenticated;
grant update (username, name, role, av, active) on public.profiles to authenticated;

-- 7. Hapus akun oleh admin (profil/progres/nilai ikut terhapus lewat ON DELETE CASCADE)
create or replace function public.admin_delete_users(ids uuid[])
returns integer language plpgsql security definer set search_path = public, auth as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'Hanya admin yang boleh menghapus pengguna'; end if;
  delete from auth.users where id = any(ids) and id <> auth.uid();
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.admin_delete_users(uuid[]) from public, anon;
grant execute on function public.admin_delete_users(uuid[]) to authenticated;
grant execute on function public.my_active() to anon, authenticated;
