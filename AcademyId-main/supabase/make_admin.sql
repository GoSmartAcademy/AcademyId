-- Jadikan 3 akun ini ADMIN Smart Academy.
-- Langkah:
--  1) Buat 3 akun di Supabase: Authentication > Users > Add user
--     (isi email + kata sandi, centang "Auto Confirm User"). Kata sandi diisi di sini, BUKAN di kode.
--  2) Jalankan skrip ini di SQL Editor > Run. Aman dijalankan berulang.

-- Pastikan setiap akun punya baris profil (jaga-jaga kalau akun dibuat sebelum trigger ada)
insert into public.profiles (id, username, name, role, email)
select u.id, split_part(u.email,'@',1),
       case lower(u.email)
         when 'deabunga@student.uns.ac.id'       then 'Dea Bunga Nur Faza'
         when 'alliaramadhani@student.uns.ac.id' then 'Allia Ramadhani'
         when 'zyardaadamma@student.uns.ac.id'   then 'Zyarda Adamma Yaksa'
       end,
       'admin', u.email
from auth.users u
where lower(u.email) in ('deabunga@student.uns.ac.id','alliaramadhani@student.uns.ac.id','zyardaadamma@student.uns.ac.id')
on conflict (id) do nothing;

-- Naikkan role + pastikan aktif
update public.profiles
set role = 'admin', active = true
where id in (select id from auth.users
             where lower(email) in ('deabunga@student.uns.ac.id','alliaramadhani@student.uns.ac.id','zyardaadamma@student.uns.ac.id'));

-- Cek hasilnya (harus muncul 3 baris)
select p.id, u.email, p.name, p.role, p.active
from public.profiles p join auth.users u on u.id = p.id
where p.role = 'admin';
