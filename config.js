// Konfigurasi Supabase untuk proyek Smart Academy.
// Kunci "publishable" (sb_publishable_...) memang aman dipublikasikan; data dilindungi aturan RLS di supabase/schema.sql.
// JANGAN PERNAH memasukkan kunci "secret" (sb_secret_...) atau "service_role" ke file ini.
// Jika kedua nilai dikosongkan, aplikasi berjalan dalam mode demo lokal (data di browser).
window.SA_CONFIG = {
  SUPABASE_URL: "https://kzbihwplrmbaovbscqst.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_Ni6owCrLkHRf1HTlPPONdw_5OwonWF1"
};
