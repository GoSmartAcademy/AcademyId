// Materi PDF: penampil PDF tertanam (PDF.js) + zona upload untuk admin/pengelola.
// Dimuat SEBELUM app.js; memakai global app.js (SB, me, tmp, toast, esc) hanya saat dipanggil.
(function () {
  'use strict';
  const BASE = window.SA_PDFJS_BASE || 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
  const q = (s, r) => (r || document).querySelector(s);
  const sb = () => (typeof SB !== 'undefined' && SB) ? SB : null;
  const MAXMB = () => sb() ? 10 : 2.5;               // Supabase: 10 MB (batas bucket). Mode demo: 2,5 MB (localStorage)
  const fmtSize = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1).replace('.', ',') + ' MB';

  /* ---------- muat PDF.js hanya saat dibutuhkan ---------- */
  let libP = null;
  function loadLib() {
    if (libP) return libP;
    libP = new Promise((res, rej) => {
      if (window.pdfjsLib) { pdfjsLib.GlobalWorkerOptions.workerSrc = BASE + 'pdf.worker.min.js'; return res(window.pdfjsLib); }
      const s = document.createElement('script'); s.src = BASE + 'pdf.min.js';
      s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = BASE + 'pdf.worker.min.js'; res(window.pdfjsLib); };
      s.onerror = () => rej(new Error('PDF.js gagal dimuat'));
      document.head.append(s);
    });
    libP.catch(() => { libP = null; });
    return libP;
  }
  const dataBytes = d => { const b = atob(d.split(',')[1] || ''), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const toBlobUrl = d => URL.createObjectURL(new Blob([dataBytes(d)], { type: 'application/pdf' }));

  /* ---------- HTML penampil ---------- */
  const SRC = new Map(); let seq = 0;
  const I = {
    prev: '<path d="M15 6l-6 6 6 6"/>', next: '<path d="M9 6l6 6-6 6"/>', zo: '<path d="M5 12h14"/>', zi: '<path d="M12 5v14M5 12h14"/>',
    fit: '<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>', fs: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    fx: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>', op: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>'
  };
  const svg = k => `<svg class="pvi2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
  const btn = (a, t, k) => `<button type="button" class="pvb" data-pv-a="${a}" title="${t}" aria-label="${t}">${svg(k)}</button>`;

  window.pdfBox = function (src, title, mini) {
    if (!src) return '<p>PDF belum diunggah.</p>';
    const id = 'pv' + (++seq); SRC.set(id, src);
    return `<div class="pdfv${mini ? ' pvmini' : ''}" data-pv="${id}" tabindex="0" role="group" aria-label="Penampil PDF${title ? ': ' + esc(title) : ''}">
      <div class="pvt">
        <div class="pvg">${btn('prev', 'Halaman sebelumnya', 'prev')}<span class="pvp"><input class="pvin" type="number" min="1" value="1" aria-label="Nomor halaman" inputmode="numeric"><span>/ <b class="pvn">–</b></span></span>${btn('next', 'Halaman berikutnya', 'next')}</div>
        <div class="pvg">${btn('zo', 'Perkecil', 'zo')}<span class="pvz" aria-live="polite">100%</span>${btn('zi', 'Perbesar', 'zi')}${btn('fit', 'Sesuaikan lebar', 'fit')}</div>
        <div class="pvg">${btn('fs', 'Layar penuh', 'fs')}</div>
      </div>
      <div class="pvs"><canvas class="pvc" hidden></canvas><div class="pvm">Memuat PDF…</div></div></div>`;
  };

  /* ---------- logika penampil ---------- */
  async function init(el) {
    if (el._pv) return;
    const st = el._pv = { page: 1, zoom: 1, doc: null, busy: false, again: false, w: 0 };
    const src = SRC.get(el.dataset.pv);
    try {
      const lib = await loadLib();
      st.doc = await lib.getDocument(src.startsWith('data:') ? { data: dataBytes(src) } : { url: src }).promise;
      q('.pvn', el).textContent = st.doc.numPages; q('.pvin', el).max = st.doc.numPages;
      await draw(el);
      if (window.ResizeObserver) {
        let t; new ResizeObserver(() => { const w = q('.pvs', el).clientWidth; if (Math.abs(w - st.w) < 4) return; clearTimeout(t); t = setTimeout(() => draw(el), 120); }).observe(q('.pvs', el));
      }
    } catch (e) { fallback(el, src); }
  }
  function fallback(el, src) {
    const u = src.startsWith('data:') ? toBlobUrl(src) : src;
    el.classList.add('pvfb');
    el.innerHTML = `<div class="pvt"><div class="pvg"><span class="pvnote">Penampil bawaan browser</span></div><div class="pvg"><a class="pvb pvlnk" href="${esc(u)}" target="_blank" rel="noopener" title="Buka di tab baru">${svg('op')} Buka</a></div></div><div class="pvs"><iframe src="${esc(u)}" title="PDF" style="width:100%;height:100%;border:0"></iframe></div>`;
  }
  async function draw(el) {
    const st = el._pv; if (!st || !st.doc) return;
    if (st.busy) { st.again = true; return; }
    st.busy = true;
    try {
      const pg = await st.doc.getPage(st.page), box = q('.pvs', el), c = q('canvas', el), m = q('.pvm', el);
      const w = Math.max(box.clientWidth - 2, 120); st.w = box.clientWidth;
      const base = w / pg.getViewport({ scale: 1 }).width, sc = base * st.zoom, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const vp = pg.getViewport({ scale: sc * dpr });
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      c.style.width = Math.floor(vp.width / dpr) + 'px'; c.style.height = Math.floor(vp.height / dpr) + 'px';
      await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      c.hidden = false; m.hidden = true;
      q('.pvin', el).value = st.page; q('.pvz', el).textContent = Math.round(st.zoom * 100) + '%';
      q('[data-pv-a="prev"]', el).disabled = st.page <= 1; q('[data-pv-a="next"]', el).disabled = st.page >= st.doc.numPages;
      q('[data-pv-a="zo"]', el).disabled = st.zoom <= .5; q('[data-pv-a="zi"]', el).disabled = st.zoom >= 3;
    } catch (e) { const m = q('.pvm', el); if (m) { m.hidden = false; m.textContent = 'Halaman tidak dapat ditampilkan.'; } }
    st.busy = false; if (st.again) { st.again = false; draw(el); }
  }
  const go = (el, n) => { const st = el._pv; if (!st || !st.doc) return; n = Math.min(Math.max(+n || 1, 1), st.doc.numPages); if (n === st.page) { q('.pvin', el).value = n; return; } st.page = n; q('.pvs', el).scrollTop = 0; draw(el); };
  const zoom = (el, z) => { const st = el._pv; if (!st || !st.doc) return; st.zoom = Math.min(3, Math.max(.5, Math.round(z * 100) / 100)); draw(el); };
  function toggleFs(el) {
    const on = document.fullscreenElement === el || el.classList.contains('pfs');
    if (on) { if (document.fullscreenElement) document.exitFullscreen(); el.classList.remove('pfs'); }
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => el.classList.add('pfs'));
    else el.classList.add('pfs');
    setTimeout(() => syncFs(el), 60);
  }
  const syncFs = el => { const on = document.fullscreenElement === el || el.classList.contains('pfs'); el.classList.toggle('isfs', on); const b = q('[data-pv-a="fs"]', el); if (b) { b.innerHTML = svg(on ? 'fx' : 'fs'); b.title = b.ariaLabel = on ? 'Keluar layar penuh' : 'Layar penuh'; } };
  document.addEventListener('fullscreenchange', () => document.querySelectorAll('.pdfv').forEach(syncFs));

  /* ---------- zona upload (admin) ---------- */
  const ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>';
  window.pdfField = function (k, v) {
    return `<div class="upf${v ? ' has' : ''}" data-pk="${esc(k)}"><span class="upi">${ICO}</span>
      <label class="upt"><b class="upn">${v ? 'File PDF sudah terunggah' : 'Belum ada file PDF'}</b><small class="ups">${v ? 'Klik / seret file baru untuk mengganti' : 'Klik atau seret file .pdf ke sini'} (maks ${String(MAXMB()).replace('.', ',')} MB)</small>
      <input type="file" accept="application/pdf,.pdf" data-pdfz="${esc(k)}"></label>
      <button type="button" class="btn s r upx" data-pdfx="${esc(k)}" ${v ? '' : 'hidden'}>Hapus</button></div>
      <div class="upv" data-pv-for="${esc(k)}">${v ? pdfBox(v, '', true) : ''}</div>`;
  };
  let uploading = 0; window.pdfBusy = () => uploading > 0;

  async function handle(file, k) {
    const z = q(`.upf[data-pk="${k}"]`); if (!z || !file) return;
    const set = (n, s, cls) => { q('.upn', z).textContent = n; q('.ups', z).textContent = s; z.classList.remove('err', 'busy'); if (cls) z.classList.add(cls); };
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') return set('Format tidak didukung', 'Pilih file berformat .pdf', 'err'), toast('File harus berformat PDF', 'er');
    if (file.size > MAXMB() * 1048576) return set('File terlalu besar', `Maksimal ${String(MAXMB()).replace('.', ',')} MB (file ini ${fmtSize(file.size)})`, 'err'), toast(`PDF maksimal ${String(MAXMB()).replace('.', ',')} MB`, 'er');
    const head = new TextDecoder().decode(new Uint8Array(await file.slice(0, 5).arrayBuffer()));
    if (head !== '%PDF-') return set('File bukan PDF yang valid', 'Isi file tidak dikenali sebagai PDF', 'err'), toast('File bukan PDF yang valid', 'er');
    const save = q('[data-act="sv"]'); uploading++; if (save) save.disabled = true;
    set(file.name, 'Mengunggah… ' + fmtSize(file.size), 'busy');
    try {
      let url;
      if (sb() && me) {
        const p = `${me.id}/${Date.now()}-pdf.pdf`, { error } = await SB.storage.from('media').upload(p, file, { contentType: 'application/pdf' });
        if (error) throw error; url = SB.storage.from('media').getPublicUrl(p).data.publicUrl;
      } else url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
      tmp[k] = url;
      set(file.name, `${fmtSize(file.size)} · siap disimpan`, ''); z.classList.add('has'); q('.upx', z).hidden = false;
      const pv = q(`.upv[data-pv-for="${k}"]`); pv.innerHTML = pdfBox(URL.createObjectURL(file), file.name, true);
      toast('PDF siap. Klik Simpan untuk menautkan ke bab.', 'in');
    } catch (e) { set('Upload gagal', (e && e.message) || 'Coba lagi', 'err'); toast('Upload gagal: ' + ((e && e.message) || e), 'er'); }
    uploading--; if (save && !uploading) save.disabled = false;
  }
  function remove(k) {
    const z = q(`.upf[data-pk="${k}"]`); if (!z) return; tmp[k] = '';
    z.classList.remove('has', 'err'); q('.upn', z).textContent = 'Belum ada file PDF'; q('.ups', z).textContent = 'Klik atau seret file .pdf ke sini'; q('.upx', z).hidden = true;
    q(`.upv[data-pv-for="${k}"]`).innerHTML = '';
    const i = q('input[type=file]', z); if (i) i.value = '';
  }
  // tampilkan field sesuai Tipe: pdf -> zona upload; teks/link -> kolom isi
  function syncType() {
    const t = q('#f_type'), z = q('.upf'); if (!t || !z) return;
    const pdf = t.value === 'pdf', body = q('#f_body'), pv = q('.upv', z.parentNode);
    const lab = e => e && e.previousElementSibling && e.previousElementSibling.tagName === 'LABEL' ? e.previousElementSibling : null;
    [[body, !pdf], [z, pdf], [pv, pdf], [lab(z), pdf]].forEach(([e, show]) => { if (e) e.style.display = show ? '' : 'none'; });
    if (lab(body)) lab(body).style.display = pdf ? 'none' : '';
    if (body && !pdf) { const l = lab(body); if (l) l.textContent = t.value === 'link' ? 'URL tautan (YouTube atau situs lain)' : 'Isi teks'; }
  }

  /* ---------- event & observer ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pv-a]');
    if (b) { const el = b.closest('.pdfv'), st = el && el._pv, a = b.dataset.pvA; if (a === 'fs') return toggleFs(el); if (!st || !st.doc) return;
      if (a === 'prev') go(el, st.page - 1); else if (a === 'next') go(el, st.page + 1); else if (a === 'zi') zoom(el, st.zoom + .25); else if (a === 'zo') zoom(el, st.zoom - .25); else if (a === 'fit') zoom(el, 1); return; }
    const x = e.target.closest('[data-pdfx]'); if (x) remove(x.dataset.pdfx);
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.classList.contains('pvin')) go(t.closest('.pdfv'), t.value);
    else if (t.dataset.pdfz) handle(t.files[0], t.dataset.pdfz);
    else if (t.id === 'f_type') syncType();
  });
  document.addEventListener('keydown', e => {
    const el = e.target.closest && e.target.closest('.pdfv');
    if (e.key === 'Escape') { const f = q('.pdfv.pfs'); if (f) { f.classList.remove('pfs'); syncFs(f); } return; }
    if (!el || e.target.classList.contains('pvin') || !el._pv || !el._pv.doc) return;
    const st = el._pv, k = e.key;
    if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); go(el, st.page + 1); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); go(el, st.page - 1); }
    else if (k === '+' || k === '=') { e.preventDefault(); zoom(el, st.zoom + .25); }
    else if (k === '-') { e.preventDefault(); zoom(el, st.zoom - .25); }
  });
  ['dragover', 'dragleave', 'drop'].forEach(ev => document.addEventListener(ev, e => {
    const z = e.target.closest && e.target.closest('.upf'); if (!z) return;
    e.preventDefault(); z.classList.toggle('dr', ev === 'dragover');
    if (ev === 'drop') handle(e.dataTransfer.files[0], z.dataset.pk);
  }));
  new MutationObserver(() => {
    document.querySelectorAll('.pdfv:not([data-ready])').forEach(el => { el.dataset.ready = 1; init(el); });
    const z = q('.upf:not([data-ready])'); if (z) { z.dataset.ready = 1; syncType(); }
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
