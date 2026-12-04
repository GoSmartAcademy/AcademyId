# Smart Academy

LMS digitalisasi bisnis dengan maskot rubah, modul bergaya buku terbuka, game XP/badge, dan sertifikat program.
Frontend statis (satu `index.html`) yang bisa di-hosting di **GitHub Pages**, dengan backend **Supabase**
(login, database, penyimpanan gambar/PDF).

> Tanpa konfigurasi Supabase, aplikasi tetap jalan dalam **mode demo lokal** (data di browser, akun demo
> peserta/trainer). Mode ini hanya untuk mencoba tampilan, bukan untuk dipakai publik.

## Struktur file dan tujuannya

```
smart-academy/
├── index.html              halaman utama (memuat css dan js di bawah)
├── css/
│   └── style.css           seluruh tampilan
├── js/
│   ├── config.js           ISI URL + anon key Supabase di sini
│   ├── supabase.js         login, sinkron data, upload ke Supabase
│   ├── users.js            halaman Manajemen Pengguna (statistik, cari/filter, aksi massal, detail, ekspor)
│   ├── pdfview.js          penampil PDF di buku + zona upload PDF untuk admin
│   └── app.js              logika aplikasi (halaman, admin, kuis, sertifikat)
├── assets/img/             maskot, logo, dan background sirkuit
├── supabase/
│   ├── schema.sql          tabel + keamanan (WAJIB dijalankan)
│   ├── seed.sql            data awal M1-M6 (opsional)
│   ├── make_admin.sql      menjadikan satu akun sebagai admin
│   └── upgrade_users.sql   UPGRADE Manajemen Pengguna untuk database yang sudah berjalan
├── .nojekyll
├── .gitignore
└── README.md
```

| Yang di-upload ke | File |
|---|---|
| **GitHub** (seluruh folder) | `index.html`, `css/`, `js/`, `assets/`, `supabase/`, `README.md`, `.nojekyll`, `.gitignore` |
| **Supabase** (dijalankan di SQL Editor, bukan di-upload) | isi `supabase/schema.sql`, lalu `seed.sql`, lalu `make_admin.sql` |

Supabase tidak menyimpan file situs. Situs (HTML/CSS/JS) di-hosting GitHub Pages; Supabase hanya jadi
database, login, dan penyimpanan gambar/PDF yang diunggah admin.

## Upgrade Manajemen Pengguna (jika database Supabase sudah berjalan)

1. Supabase > **SQL Editor > New query**, tempel seluruh isi `supabase/upgrade_users.sql`, klik **Run** (sekali saja, aman diulang).
   Ini menambah kolom `email` dan `active` (status Aktif/Nonaktif) di tabel `profiles`, fungsi hapus akun oleh admin,
   dan proteksi agar pengguna tidak bisa mengaktifkan ulang akunnya sendiri.
2. Upload ke GitHub (timpa yang lama): `index.html`, `css/style.css`, `js/app.js`, `js/supabase.js`, dan file baru `js/users.js`.
3. Buka situs, tekan **Ctrl+F5**. Fitur baru ada di Dashboard > **Pengguna**.

Catatan: *Reset Password* mengirim email tautan reset ke pengguna (Supabase tidak mengizinkan admin mengatur sandi orang lain
dari browser). *Nonaktifkan Akun* memblokir login; sesi yang sedang aktif baru berhenti saat pengguna login ulang.
Pemasangan baru (database kosong) cukup menjalankan `supabase/schema.sql`, karena sudah memuat semua perubahan ini.

## Materi PDF (halaman Pelatihan)

- **Admin/pengelola:** Dashboard > **Materi** > *Tambah*. Isi *Judul bab*, pilih *Tipe materi* = **pdf**, lalu klik/seret file `.pdf`
  (pratinjau muncul langsung). Klik **Simpan**; bab otomatis masuk ke **Daftar Isi** kursus yang dipilih.
- **Peserta:** PDF tampil di halaman kanan buku dengan kontrol halaman, zoom, sesuaikan lebar, dan layar penuh
  (keyboard: panah kiri/kanan, tanda + dan -). Tombol *Sebelumnya* dan *Tandai* tetap di bawah.
- Penampil memakai PDF.js dari CDN jsDelivr (dimuat hanya saat ada PDF). Jika CDN tidak terjangkau, otomatis
  memakai penampil bawaan browser.
- Batas ukuran: **10 MB** (Supabase Storage, bucket `media`) atau **2,5 MB** (mode demo tanpa Supabase).
- Tidak ada perubahan SQL untuk fitur ini; bucket `media` dari `supabase/schema.sql` sudah mengizinkan PDF.

## A. Siapkan Supabase (sekitar 10 menit)

1. Buat project di <https://supabase.com> (New project). Catat password database-nya.
2. Buka **SQL Editor > New query**, tempel seluruh isi `supabase/schema.sql`, klik **Run**.
3. (Opsional) Jalankan `supabase/seed.sql` dengan cara yang sama. Kalau dilewati, data awal yang sama
   diunggah otomatis saat admin pertama kali login.
4. **Authentication > Providers > Email**: untuk uji coba, matikan **Confirm email** supaya peserta
   langsung masuk setelah mendaftar. Kalau dibiarkan aktif, peserta harus klik tautan di email dulu.
5. **Authentication > URL Configuration**: isi **Site URL** dengan alamat situs GitHub Pages kamu
   (mis. `https://username.github.io/smart-academy/`). Ini dipakai untuk tautan reset kata sandi.
6. **Buat akun admin**: Authentication > Users > **Add user** > isi email dan kata sandi
   (centang *Auto Confirm User*). Lalu buka `supabase/make_admin.sql`, ganti emailnya, dan Run.
7. **Project Settings > API Keys**: salin **Project URL** dan **Publishable key** (`sb_publishable_...`).
   File `js/config.js` di paket ini sudah berisi nilai proyek Smart Academy; ganti hanya jika memakai proyek lain.

## B. Hubungkan aplikasi

Edit `js/config.js`:

```js
window.SA_CONFIG = {
  SUPABASE_URL: "https://xxxxxxxx.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_..."
};
```

Kunci **publishable** (atau kunci lama `anon`) memang dirancang publik; data dilindungi aturan RLS di `schema.sql`.
**Jangan pernah** memasukkan kunci `sb_secret_...` atau `service_role` ke repo.

## C. Upload ke GitHub dan aktifkan Pages

```bash
git init
git add .
git commit -m "Smart Academy"
git branch -M main
git remote add origin https://github.com/USERNAME/smart-academy.git
git push -u origin main
```

Lalu di GitHub: **Settings > Pages > Build and deployment > Source: Deploy from a branch >
Branch: `main` / `(root)` > Save**. Situs aktif di `https://USERNAME.github.io/smart-academy/` dalam
1-2 menit. (Bisa juga drag-and-drop semua file lewat tombol *Add file > Upload files* di GitHub.)

## D. Cara pakai setelah online

- **Peserta**: Daftar dengan email, belajar lewat modul bergaya buku, kerjakan kuis, kumpulkan XP.
  Sertifikat program terbuka setelah semua modul 100% dan semua assessment lulus.
- **Admin**: masuk dengan email admin. Dashboard punya menu Tampilan Beranda, **Konten Halaman**
  (kotak Alur Digital, Mengapa Go Digital, Tentang, FAQ, Sertifikat, dll), Kursus, Materi, Kuis,
  Peraturan, dan Pengguna. Semua perubahan tersimpan otomatis ke Supabase.
- Hanya admin yang bisa mengubah konten (ditegakkan oleh RLS di server). Peserta hanya bisa menulis
  progres, nilai, dan profilnya sendiri, dan tidak bisa mengubah role.
- Menghapus akun pengguna: Supabase > Authentication > Users. Reset sandi peserta: tombol
  *Lupa kata sandi?* di halaman Masuk, atau lewat Authentication > Users.

## Keamanan: yang sudah dan belum

Sudah: login lewat Supabase Auth, RLS di semua tabel, role tidak bisa dinaikkan sendiri, upload hanya
untuk pengguna login (folder milik sendiri, atau admin), sandi tidak pernah ada di kode.

Belum (batasan desain):
- Nilai kuis dihitung di browser lalu disimpan; peserta yang paham teknis bisa mengirim nilai palsu
  untuk dirinya sendiri. Untuk penilaian resmi, pindahkan penilaian ke Supabase Edge Function.
- Sertifikat dibuat di browser dari data progres; belum ada verifikasi nomor sertifikat di server.
- Leaderboard publik menampilkan nama, foto, dan total poin peserta. Beri tahu peserta, atau
  matikan menu itu bila tidak diinginkan.
- Kata sandi admin sebaiknya panjang dan unik; halaman login terbuka untuk umum di internet.
- Pustaka `supabase-js` dimuat dari CDN jsDelivr (versi dikunci 2.45.4). Untuk kontrol penuh,
  unduh file itu dan simpan di repo.

## Pengembangan lokal

Buka `index.html` langsung di browser (mode demo), atau jalankan server statis (disarankan):
`python3 -m http.server 8000` lalu buka <http://localhost:8000>.
