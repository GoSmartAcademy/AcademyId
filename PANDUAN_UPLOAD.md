# Panduan upload upgrade Materi (teks + video + PDF sekaligus)

## A. GitHub (ganti/upload file ini, timpa yang lama)
- js/app.js        <- logika utama (INI yang berubah paling banyak)
- css/style.css    <- tambahan gaya player video & kartu PDF
- supabase/migrate_media.sql (file baru, hanya arsip; dijalankan di Supabase)
- PROMPT_UPGRADE.md, PANDUAN_UPLOAD.md (dokumentasi, opsional)
Tidak berubah: index.html, js/config.js, js/supabase.js, js/users.js, assets/, schema.sql, seed.sql.

## B. Supabase (SQL Editor > New query > Run) - OPSIONAL
- supabase/migrate_media.sql : merapikan materi lama {type,body} -> {body,video,pdf}.
  Aplikasi sudah membaca data lama otomatis, jadi skrip ini hanya merapikan.
- schema.sql TIDAK perlu dijalankan ulang (bucket 'media' sudah menerima PDF 10 MB).

## C. Hapus dari repo GitHub (file nyasar di root, tidak dipakai index.html)
app.js, style.css, supabase.js, users.js, pdfview.js, config.js, schema.sql, seed.sql,
make_admin.sql, upgrade_users.sql, migrate_media.sql (yang di root), logo.png, mascot*.webp,
circuit-bg.webp, "download", "download (1)".
Yang dipakai situs hanya yang ada di folder css/, js/, assets/img/, supabase/ + index.html.
