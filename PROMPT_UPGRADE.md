# Prompt siap pakai: Materi dengan teks + video + PDF sekaligus

Kode di folder ini sudah menerapkan fitur tersebut. Prompt di bawah dipakai kalau kamu ingin
meminta AI lain (GitHub Copilot, Cursor, Supabase AI) mengulang atau mengembangkannya.

## Prompt untuk GitHub Copilot / Cursor (repo)

Repo ini LMS statis (index.html, css/style.css, js/app.js, js/supabase.js) di GitHub Pages dengan
backend Supabase. Ubah bagian Materi (dan Peraturan) supaya SATU entri bisa memuat tiga hal sekaligus,
bukan memilih salah satu:
1. Teks deskripsi (opsional, satu baris = satu paragraf).
2. Link video (opsional): YouTube (watch, youtu.be, shorts), Vimeo, Google Drive /file/d/.../view,
   atau file langsung .mp4/.webm. Tampilkan sebagai player 16:9 responsif; link lain jadi tombol "Buka Video".
   Tolak URL yang tidak diawali http(s)://.
3. Upload PDF (opsional, maks 10 MB, harus application/pdf) ke Supabase Storage bucket `media`,
   dengan status "PDF terpasang", tombol Hapus PDF, dan tombol Buka/Unduh di halaman materi.
Data lama ({type:'teks'|'link'|'pdf', body, pdf}) harus tetap tampil: type 'link' dibaca sebagai video.
Hapus field `type`, simpan sebagai {title, body, video, pdf}. Tampilan buku terbuka dipertahankan:
urutan teks, lalu video, lalu PDF, dengan ikon kecil di Daftar Isi yang menandai isi tiap bab.
Jangan menyentuh kunci Supabase dan jangan mengubah RLS.

## Prompt untuk Supabase AI (SQL Editor)

Tabel `public.content (collection text, id text, pos int, data jsonb)` menyimpan materi dengan
collection = 'materials' dan 'lit'. Buat skrip SQL idempotent yang mengubah format lama
{type, body, pdf} menjadi {body, video, pdf}: bila data->>'type' = 'link' pindahkan isi body ke
key 'video' dan kosongkan body; hapus key 'type' pada semua baris. Jangan ubah RLS, dan pastikan
bucket storage `media` tetap publik, menerima application/pdf, dengan batas 10 MB.
(Hasilnya sudah ada di supabase/migrate_media.sql.)
