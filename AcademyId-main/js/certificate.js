// Sertifikat Program otomatis — Smart Academy
// ---------------------------------------------------------------------------------------------
// MODUL TAMBAHAN. File ini TIDAK mengubah js/app.js, js/supabase.js, maupun js/users.js.
// Dimuat SESUDAH app.js (lihat index.html) lalu "menempel" ke aplikasi lewat:
//   - membungkus dash()        -> menambah menu "Sertifikat" di sidebar Admin Dashboard
//   - menggantikan certPanel() -> kartu "Sertifikat Program" milik peserta (terkunci / tersedia)
//   - mengganti A.cert         -> tombol "Lihat & Unduh Sertifikat" (pratinjau + PDF/PNG)
//   - menambah aksi ke UXA     -> tombol-tombol di halaman admin
// Memakai variabel global app.js (db, me, SB, A, esc, ic, $, toast, modal, render, adm, best, cdone, EX)
// hanya saat dipanggil, sama seperti js/users.js.
//
// Penyimpanan (mode Supabase):
//   - Pengaturan  : tabel content (collection 'certcfg', id 'main')       -> supabase/certificate.sql
//   - Template    : Storage bucket 'certificate-templates'                 -> supabase/certificate.sql
//   - Nomor/tgl   : tabel certificates + fungsi issue_certificate()        -> supabase/certificate.sql
// Mode demo (tanpa Supabase): semua disimpan di localStorage browser.
// ---------------------------------------------------------------------------------------------
(function () {
  'use strict';

  /* ===================================================================== */
  /* 1. Konstanta & konfigurasi bawaan                                      */
  /* ===================================================================== */
  const TPL_DEFAULT = 'assets/img/sertifikat-template.png';
  const BUCKET = 'certificate-templates';
  const LS_CFG = 'sa_certcfg_v1';
  const LS_ISS = 'sa_certiss_v1_';
  const MAX_EXPORT_W = 4000; // batas lebar PNG/PDF agar memori browser aman

  const FIELD_KEYS = ['name', 'program', 'date', 'number'];
  const FIELD_LABEL = { name: 'Nama Peserta', program: 'Nama Pelatihan', date: 'Tanggal Lulus', number: 'Nomor Sertifikat' };
  const PLACEHOLDER = { name: '[NAMA LENGKAP PESERTA]', program: '[NAMA PELATIHAN]', date: '[TANGGAL LULUS]', number: '[NOMOR SERTIFIKAT]' };
  const SAMPLE = { name: 'Budi Santoso', program: 'Digitalisasi Bisnis', date: '5 Desember 2026', number: 'SA-2026-00001' };

  // [nama font, parameter Google Fonts, fallback]
  const FONTS = [
    ['Pinyon Script', 'Pinyon+Script', 'cursive'],
    ['Great Vibes', 'Great+Vibes', 'cursive'],
    ['Allura', 'Allura', 'cursive'],
    ['Alex Brush', 'Alex+Brush', 'cursive'],
    ['Playfair Display', 'Playfair+Display:wght@400;700', 'serif'],
    ['Cormorant Garamond', 'Cormorant+Garamond:wght@400;700', 'serif'],
    ['Lora', 'Lora:wght@400;700', 'serif'],
    ['Montserrat', 'Montserrat:wght@400;700', 'sans-serif'],
    ['Poppins', 'Poppins:wght@400;700', 'sans-serif'],
    ['Plus Jakarta Sans', 'Plus+Jakarta+Sans:wght@400;700', 'sans-serif'],
    ['Inter', 'Inter:wght@400;700', 'sans-serif']
  ];
  const FALLBACK = Object.fromEntries(FONTS.map(f => [f[0], f[2]]));

  const RULES = [
    ['both', 'Modul + Assessment', 'Semua modul selesai DAN lulus semua assessment dengan nilai minimal tertentu. (Disarankan)'],
    ['modul', 'Semua modul selesai', 'Sertifikat terbuka setelah seluruh modul (M1–M6) ditandai selesai.'],
    ['kuis', 'Lulus assessment', 'Sertifikat terbuka setelah semua assessment mencapai nilai minimal.'],
    ['open', 'Buka manual (testing)', 'Sertifikat selalu terbuka untuk semua peserta. Pakai hanya untuk uji coba.'],
    ['locked', 'Kunci manual', 'Sertifikat selalu terkunci untuk semua peserta, apa pun progresnya.']
  ];

  const DEF = {
    v: 1,
    template: '',                       // kosong = pakai template bawaan
    tplName: 'Template bawaan Smart Academy',
    program: 'Digitalisasi Bisnis',
    rule: { mode: 'both', min: 75 },
    // x,y = titik jangkar teks dalam % lebar/tinggi gambar; size = px pada lebar asli gambar
    fields: {
      name:    { on: true,  x: 50, y: 47.8, size: 165, color: '#0A1E5C', font: 'Pinyon Script',    align: 'center', bold: false, caps: false, maxW: 62 },
      program: { on: false, x: 50, y: 58,   size: 40,  color: '#0F172A', font: 'Plus Jakarta Sans', align: 'center', bold: true,  caps: false, maxW: 70 },
      date:    { on: false, x: 50, y: 66,   size: 34,  color: '#0F172A', font: 'Plus Jakarta Sans', align: 'center', bold: false, caps: false, maxW: 40 },
      number:  { on: false, x: 8,  y: 93,   size: 26,  color: '#334155', font: 'Plus Jakarta Sans', align: 'left',   bold: false, caps: false, maxW: 30 }
    }
  };

  /* ===================================================================== */
  /* 2. Helper umum                                                         */
  /* ===================================================================== */
  const q = s => document.querySelector(s);
  const clone = o => JSON.parse(JSON.stringify(o));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, isNaN(v) ? a : v));
  const sb = () => (typeof SB !== 'undefined' && SB) ? SB : null;
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); return true; } catch (e) { return null; } };
  const e_ = s => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const fmtDate = d => new Date(d || Date.now()).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const slug = s => String(s || 'peserta').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'peserta';

  function merge(base, over) {
    const o = clone(base);
    if (!over || typeof over !== 'object') return o;
    ['template', 'tplName', 'program'].forEach(k => { if (typeof over[k] === 'string') o[k] = over[k]; });
    if (over.rule) {
      if (RULES.some(r => r[0] === over.rule.mode)) o.rule.mode = over.rule.mode;
      if (over.rule.min !== undefined) o.rule.min = clamp(+over.rule.min, 0, 100);
    }
    FIELD_KEYS.forEach(k => { if (over.fields && over.fields[k]) Object.assign(o.fields[k], over.fields[k]); });
    return o;
  }

  /* ===================================================================== */
  /* 3. Pengaturan: muat & simpan                                           */
  /* ===================================================================== */
  let CFG = clone(DEF), loaded = false, loading = null;

  function loadCfg() {
    if (loaded) return Promise.resolve();
    if (loading) return loading;
    loading = (async () => {
      try {
        if (sb()) {
          const { data, error } = await sb().from('content').select('data').eq('collection', 'certcfg').eq('id', 'main').maybeSingle();
          if (error) throw error;
          if (data && data.data) CFG = merge(DEF, data.data);
        } else {
          const s = LS(LS_CFG);
          if (s) CFG = merge(DEF, JSON.parse(s));
        }
      } catch (e) { console.warn('[sertifikat] pengaturan belum bisa dimuat (sudah menjalankan supabase/certificate.sql?)', e); }
      loaded = true;
    })();
    return loading;
  }

  /* ===================================================================== */
  /* 4. Font & gambar                                                       */
  /* ===================================================================== */
  let fontsP = null;
  function fontsReady() {
    if (fontsP) return fontsP;
    fontsP = new Promise(res => {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?' + FONTS.map(f => 'family=' + f[1]).join('&') + '&display=swap';
      l.onload = l.onerror = () => res();
      document.head.appendChild(l);
      setTimeout(res, 5000);
    });
    return fontsP;
  }
  const fontStr = (f, px) => `${f.bold ? 700 : 400} ${px}px "${f.font}", ${FALLBACK[f.font] || 'serif'}`;
  async function loadFonts(cfg) {
    await fontsReady();
    if (!document.fonts || !document.fonts.load) return;
    const jobs = [];
    FIELD_KEYS.forEach(k => { const f = cfg.fields[k]; if (f.on) jobs.push(document.fonts.load(fontStr(f, 40), 'AaBb Nama').catch(() => 0)); });
    await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 4000))]);
  }

  const imgCache = {};
  function loadImg(src) {
    const url = src || TPL_DEFAULT;
    if (imgCache[url]) return imgCache[url];
    imgCache[url] = new Promise((res, rej) => {
      const im = new Image();
      if (!/^(data|blob):/.test(url)) im.crossOrigin = 'anonymous'; // agar canvas boleh diekspor
      im.onload = () => res(im);
      im.onerror = () => { delete imgCache[url]; rej(new Error('Gambar template tidak dapat dimuat')); };
      im.src = url;
    });
    return imgCache[url];
  }

  /* ===================================================================== */
  /* 5. Mesin render sertifikat (Canvas)                                    */
  /*    Dipakai SAMA PERSIS untuk pratinjau admin, pratinjau peserta, PNG,  */
  /*    dan PDF — jadi apa yang admin atur = apa yang peserta unduh.        */
  /* ===================================================================== */
  async function renderCert(cfg, vals, opt) {
    opt = opt || {};
    const img = await loadImg(cfg.template);
    await loadFonts(cfg);
    const tw = img.naturalWidth, th = img.naturalHeight;
    const W = Math.round(Math.min(opt.width || Math.min(tw, MAX_EXPORT_W), MAX_EXPORT_W)), sc = W / tw, H = Math.round(th * sc);
    const cv = opt.canvas || document.createElement('canvas');
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(img, 0, 0, W, H);
    const boxes = {};
    FIELD_KEYS.forEach(k => {
      const f = cfg.fields[k];
      if (!f.on) return;
      let t = String(vals[k] ?? '');
      if (f.caps) t = t.toUpperCase();
      if (!t) return;
      let fs = f.size * sc;
      ctx.font = fontStr(f, fs);
      let w = ctx.measureText(t).width;
      const mw = f.maxW ? f.maxW / 100 * W : 0;
      if (mw && w > mw) { fs *= mw / w; ctx.font = fontStr(f, fs); w = mw; } // nama panjang: font mengecil otomatis
      const x = f.x / 100 * W, y = f.y / 100 * H;
      ctx.textAlign = f.align; ctx.textBaseline = 'middle'; ctx.fillStyle = f.color;
      ctx.fillText(t, x, y);
      const l = f.align === 'center' ? x - w / 2 : f.align === 'right' ? x - w : x;
      boxes[k] = { l: l / W * 100, t: (y - fs * 0.62) / H * 100, w: w / W * 100, h: fs * 1.24 / H * 100 };
    });
    return { canvas: cv, w: W, h: H, tw, th, boxes };
  }

  /* ===================================================================== */
  /* 6. Syarat kelulusan (sisi peserta)                                     */
  /* ===================================================================== */
  function status() {
    const r = CFG.rule, cs = (typeof db !== 'undefined' && db.courses) || [], total = cs.length;
    const dn = me ? cs.filter(cdone).length : 0;
    const modOk = total > 0 && dn === total;
    const as = ((typeof db !== 'undefined' && db.quizzes) || []).filter(x => x.assess);
    const pend = me ? as.filter(x => ((best(me.id, x.id) ?? -1) < r.min)) : as;
    const quizOk = pend.length === 0;
    let ok;
    switch (r.mode) {
      case 'modul': ok = modOk; break;
      case 'kuis': ok = quizOk; break;
      case 'open': ok = true; break;
      case 'locked': ok = false; break;
      default: ok = modOk && quizOk;
    }
    return { ok: !!me && ok, total, dn, pendCourses: cs.filter(c => !cdone(c)).map(c => c.code), pendQuiz: pend, mode: r.mode, min: r.min };
  }

  function lockHint(s) {
    const mods = s.pendCourses.length ? ' (' + s.pendCourses.join(', ') + ')' : '';
    const qz = s.pendQuiz.length ? 'lulus assessment (nilai minimal ' + s.min + '): ' + s.pendQuiz.map(x => e_(x.title)).join(', ') : '';
    if (s.mode === 'locked') return 'Sertifikat sedang dikunci oleh admin.';
    if (s.mode === 'modul') return 'Selesaikan semua modul' + mods + ' untuk membuka sertifikat.';
    if (s.mode === 'kuis') return 'Untuk membuka sertifikat, ' + qz + '.';
    const parts = [];
    if (s.pendCourses.length) parts.push('selesaikan semua modul' + mods);
    if (qz) parts.push(qz);
    return 'Untuk membuka sertifikat, ' + parts.join(' dan ') + '.';
  }

  // Menggantikan certPanel() bawaan — markup & kelas CSS dipertahankan (.cp / .cp.on)
  window.certPanel = function () {
    if (!loaded) loadCfg().then(() => { if (/^#\/dash/.test(location.hash)) render(); });
    const s = status(), pct = s.total ? Math.round(s.dn / s.total * 100) : 0;
    const bar = `<div class="pbar" style="margin:10px 0 6px"><i style="width:${pct}%"></i></div><small>${s.dn} dari ${s.total} modul selesai</small>`;
    if (s.ok) {
      return `<div class="cp on"><img src="${EX.joy}" alt=""><div style="flex:1;min-width:0"><small>${ic('aw')} SERTIFIKAT PROGRAM · TERSEDIA</small><h3>Sertifikat Tersedia — selamat!</h3>${bar}<div><button class="btn" data-act="cert">${ic('aw')} Lihat &amp; Unduh Sertifikat</button></div></div></div>`;
    }
    return `<div class="cp"><img src="${EX.sleep}" alt=""><div style="flex:1;min-width:0"><small>${gic('lock', 's')} SERTIFIKAT PROGRAM</small><h3>Sertifikat masih terkunci</h3>${bar}<p style="font-size:13px;margin-top:8px">${lockHint(s)}</p></div></div>`;
  };

  /* ===================================================================== */
  /* 7. Nomor & tanggal terbit                                              */
  /* ===================================================================== */
  async function getIssued() {
    const yr = new Date().getFullYear();
    const local = () => {
      const k = LS_ISS + me.id;
      try { const o = JSON.parse(LS(k) || 'null'); if (o && o.no) return o; } catch (e) { }
      let h = 0; for (const c of me.id) h = (h * 31 + c.charCodeAt(0)) % 99999;
      const o = { no: `SA-${yr}-${String(h + 1).padStart(5, '0')}`, at: new Date().toISOString() };
      LS(k, JSON.stringify(o)); return o;
    };
    if (!sb()) return local();
    try {
      let { data, error } = await sb().from('certificates').select('cert_no,issued_at').eq('user_id', me.id).maybeSingle();
      if (error) throw error;
      if (!data) {
        const r = await sb().rpc('issue_certificate', { p_name: me.name || '', p_program: CFG.program || '' });
        if (r.error) throw r.error;
        data = Array.isArray(r.data) ? r.data[0] : r.data;
      }
      return { no: data.cert_no, at: data.issued_at };
    } catch (er) {
      console.warn('[sertifikat] nomor resmi belum tersedia, memakai nomor lokal. Jalankan supabase/certificate.sql.', er);
      return local();
    }
  }

  /* ===================================================================== */
  /* 8. Pratinjau & unduh (peserta)                                         */
  /* ===================================================================== */
  let VIEW = null;

  function viewerHTML() {
    return `<div class="ccv"><h3>Sertifikat Program</h3><p class="ccsub">Nama pada sertifikat diambil otomatis dari akun kamu.</p>
      <div class="ccvw" id="ccvw"><div class="ccld"><span class="ccsp"></span>Menyiapkan sertifikat…</div></div>
      <div class="cca"><button class="btn o" data-act="close">Tutup</button><button class="btn o" data-act="certpng" id="ccbpng" disabled>${ic('fl')} Unduh PNG</button><button class="btn" data-act="certpdf" id="ccbpdf" disabled>${ic('fl')} Unduh PDF</button></div></div>`;
  }

  async function openViewer(cfg, vals, fname) {
    modal(viewerHTML(), 1);
    VIEW = { cfg, vals, fname };
    try {
      const wrap = q('#ccvw');
      const cv = document.createElement('canvas'); cv.className = 'cccv';
      await renderCert(cfg, vals, { width: 1600, canvas: cv });
      if (!wrap) return;
      wrap.innerHTML = ''; wrap.appendChild(cv);
      ['#ccbpng', '#ccbpdf'].forEach(s => { const b = q(s); if (b) b.disabled = false; });
    } catch (er) {
      const wrap = q('#ccvw'); if (wrap) wrap.innerHTML = `<div class="ccld">Gagal menampilkan sertifikat: ${e_(er.message || er)}</div>`;
    }
  }

  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  let jsPdfP = null;
  function loadJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    if (jsPdfP) return jsPdfP;
    jsPdfP = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js';
      s.onload = res; s.onerror = () => { jsPdfP = null; rej(new Error('Pustaka PDF gagal dimuat. Cek koneksi internet.')); };
      document.head.appendChild(s);
    });
    return jsPdfP;
  }

  async function exportCert(kind) {
    if (!VIEW) return;
    const b = q(kind === 'png' ? '#ccbpng' : '#ccbpdf'); if (b) b.disabled = true;
    try {
      toast('Menyiapkan file kualitas tinggi…', 'ok');
      const r = await renderCert(VIEW.cfg, VIEW.vals); // resolusi asli template
      if (kind === 'png') {
        const blob = await new Promise((res, rej) => r.canvas.toBlob(x => x ? res(x) : rej(new Error('Gagal membuat PNG')), 'image/png'));
        download(blob, VIEW.fname + '.png');
      } else {
        await loadJsPdf();
        const land = r.w >= r.h, pw = land ? 297 : 210, ph = pw * r.h / r.w;
        const pdf = new window.jspdf.jsPDF({ orientation: land ? 'landscape' : 'portrait', unit: 'mm', format: [pw, ph], compress: true });
        pdf.addImage(r.canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, pw, ph);
        pdf.setProperties({ title: 'Sertifikat ' + (VIEW.vals.name || ''), author: 'Smart Academy' });
        pdf.save(VIEW.fname + '.pdf');
      }
    } catch (er) {
      toast('Gagal mengunduh: ' + (er.message || er) + (/tainted|insecure|security/i.test(String(er)) ? ' (template tidak mengizinkan ekspor; pastikan bucket Storage publik)' : ''), 'er');
    } finally { if (b) b.disabled = false; }
  }

  // Menggantikan A.cert bawaan (tombol "Lihat & Unduh Sertifikat")
  A.cert = async function () {
    if (!me) return toast('Masuk dulu ya');
    if (!loaded) await loadCfg();
    const s = status();
    if (!s.ok) return toast('Sertifikat masih terkunci. ' + lockHint(s).replace(/<[^>]+>/g, ''));
    modal(viewerHTML(), 1);
    const iss = await getIssued();
    const vals = { name: me.name || '', program: CFG.program || (db.site && db.site.certProgram) || '', date: fmtDate(iss.at), number: iss.no };
    await openViewer(CFG, vals, 'Sertifikat-Smart-Academy-' + slug(me.name));
  };

  /* ===================================================================== */
  /* 9. Admin: halaman "Sertifikat"                                         */
  /* ===================================================================== */
  let ED = null;            // keadaan editor (draf)
  let drag = null, drawing = false, again = false, dirty = false;

  function edVals() {
    if (ED.real) return { name: ED.sample || SAMPLE.name, program: ED.cfg.program || SAMPLE.program, date: SAMPLE.date, number: SAMPLE.number };
    return PLACEHOLDER;
  }

  function adminHTML() {
    const as = (db.quizzes || []).filter(x => x.assess);
    const rule = ED.cfg.rule;
    const fontOpts = sel => FONTS.map(f => `<option value="${e_(f[0])}"${f[0] === sel ? ' selected' : ''}>${e_(f[0])}</option>`).join('');
    return `<div class="ccp">
  <p class="ccsub">Unggah template sertifikat kosong, atur posisi teks langsung di atas pratinjau, lalu tentukan syarat kelulusan. Nama peserta otomatis diambil dari akun yang login.</p>

  <section class="ccs">
    <h3>1. Template sertifikat</h3>
    <p class="ccsub">Gambar sertifikat <b>tanpa nama peserta</b> (PNG/JPG/WebP, disarankan lebar ≥ 2000 px, dari Canva dsb.).</p>
    <div class="ccrow">
      <label class="btn" for="ccfile">${ic('fl')} Unggah template</label>
      <input type="file" id="ccfile" accept="image/png,image/jpeg,image/webp" style="display:none">
      <button class="btn o" data-act="cctpl0">Pakai template bawaan</button>
      <span class="ccinfo" id="cctpl">${e_(ED.cfg.tplName || '')}</span>
    </div>
  </section>

  <section class="ccs">
    <div class="cchd"><h3>2. Posisi &amp; gaya teks (Visual Position Editor)</h3><span class="ccdirty" id="ccdirty" hidden>Belum disimpan</span></div>
    <p class="ccsub">Seret kotak biru di atas pratinjau untuk memindahkan teks, atau ketik koordinatnya di panel kanan. Pratinjau ini memakai mesin yang sama dengan file unduhan peserta.</p>
    <div class="cced">
      <div>
        <div class="ccpv" id="ccpv"><canvas id="cvedit" class="cccv"></canvas><div class="ccl" id="ccl"></div><div class="ccgd" id="ccgd" hidden></div></div>
        <div class="ccrow" style="margin-top:10px">
          <div class="ccseg"><label><input type="radio" name="ccreal" data-cc="real" value="0" ${ED.real ? '' : 'checked'}><span>Placeholder</span></label><label><input type="radio" name="ccreal" data-cc="real" value="1" ${ED.real ? 'checked' : ''}><span>Contoh nyata</span></label></div>
          <input type="text" data-cc="sample" value="${e_(ED.sample)}" placeholder="Nama contoh (uji nama panjang)" class="ccti" style="max-width:260px">
        </div>
      </div>
      <div class="ccctl" id="ccctl"></div>
    </div>
  </section>

  <section class="ccs">
    <h3>3. Syarat kelulusan</h3>
    <div class="ccrules">${RULES.map(r => `<label class="ccrl"><input type="radio" name="ccrule" data-cc="rule" value="${r[0]}" ${rule.mode === r[0] ? 'checked' : ''}><span><b>${r[1]}</b><small>${r[2]}</small></span></label>`).join('')}</div>
    <div class="ccrow" id="ccmin" ${['both', 'kuis'].includes(rule.mode) ? '' : 'hidden'}>
      <label class="ccfl">Nilai minimal assessment<input type="number" min="0" max="100" step="1" data-cc="min" value="${rule.min}" class="ccti" style="width:90px"></label>
      <span class="ccinfo">${as.length ? 'Assessment terdeteksi: ' + as.map(x => e_(x.title)).join(', ') : 'Belum ada kuis bertanda assessment — syarat kuis otomatis dianggap terpenuhi.'}</span>
    </div>
    <div class="ccrow"><label class="ccfl" style="flex:1;min-width:240px">Nama pelatihan (untuk placeholder [NAMA PELATIHAN])<input type="text" data-cc="program" value="${e_(ED.cfg.program)}" class="ccti"></label></div>
  </section>

  <div class="ccbar">
    <button class="btn" data-act="ccsave">${ic('ok')} Simpan pengaturan</button>
    <button class="btn o" data-act="ccprev">${ic('ey')} Pratinjau sebagai peserta</button>
    <button class="btn o" data-act="ccdef">Pulihkan posisi bawaan</button>
  </div>

  <section class="ccs" id="ccissued"><h3>Sertifikat terbit</h3><p class="ccsub">Memuat…</p></section>
</div>`;
  }

  function ctlHTML() {
    const k = ED.sel, f = ED.cfg.fields[k];
    const chips = FIELD_KEYS.map(x => `<button type="button" class="ccchip${x === k ? ' on' : ''}" data-act="ccsel" data-id="${x}">${ED.cfg.fields[x].on ? '<i></i>' : ''}${FIELD_LABEL[x]}</button>`).join('');
    return `<div class="ccchips">${chips}</div>
    <label class="cctg"><input type="checkbox" data-cc="on" ${f.on ? 'checked' : ''}><span>Tampilkan <b>${PLACEHOLDER[k]}</b> di sertifikat</span></label>
    <div class="ccgrid">
      <label class="ccfl">Posisi X (%)<input type="number" step="0.1" min="0" max="100" data-cc="x" value="${f.x}" class="ccti"></label>
      <label class="ccfl">Posisi Y (%)<input type="number" step="0.1" min="0" max="100" data-cc="y" value="${f.y}" class="ccti"></label>
    </div>
    <div class="ccdp"><span>Geser halus</span><button type="button" data-act="ccnd" data-id="x|-0.2" aria-label="Kiri">←</button><button type="button" data-act="ccnd" data-id="y|-0.2" aria-label="Atas">↑</button><button type="button" data-act="ccnd" data-id="y|0.2" aria-label="Bawah">↓</button><button type="button" data-act="ccnd" data-id="x|0.2" aria-label="Kanan">→</button></div>
    <label class="ccfl">Jenis font<select data-cc="font" class="ccti">${FONTS.map(x => `<option value="${e_(x[0])}"${x[0] === f.font ? ' selected' : ''}>${e_(x[0])}</option>`).join('')}</select></label>
    <label class="ccfl">Ukuran font (px, pada lebar asli template <span id="cctw">${ED.tw || '…'}</span> px)
      <span class="ccrow2"><input type="range" min="10" max="400" step="1" data-cc="size" value="${f.size}"><input type="number" min="8" max="800" step="1" data-cc="size" value="${f.size}" class="ccti" style="width:84px"></span></label>
    <div class="ccgrid">
      <label class="ccfl">Warna teks<span class="ccrow2"><input type="color" data-cc="color" value="${f.color}" class="cccol"><input type="text" data-cc="colorhex" value="${f.color}" maxlength="7" class="ccti" style="width:96px"></span></label>
      <label class="ccfl">Lebar maks. (% gambar)<input type="number" min="0" max="100" step="1" data-cc="maxw" value="${f.maxW}" class="ccti" title="Jika teks lebih lebar, ukuran font mengecil otomatis. 0 = nonaktif."></label>
    </div>
    <div class="ccfl">Perataan teks
      <div class="ccseg">${[['left', 'Rata kiri'], ['center', 'Rata tengah'], ['right', 'Rata kanan']].map(a => `<label><input type="radio" name="ccal" data-cc="align" value="${a[0]}" ${f.align === a[0] ? 'checked' : ''}><span>${a[1]}</span></label>`).join('')}</div></div>
    <div class="ccrow">
      <label class="cctg"><input type="checkbox" data-cc="bold" ${f.bold ? 'checked' : ''}><span>Tebal</span></label>
      <label class="cctg"><input type="checkbox" data-cc="caps" ${f.caps ? 'checked' : ''}><span>HURUF KAPITAL</span></label>
    </div>
    <p class="ccsub" style="margin:0">Titik jangkar teks = tengah baris. Pada rata tengah, X = titik tengah teks.</p>`;
  }

  function syncCtl() {
    const f = ED.cfg.fields[ED.sel], cur = document.activeElement;
    const set = (p, v) => document.querySelectorAll('#ccctl [data-cc="' + p + '"]').forEach(el => { if (el !== cur) el.value = v; });
    set('x', f.x); set('y', f.y); set('size', f.size); set('color', f.color); set('colorhex', f.color); set('maxw', f.maxW);
  }
  function renderCtl() { const c = q('#ccctl'); if (c) c.innerHTML = ctlHTML(); }
  function markDirty(v) { dirty = v !== false; const d = q('#ccdirty'); if (d) d.hidden = !dirty; }

  async function drawEditor() {
    const cv = q('#cvedit'); if (!cv || !ED) return;
    if (drawing) { again = true; return; }
    drawing = true;
    try {
      const r = await renderCert(ED.cfg, edVals(), { width: 1400, canvas: cv });
      ED.tw = r.tw; ED.th = r.th;
      const tw = q('#cctw'); if (tw) tw.textContent = r.tw;
      layoutHandles(r.boxes);
      const inf = q('#cctpl');
      if (inf) inf.innerHTML = e_(ED.cfg.tplName || 'Template') + ' · ' + r.tw + ' × ' + r.th + ' px' + (r.tw < 1600 ? ' <b class="ccwarn">resolusi rendah — hasil bisa kurang tajam</b>' : '');
    } catch (er) {
      const inf = q('#cctpl'); if (inf) inf.innerHTML = '<b class="ccwarn">' + e_(er.message || er) + '</b>';
    } finally { drawing = false; if (again) { again = false; drawEditor(); } }
  }

  function layoutHandles(boxes) {
    const L = q('#ccl'); if (!L) return;
    FIELD_KEYS.forEach(k => {
      let h = L.querySelector('[data-k="' + k + '"]');
      const b = boxes[k];
      if (!b) { if (h) h.remove(); return; }
      if (!h) { h = document.createElement('div'); h.className = 'cch'; h.dataset.k = k; h.title = FIELD_LABEL[k] + ' — seret untuk memindahkan'; L.appendChild(h); }
      const pad = 0.6;
      h.style.left = (b.l - pad) + '%'; h.style.top = (b.t - pad) + '%'; h.style.width = (b.w + pad * 2) + '%'; h.style.height = (b.h + pad * 2) + '%';
      h.classList.toggle('sel', k === ED.sel);
    });
  }

  function selectField(k) {
    ED.sel = k; renderCtl();
    document.querySelectorAll('#ccl .cch').forEach(h => h.classList.toggle('sel', h.dataset.k === k));
  }

  function initEditor() {
    if (!ED || !q('#cvedit')) return;
    renderCtl(); markDirty(dirty); drawEditor(); loadIssued();
  }

  async function loadIssued() {
    const box = q('#ccissued'); if (!box) return;
    if (!sb()) { box.innerHTML = '<h3>Sertifikat terbit</h3><p class="ccsub">Daftar sertifikat yang sudah diterbitkan tersedia pada mode Supabase.</p>'; return; }
    try {
      const { data, error } = await sb().from('certificates').select('cert_no,name,program,issued_at').order('issued_at', { ascending: false }).limit(50);
      if (error) throw error;
      const rows = (data || []).map(r => `<tr><td>${e_(r.cert_no)}</td><td>${e_(r.name)}</td><td>${e_(r.program)}</td><td>${fmtDate(r.issued_at)}</td></tr>`).join('');
      box.innerHTML = `<h3>Sertifikat terbit <small class="ccinfo">(${(data || []).length} terbaru)</small></h3>` + (rows ? `<div class="tw"><table><tr><th>Nomor</th><th>Nama</th><th>Pelatihan</th><th>Tanggal</th></tr>${rows}</table></div>` : '<p class="ccsub">Belum ada peserta yang membuka sertifikat.</p>');
    } catch (er) {
      box.innerHTML = '<h3>Sertifikat terbit</h3><p class="ccsub">Belum bisa memuat daftar. Pastikan <code>supabase/certificate.sql</code> sudah dijalankan.</p>';
    }
  }

  /* ---- input panel kontrol ---- */
  function onCtl(e) {
    const t = e.target;
    if (t && t.id === 'ccfile') return onFile(t);
    const el = t && t.closest && t.closest('[data-cc]');
    if (!el || !ED) return;
    const p = el.dataset.cc, f = ED.cfg.fields[ED.sel], v = el.type === 'checkbox' ? el.checked : el.value;
    switch (p) {
      case 'on': f.on = v; renderCtl(); break;
      case 'x': case 'y': f[p] = clamp(+v, 0, 100); break;
      case 'size': f.size = clamp(Math.round(+v) || 10, 8, 800); break;
      case 'color': f.color = v; break;
      case 'colorhex': if (!/^#[0-9a-f]{6}$/i.test(v)) return; f.color = v; break;
      case 'font': f.font = v; break;
      case 'align': f.align = v; break;
      case 'bold': f.bold = v; break;
      case 'caps': f.caps = v; break;
      case 'maxw': f.maxW = clamp(+v, 0, 100); break;
      case 'real': ED.real = v === '1'; break;
      case 'sample': ED.sample = v; break;
      case 'program': ED.cfg.program = v; break;
      case 'min': ED.cfg.rule.min = clamp(Math.round(+v), 0, 100); break;
      case 'rule': ED.cfg.rule.mode = v; { const m = q('#ccmin'); if (m) m.hidden = !['both', 'kuis'].includes(v); } break;
      default: return;
    }
    syncCtl(); markDirty(); drawEditor();
  }

  function onFile(inp) {
    const file = inp.files && inp.files[0]; if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) { inp.value = ''; return toast('Format harus PNG, JPG, atau WebP', 'er'); }
    if (file.size > 20 * 1024 * 1024) { inp.value = ''; return toast('Ukuran file maksimal 20 MB', 'er'); }
    ED.file = file; ED.cfg.template = URL.createObjectURL(file); ED.cfg.tplName = file.name;
    inp.value = ''; markDirty(); drawEditor();
    toast('Template dimuat. Atur posisi teks lalu klik Simpan.', 'ok');
  }

  /* ---- seret (drag & drop) ---- */
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest && e.target.closest('.cch'); if (!h || !ED) return;
    e.preventDefault();
    const k = h.dataset.k; if (k !== ED.sel) selectField(k);
    const r = q('#ccpv').getBoundingClientRect(), f = ED.cfg.fields[k];
    drag = { k, ox: e.clientX - (r.left + f.x / 100 * r.width), oy: e.clientY - (r.top + f.y / 100 * r.height) };
    try { h.setPointerCapture(e.pointerId); } catch (er) { }
  });
  document.addEventListener('pointermove', e => {
    if (!drag || !ED) return;
    const pv = q('#ccpv'); if (!pv) { drag = null; return; }
    const r = pv.getBoundingClientRect(), f = ED.cfg.fields[drag.k];
    let x = (e.clientX - drag.ox - r.left) / r.width * 100, y = (e.clientY - drag.oy - r.top) / r.height * 100;
    x = clamp(x, 0, 100); y = clamp(y, 0, 100);
    const g = q('#ccgd'); let snap = false;
    if (f.align === 'center' && Math.abs(x - 50) < 0.7) { x = 50; snap = true; }
    if (g) g.hidden = !snap;
    f.x = Math.round(x * 10) / 10; f.y = Math.round(y * 10) / 10;
    syncCtl(); markDirty(); drawEditor();
  });
  const endDrag = () => { drag = null; const g = q('#ccgd'); if (g) g.hidden = true; };
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);
  document.addEventListener('input', onCtl);
  document.addEventListener('change', onCtl);

  /* ---- simpan ---- */
  function smallDataUrl(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const s = Math.min(1, 1800 / im.naturalWidth), cv = document.createElement('canvas');
        cv.width = Math.round(im.naturalWidth * s); cv.height = Math.round(im.naturalHeight * s);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', 0.88));
      };
      im.onerror = () => rej(new Error('Gambar tidak dapat dibaca'));
      im.src = url;
    });
  }

  async function saveCfg() {
    if (!adm()) return;
    const c = clone(ED.cfg);
    try {
      if (ED.file) {
        if (sb()) {
          const ext = ED.file.type === 'image/png' ? 'png' : ED.file.type === 'image/webp' ? 'webp' : 'jpg';
          const path = `template-${Date.now()}.${ext}`;
          const up = await sb().storage.from(BUCKET).upload(path, ED.file, { contentType: ED.file.type });
          if (up.error) throw up.error;
          c.template = sb().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        } else c.template = await smallDataUrl(ED.file);
      }
      if (sb()) {
        const { error } = await sb().from('content').upsert({ collection: 'certcfg', id: 'main', pos: 0, data: c }, { onConflict: 'collection,id' });
        if (error) throw error;
      } else if (!LS(LS_CFG, JSON.stringify(c))) throw new Error('Penyimpanan browser penuh. Gunakan gambar yang lebih kecil.');
      CFG = merge(DEF, c); ED.cfg = clone(CFG); ED.file = null; loaded = true;
      markDirty(false); drawEditor();
      toast('Pengaturan sertifikat disimpan');
    } catch (er) {
      toast('Gagal menyimpan: ' + (er.message || er) + (sb() ? ' — pastikan supabase/certificate.sql sudah dijalankan.' : ''), 'er');
    }
  }

  /* ---- aksi tombol (lewat UXA yang sudah disediakan app.js) ---- */
  window.UXA = window.UXA || {};
  Object.assign(window.UXA, {
    certpng: () => exportCert('png'),
    certpdf: () => exportCert('pdf'),
    ccsel: id => selectField(id),
    ccnd: id => { const [p, d] = id.split('|'), f = ED.cfg.fields[ED.sel]; f[p] = Math.round(clamp(f[p] + +d, 0, 100) * 10) / 10; syncCtl(); markDirty(); drawEditor(); },
    ccsave: () => saveCfg(),
    cctpl0: () => { ED.file = null; ED.cfg.template = ''; ED.cfg.tplName = DEF.tplName; markDirty(); drawEditor(); },
    ccdef: () => { ED.cfg.fields = clone(DEF.fields); renderCtl(); markDirty(); drawEditor(); toast('Posisi & gaya dikembalikan ke bawaan (belum disimpan)', 'ok'); },
    ccprev: () => openViewer(ED.cfg, { name: me.name || SAMPLE.name, program: ED.cfg.program, date: fmtDate(), number: 'SA-' + new Date().getFullYear() + '-00000' }, 'Pratinjau-Sertifikat')
  });

  /* ===================================================================== */
  /* 10. Menempel ke dash(): menu sidebar + halaman admin                   */
  /* ===================================================================== */
  const _dash = window.dash;
  window.dash = function (tab) {
    const out = _dash(tab);
    if (!me) return out;
    if (me.role === 'admin') {
      if (tab !== 'sertifikat') { ED = null; dirty = false; }
      const tpl = document.createElement('template'); tpl.innerHTML = out;
      const sbEl = tpl.content.querySelector('.sb');
      if (!sbEl) return out;
      const link = document.createElement('a');
      link.href = '#/dash/sertifikat'; link.innerHTML = ic('aw') + 'Sertifikat';
      const before = sbEl.querySelector('a[href="#/dash/data"]') || sbEl.querySelector('a[data-act="out"]');
      sbEl.insertBefore(link, before);
      if (tab === 'sertifikat') {
        sbEl.querySelectorAll('a.on').forEach(a => a.classList.remove('on'));
        link.classList.add('on');
        const dm = tpl.content.querySelector('.dm'), h2 = dm && dm.querySelector('h2');
        if (dm && h2) {
          while (h2.nextSibling) h2.nextSibling.remove();
          if (!loaded) {
            dm.insertAdjacentHTML('beforeend', '<div class="ccp"><p class="ccsub">Memuat pengaturan sertifikat…</p></div>');
            loadCfg().then(() => { if (location.hash === '#/dash/sertifikat') render(); });
          } else {
            if (!ED) { ED = { cfg: clone(CFG), sel: 'name', real: false, sample: SAMPLE.name, file: null }; dirty = false; }
            dm.insertAdjacentHTML('beforeend', adminHTML());
            setTimeout(initEditor, 0);
          }
        }
      }
      return tpl.innerHTML;
    }
    // Peserta: ringkasan juga menampilkan kartu sertifikat bila terbuka lewat aturan admin (mis. buka manual)
    if (me.role === 'peserta' && tab === '' && typeof allDone === 'function' && !allDone() && status().ok) {
      const tpl = document.createElement('template'); tpl.innerHTML = out;
      const h3 = [...tpl.content.querySelectorAll('h3')].find(x => /Rekomendasi/.test(x.textContent));
      if (h3) { const w = document.createElement('div'); w.innerHTML = window.certPanel(); h3.parentNode.insertBefore(w.firstChild, h3); return tpl.innerHTML; }
    }
    return out;
  };

  /* ===================================================================== */
  /* 11. Mulai                                                              */
  /* ===================================================================== */
  fontsReady();
  loadCfg().then(() => { if (/^#\/dash/.test(location.hash) && typeof render === 'function') render(); });
  // Mode demo: app.js sudah merender sekali sebelum file ini dimuat — render ulang agar menu muncul.
  if (typeof render === 'function' && /^#\/dash/.test(location.hash) && me) render();
})();
