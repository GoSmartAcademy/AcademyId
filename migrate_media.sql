-- =====================================================================
-- Smart Academy - upgrade Materi: teks + link video + PDF sekaligus
-- Jalankan di: Supabase Dashboard > SQL Editor > New query > Run
-- OPSIONAL & aman dijalankan ulang. Aplikasi sudah membaca data lama
-- secara otomatis; skrip ini hanya merapikan data lama di database.
-- Tidak ada tabel/kolom baru (konten disimpan sebagai jsonb).
-- Bucket 'media' sudah menerima PDF sampai 10 MB (lihat schema.sql).
-- =====================================================================

-- Format lama: {type: 'teks'|'link'|'pdf', body, pdf}
-- Format baru: {body (teks), video (link), pdf (url file)} - boleh terisi semuanya
update public.content
set data = (data - 'type')
         || case when data->>'type' = 'link'
                 then jsonb_build_object('video', coalesce(data->>'body', ''), 'body', '')
                 else '{}'::jsonb end
where collection in ('materials', 'lit')
  and data ? 'type';

-- Cek hasil:
-- select id, data->>'title' as judul, data->>'video' as video, data->>'pdf' as pdf from public.content where collection = 'materials';
