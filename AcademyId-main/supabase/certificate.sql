-- =====================================================================
-- Smart Academy - Sertifikat Program otomatis
-- Jalankan SELURUH file ini di: Supabase Dashboard > SQL Editor > New query > Run
-- Aman dijalankan ulang (idempotent). TIDAK mengubah tabel/kebijakan yang sudah ada;
-- hanya menambah 1 bucket Storage, 1 tabel, 1 sequence, dan 1 fungsi.
-- Prasyarat: supabase/schema.sql sudah pernah dijalankan (butuh fungsi public.is_admin()).
-- =====================================================================

-- ---------- 1. STORAGE: template sertifikat (gambar resolusi tinggi) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('certificate-templates', 'certificate-templates', true, 20971520,
        array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Siapa pun boleh membuka (peserta perlu memuat template). Hanya ADMIN yang boleh unggah/ubah/hapus.
drop policy if exists certtpl_insert on storage.objects;
drop policy if exists certtpl_update on storage.objects;
drop policy if exists certtpl_delete on storage.objects;
create policy certtpl_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'certificate-templates' and public.is_admin());
create policy certtpl_update on storage.objects for update to authenticated
  using (bucket_id = 'certificate-templates' and public.is_admin());
create policy certtpl_delete on storage.objects for delete to authenticated
  using (bucket_id = 'certificate-templates' and public.is_admin());

-- ---------- 2. PENGATURAN SERTIFIKAT ----------
-- Disimpan di tabel public.content yang sudah ada: collection = 'certcfg', id = 'main'
-- (posisi teks, font, warna, syarat kelulusan, URL template). Baca: publik. Tulis: hanya admin.
-- Kebijakan content_read / content_insert / content_update di schema.sql sudah cukup, jadi tidak ada yang perlu dibuat.

-- ---------- 3. SERTIFIKAT TERBIT (nomor unik + tanggal lulus) ----------
create sequence if not exists public.certificate_seq start 1;

create table if not exists public.certificates (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null unique references auth.users(id) on delete cascade,
  cert_no   text not null unique,
  name      text not null default '',
  program   text not null default '',
  issued_at timestamptz not null default now()
);

alter table public.certificates enable row level security;

drop policy if exists certificates_select on public.certificates;
create policy certificates_select on public.certificates for select
  using (user_id = auth.uid() or public.is_admin());
-- Tidak ada policy insert/update/delete: penerbitan HANYA lewat fungsi issue_certificate() di bawah.

-- Terbitkan (atau ambil kembali) sertifikat milik pengguna yang sedang login.
-- Idempoten: satu peserta = satu nomor; tanggal lulus = saat pertama kali sertifikat dibuka.
create or replace function public.issue_certificate(p_name text default '', p_program text default '')
returns table (cert_no text, issued_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  pname text;
begin
  if uid is null then raise exception 'Harus login'; end if;
  select coalesce(nullif(name, ''), nullif(p_name, ''), 'Peserta') into pname from public.profiles where id = uid;
  insert into public.certificates (user_id, cert_no, name, program)
  values (uid,
          'SA-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.certificate_seq')::text, 5, '0'),
          coalesce(pname, nullif(p_name, ''), 'Peserta'),
          coalesce(p_program, ''))
  on conflict (user_id) do nothing;
  return query select c.cert_no, c.issued_at from public.certificates c where c.user_id = uid;
end $$;

revoke all on function public.issue_certificate(text, text) from public, anon;
grant execute on function public.issue_certificate(text, text) to authenticated;

-- ---------- 4. IZIN AKSES TABEL (GRANT) ----------
grant select on public.certificates to authenticated;
