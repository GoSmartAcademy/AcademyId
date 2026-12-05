# Sertifikat Program otomatis — Smart Academy

Fitur tambahan. Tidak ada file lama yang diubah kecuali **2 baris di `index.html`** (memuat CSS & JS baru).

## File mana ke mana

| Ke **GitHub** (upload/commit ke repo) | Fungsi |
|---|---|
| `js/certificate.js` (baru) | Seluruh logika: menu admin, editor posisi, aturan kelulusan, kartu peserta, render + unduh PDF/PNG |
| `css/certificate.css` (baru) | Tampilan editor & pratinjau |
| `assets/img/sertifikat-template.png` (baru) | Template Smart Academy bawaan (placeholder "Nama Peserta" sudah dihapus dari gambar) |
| `index.html` (diubah 2 baris) | Menambah `<link css/certificate.css>` dan `<script js/certificate.js>` |
| `SERTIFIKAT_README.md` (baru) | Panduan ini |

| Ke **Supabase** (tempel & Run di SQL Editor, bukan di-upload) | Fungsi |
|---|---|
| `supabase/certificate.sql` (baru) | Bucket `certificate-templates`, tabel `certificates`, fungsi `issue_certificate()`, hak akses/RLS |

Urutan: (1) jalankan `supabase/certificate.sql` di Supabase, (2) commit file GitHub di atas, (3) tunggu GitHub Pages
ter-deploy lalu Ctrl+F5. Tanpa langkah (1) fitur tetap tampil, tetapi pengaturan admin tidak bisa tersimpan permanen.

## Cara pakai admin
1. Login admin > menu **Sertifikat** (sidebar).
2. Template bawaan sudah terpasang. Untuk mengganti: **Unggah template** (PNG/JPG/WebP, gambar tanpa nama peserta).
3. Seret kotak biru di atas pratinjau (atau isi X/Y, font, ukuran, warna, perataan di panel kanan).
   Pilih kolom lain (Nama Pelatihan, Tanggal Lulus, Nomor Sertifikat) lewat tombol di atas panel, lalu centang "Tampilkan".
   Teks yang lebih lebar dari "Lebar maks." otomatis dikecilkan agar nama panjang tetap muat.
4. Pilih **Syarat kelulusan** (modul + assessment / modul saja / assessment saja / buka manual / kunci manual).
5. **Simpan pengaturan**. Tombol "Pratinjau sebagai peserta" menampilkan hasil dengan nama akun admin.

## Alur peserta
Menu **Hasil & Sertifikat** (dan Ringkasan): kartu "Sertifikat masih terkunci" otomatis berubah menjadi
"Sertifikat Tersedia" + tombol **Lihat & Unduh Sertifikat** saat syarat terpenuhi. Nama diambil dari profil akun
(`profiles.name`), ditempel ke template, lalu bisa diunduh sebagai **PDF** atau **PNG** resolusi asli template.
Nomor (`SA-2026-00001`) dan tanggal lulus dicatat sekali saat pertama dibuka, jadi tidak berubah di kemudian hari.

## Catatan penting
- Template harus **tanpa** nama contoh. Template yang kamu kirim berisi tulisan abu-abu "Nama Peserta"; pada versi bawaan
  sudah dihapus. Jika mengunggah desain Canva baru, hapus dulu teks nama contohnya.
- Template bawaan sudah memuat teks "Digitalisasi Bisnis" dan "5 Desember 2026" di gambar, jadi kolom Nama Pelatihan,
  Tanggal Lulus, dan Nomor dimatikan secara bawaan. Aktifkan bila template kamu memberi ruang kosong untuk itu.
- Pengecekan syarat kelulusan berjalan di browser, sama seperti sistem skor/progres yang sudah ada di aplikasi.
- PDF memakai pustaka jsPDF yang dimuat dari CDN saat tombol Unduh PDF ditekan (butuh internet).
- Font (Pinyon Script, Great Vibes, Playfair, Montserrat, dll.) dimuat dari Google Fonts.
- Mode demo (tanpa Supabase): pengaturan disimpan di localStorage dan gambar template diperkecil (maks. 1800 px).
