// Manajemen Pengguna (admin): kartu statistik, cari/filter, aksi massal, panel detail,
// tampilan tabel/kartu, ekspor CSV/Excel. Dimuat SEBELUM app.js; memakai variabel global app.js
// (db, me, SB, E, A, esc, ic, P, toast, save, sha256, pts, render) hanya saat dipanggil.
(function () {
  'use strict';
  const q = s => document.querySelector(s);
  const RL = { admin: 'Admin', trainer: 'Mentor', peserta: 'Peserta' };
  window.roleLabel = r => RL[r] || r || '-';

  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const S = { q: '', role: '', st: '', view: LS('sa_uview') === 'grid' ? 'grid' : 'table', sel: new Set(), lim: 25, open: null, cache: null, rs: null };

  /* ---------- helper data ---------- */
  const all = () => db.users.filter(u => !u._lb);
  const act = u => u.active !== false;
  const isMe = u => !!me && u.id === me.id;
  const byId = id => db.users.find(u => u.id === id);
  const fd = d => d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const fdt = d => d ? new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Waktu tidak tercatat';
  const sb = () => (typeof SB !== 'undefined' && SB) ? SB : null;
  const canStatus = u => !sb() || u._ha;           // kolom "active" ada di database?
  const filt = () => {
    const k = S.q.trim().toLowerCase();
    return all().filter(u =>
      (!k || (u.name || '').toLowerCase().includes(k) || (u.u || '').toLowerCase().includes(k) || (u.em || '').toLowerCase().includes(k)) &&
      (!S.role || u.role === S.role) &&
      (!S.st || (S.st === 'aktif') === act(u)));
  };

  function icons() {
    if (P.u_eye) return;
    Object.assign(P, {
      u_eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
      u_search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
      u_dl: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
      u_grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
      u_list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
      u_key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
      u_mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
      u_clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      u_copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/>'
    });
  }

  /* ---------- komponen visual ---------- */
  const PAL = [['#2563EB', '#1D4ED8'], ['#7C3AED', '#5B21B6'], ['#0891B2', '#0E7490'], ['#059669', '#047857'], ['#D97706', '#B45309'], ['#DB2777', '#9D174D'], ['#DC2626', '#991B1B'], ['#4F46E5', '#3730A3'], ['#0D9488', '#115E59'], ['#9333EA', '#6B21A8']];
  const hash = s => { let h = 0; for (const c of String(s || '?')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const ini = n => { const p = String(n || '?').trim().split(/\s+/).filter(Boolean); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); };
  const avatar = (u, sz) => {
    sz = sz || 38;
    if (u.av) return `<img class="uav" style="width:${sz}px;height:${sz}px" src="${esc(u.av)}" alt="">`;
    const c = PAL[hash(u.id || u.name) % PAL.length];
    return `<span class="uav" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz * .38)}px;background:linear-gradient(135deg,${c[0]},${c[1]})">${esc(ini(u.name))}</span>`;
  };
  const pill = u => `<span class="rp r-${esc(u.role)}">${esc(roleLabel(u.role))}</span>`;
  const stat = u => `<span class="stt ${act(u) ? 'on' : 'off'}"><i></i>${act(u) ? 'Aktif' : 'Nonaktif'}</span>`;

  /* ---------- kartu statistik ---------- */
  function statsHTML() {
    const L = all(), adm = L.filter(u => u.role === 'admin').length, mt = L.filter(u => u.role === 'trainer').length,
      ps = L.filter(u => u.role === 'peserta'), pa = ps.filter(act).length, off = L.filter(u => !act(u)).length;
    const k = (i, l, v, s, c) => `<div class="card kpi uk ${c}"><div class="ib">${ic(i)}</div><div><b>${v}</b><br><small>${l}</small>${s ? `<em>${s}</em>` : ''}</div></div>`;
    return k('us', 'Total Pengguna', L.length, off ? `${off} nonaktif` : 'Semua akun aktif', 'k1') +
      k('sh', 'Admin', adm, 'Pengelola sistem', 'k2') +
      k('aw', 'Mentor', mt, 'Pengajar & pendamping', 'k3') +
      k('chk', 'Peserta Aktif', pa, `dari ${ps.length} peserta`, 'k4');
  }

  /* ---------- daftar (tabel / kartu) ---------- */
  const actBtns = u => {
    const self = isMe(u);
    return `<button class="btn s" data-act="u_view" data-id="${u.id}" title="Lihat detail" aria-label="Lihat detail ${esc(u.name)}">${ic('u_eye')}</button>` +
      `<button class="btn s" data-act="edit" data-id="users|${u.id}" title="Edit" aria-label="Edit ${esc(u.name)}">${ic('ed')}</button>` +
      `<button class="btn s r" data-act="u_del" data-id="${u.id}" title="${self ? 'Akun Anda sendiri tidak bisa dihapus' : 'Hapus'}" aria-label="Hapus ${esc(u.name)}" ${self ? 'disabled' : ''}>${ic('tb')}</button>`;
  };
  const ck = u => `<input type="checkbox" class="uxck" data-id="${u.id}" ${isMe(u) ? 'disabled title="Akun Anda sendiri"' : ''} aria-label="Pilih ${esc(u.name)}">`;

  const rowHTML = u => `<tr data-uid="${u.id}"><td class="ckc">${ck(u)}</td>
    <td><div class="uc">${avatar(u)}<div><b>${esc(u.name) || '—'}</b>${isMe(u) ? '<small>Anda</small>' : ''}</div></div></td>
    <td>${esc(u.u) || '—'}</td><td>${pill(u)}</td><td>${stat(u)}</td><td>${fd(u.ct)}</td><td class="uact">${actBtns(u)}</td></tr>`;

  const cardHTML = u => `<div class="ucard" data-uid="${u.id}">
    <span class="ucc">${ck(u)}</span>${avatar(u, 64)}
    <h4>${esc(u.name) || '—'}</h4><div class="ush">${u.u ? '@' + esc(u.u) : '—'}</div>
    <div class="ucm">${pill(u)}${stat(u)}</div>
    <div class="ucj">Bergabung ${fd(u.ct)}</div><div class="uact">${actBtns(u)}</div></div>`;

  function listHTML() {
    const L = filt(), tot = all().length, show = L.slice(0, S.lim);
    if (!L.length) return `<div class="utw uemp">${ic('u_search')}<h4>Tidak ada pengguna yang cocok</h4><p>Coba ubah kata kunci atau filter.</p>${tot ? '<button class="btn o s" style="color:var(--n)" data-act="u_rf">Reset filter</button>' : ''}</div>`;
    const cnt = `<div class="ucnt"><span>Menampilkan <b>${show.length}</b> dari <b>${L.length}</b> pengguna${L.length !== tot ? ` (total ${tot})` : ''}</span>${S.view === 'grid' ? '<label class="usa"><input type="checkbox" id="uxall"> Pilih semua</label>' : ''}</div>`;
    const more = L.length > show.length ? `<div class="umore"><button class="btn o s" style="color:var(--n)" data-act="u_more">Tampilkan lebih banyak (${L.length - show.length})</button></div>` : '';
    if (S.view === 'grid') return cnt + `<div class="ugrid">${show.map(cardHTML).join('')}</div>` + more;
    return cnt + `<div class="tw utw"><table class="utb"><thead><tr><th class="ckc"><input type="checkbox" id="uxall" aria-label="Pilih semua"></th><th>Nama</th><th>Username</th><th>Role</th><th>Status</th><th>Bergabung</th><th class="ac">Aksi</th></tr></thead><tbody>${show.map(rowHTML).join('')}</tbody></table></div>` + more;
  }

  function paintList() { const l = q('#uxl'); if (!l) return; l.innerHTML = listHTML(); syncSel(); }
  function refresh() { if (!q('#ux')) return; q('#uxs').innerHTML = statsHTML(); paintList(); }

  /* ---------- tampilan utama (dipanggil dari tbl() di app.js) ---------- */
  window.usersView = function () {
    icons();
    const opt = (v, l, c) => `<option value="${v}" ${c === v ? 'selected' : ''}>${l}</option>`;
    setTimeout(syncSel, 0);
    return `<div id="ux" class="ux">
      <div class="uhd"><div><h3>Manajemen Pengguna</h3><p>Kelola akun, role, dan status seluruh pengguna.</p></div>
        <div class="uhb"><button class="btn o s" style="color:var(--n)" data-act="u_exp" data-id="csv" title="Ekspor daftar (terpilih / hasil filter)">${ic('u_dl')} Ekspor CSV</button>
        <button class="btn o s" style="color:var(--n)" data-act="u_exp" data-id="xls" title="Ekspor daftar (terpilih / hasil filter)">${ic('u_dl')} Ekspor Excel</button>
        <button class="btn" data-act="add" data-id="users">${ic('pl')} Tambah</button></div></div>
      <div id="uxs" class="ustat">${statsHTML()}</div>
      <div class="utl"><div class="usr">${ic('u_search')}<input id="uxq" type="search" placeholder="Cari nama atau username…" value="${esc(S.q)}" autocomplete="off" aria-label="Cari pengguna"></div>
        <select id="uxr" aria-label="Filter role">${opt('', 'Semua Role', S.role)}${opt('admin', 'Admin', S.role)}${opt('trainer', 'Mentor', S.role)}${opt('peserta', 'Peserta', S.role)}</select>
        <select id="uxt" aria-label="Filter status">${opt('', 'Semua Status', S.st)}${opt('aktif', 'Aktif', S.st)}${opt('nonaktif', 'Nonaktif', S.st)}</select>
        <div class="seg" role="group" aria-label="Mode tampilan"><button data-act="u_mode" data-id="table" class="${S.view === 'table' ? 'on' : ''}">${ic('u_list')} Tabel</button><button data-act="u_mode" data-id="grid" class="${S.view === 'grid' ? 'on' : ''}">${ic('u_grid')} Kartu</button></div></div>
      <div id="uxl">${listHTML()}</div></div>`;
  };

  /* ---------- seleksi & bar aksi massal ---------- */
  function syncSel() {
    const ids = new Set(all().map(u => u.id));
    [...S.sel].forEach(i => { if (!ids.has(i)) S.sel.delete(i); });
    document.querySelectorAll('#uxl [data-uid]').forEach(el => {
      const on = S.sel.has(el.dataset.uid); el.classList.toggle('sel', on);
      const c = el.querySelector('.uxck'); if (c) c.checked = on;
    });
    const a = q('#uxall');
    if (a) {
      const L = filt().filter(u => !isMe(u)), n = L.filter(u => S.sel.has(u.id)).length;
      a.checked = L.length > 0 && n === L.length; a.indeterminate = n > 0 && n < L.length;
    }
    bar();
  }
  function bar() {
    let b = q('#uxbar');
    if (!b) {
      b = document.createElement('div'); b.id = 'uxbar'; b.className = 'ubar'; b.setAttribute('role', 'toolbar');
      b.innerHTML = `<span class="ubc"><b id="uxbc">0</b> dipilih</span>
        <select id="ubr" aria-label="Ubah role terpilih"><option value="">Ubah Role…</option><option value="admin">Admin</option><option value="trainer">Mentor</option><option value="peserta">Peserta</option></select>
        <button class="btn s" data-act="u_bon">Aktifkan</button><button class="btn s o" data-act="u_boff">Nonaktifkan</button>
        <button class="btn s r" data-act="u_bdel">${ic('tb')} Hapus Terpilih</button>
        <button class="ubx" data-act="u_clr" title="Batal pilih" aria-label="Batal pilih">${ic('x')}</button>`;
      document.body.append(b);
    }
    q('#uxbc').textContent = S.sel.size;
    b.classList.toggle('on', !!q('#ux') && S.sel.size > 0);
  }
  window.addEventListener('hashchange', () => setTimeout(bar, 60));

  /* ---------- dialog konfirmasi ---------- */
  function ask(title, msg, ok, danger) {
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'ov ucf';
      o.innerHTML = `<div class="md"><h3>${esc(title)}</h3><p style="margin-top:8px">${msg}</p><div class="ucfb"><button class="btn o" data-r="0">Batal</button><button class="btn ${danger ? 'r' : ''}" data-r="1">${esc(ok)}</button></div></div>`;
      o.onclick = e => { const b = e.target.closest('[data-r]'); if (b || e.target === o) { o.remove(); res(!!b && b.dataset.r === '1'); } };
      document.body.append(o);
    });
  }

  /* ---------- detail (slide-over) ---------- */
  const evHTML = e => `<li><span class="tli">${ic(e.i)}</span><div><p>${esc(e.tx)}</p><small>${e.t ? fdt(e.t) : 'Waktu tidak tercatat'}</small></div></li>`;
  function drawerHTML(u) {
    const a = act(u), self = isMe(u), c = S.cache && S.cache.id === u.id ? S.cache : null;
    return `<div class="sdh"><button class="sdx" data-act="close" aria-label="Tutup">${ic('x')}</button>${avatar(u, 76)}<h3>${esc(u.name) || '—'}</h3><div class="ucm">${pill(u)}${stat(u)}</div></div>
    <div class="sdb">
      <div class="sdt"><div><b>Akun Aktif</b><small>${self ? 'Akun Anda sendiri tidak bisa dinonaktifkan' : a ? 'Matikan untuk menonaktifkan akun ini' : 'Akun nonaktif — tidak dapat masuk'}</small></div>
        <label class="sw ${self ? 'dis' : ''}"><input type="checkbox" class="uxsw" ${a ? 'checked' : ''} ${self ? 'disabled' : ''} aria-label="Akun aktif"><i></i></label></div>
      <div id="uxrs">${S.rs && S.rs.id === u.id ? S.rs.html : ''}</div>
      <dl class="sdl"><div><dt>Username</dt><dd>${esc(u.u) || '—'}</dd></div><div><dt>Email</dt><dd>${esc(u.em) || '—'}</dd></div>
        <div><dt>Role</dt><dd>${esc(roleLabel(u.role))}</dd></div><div><dt>Bergabung</dt><dd>${fd(u.ct)}</dd></div></dl>
      <div class="sds"><div><b>${c && !c.err ? c.mat : '…'}</b><small>Materi selesai</small></div><div><b>${c && !c.err ? c.quiz : '…'}</b><small>Kuis dikerjakan</small></div><div><b>${c && !c.err ? c.pts : '…'}</b><small>Total poin</small></div></div>
      <h4>Riwayat Aktivitas</h4>
      <ul class="tl">${c ? (c.err ? '<li class="mut">Riwayat tidak dapat dimuat.</li>' : c.ev.length ? c.ev.map(evHTML).join('') : '<li class="mut">Belum ada aktivitas.</li>') : '<li class="mut">Memuat riwayat…</li>'}</ul>
    </div>
    <div class="sdf"><button class="btn" data-act="u_rst" data-id="${u.id}">${ic('u_key')} Reset Password</button>
      <button class="btn o" style="color:var(--n)" data-act="edit" data-id="users|${u.id}">${ic('ed')} Edit</button>
      ${self ? '' : `<button class="btn r" data-act="u_del" data-id="${u.id}" aria-label="Hapus">${ic('tb')}</button>`}</div>`;
  }
  function fill(u) { const d = q('#modal .sod'); if (d && u) { const sc = q('#modal .sdb'), top = sc ? sc.scrollTop : 0; d.innerHTML = drawerHTML(u); const nb = q('#modal .sdb'); if (nb) nb.scrollTop = top; } }

  async function loadAct(u) {
    let mats = [], scs = [];
    try {
      if (sb()) {
        const [a, b] = await Promise.all([
          SB.from('progress').select('material_id,done_at').eq('user_id', u.id).order('done_at', { ascending: false }),
          SB.from('scores').select('quiz_id,score,updated_at').eq('user_id', u.id).order('updated_at', { ascending: false })]);
        if (a.error || b.error) throw (a.error || b.error);
        mats = a.data.map(r => ({ id: r.material_id, t: r.done_at })); scs = b.data.map(r => ({ id: r.quiz_id, s: r.score, t: r.updated_at }));
      } else {
        mats = (db.done[u.id] || []).map(id => ({ id }));
        scs = Object.entries(db.scores[u.id] || {}).filter(([k]) => k !== 't').map(([id, s]) => ({ id, s }));
      }
      const ev = [
        ...mats.map(m => ({ t: m.t, i: 'book', tx: `Menyelesaikan materi “${(db.materials.find(x => x.id === m.id) || {}).title || 'Materi'}”` })),
        ...scs.map(s => ({ t: s.t, i: 'chk', tx: `Mengerjakan kuis “${(db.quizzes.find(x => x.id === s.id) || {}).title || 'Kuis'}” — skor ${s.s}` }))
      ].sort((x, y) => (y.t ? +new Date(y.t) : 0) - (x.t ? +new Date(x.t) : 0)).slice(0, 8);
      if (u.ct) ev.push({ t: u.ct, i: 'us', tx: 'Akun dibuat / bergabung' });
      S.cache = { id: u.id, mat: mats.length, quiz: scs.length, pts: scs.reduce((a, b) => a + (+b.s || 0), 0), ev };
    } catch (e) { S.cache = { id: u.id, err: 1 }; }
    if (S.open === u.id) fill(byId(u.id));
  }
  function openDrawer(id) {
    const u = byId(id); if (!u) return;
    S.open = id; S.cache = null; S.rs = null;
    q('#modal').innerHTML = `<div class="ov so"><aside class="sod" role="dialog" aria-label="Detail pengguna"></aside></div>`;
    fill(u); loadAct(u);
  }

  /* ---------- aksi data ---------- */
  async function setActive(id, on) {
    const u = byId(id); if (!u || isMe(u)) return;
    if (!canStatus(u)) { toast('Kolom status belum ada di database. Jalankan supabase/upgrade_users.sql dulu.', 'er'); return fill(u); }
    if (!on && !(await ask('Nonaktifkan akun?', `<b>${esc(u.name)}</b> tidak akan bisa masuk sampai diaktifkan kembali.`, 'Nonaktifkan', true))) return fill(u);
    u.active = on; save();
    toast(`Akun ${u.name} ${on ? 'diaktifkan' : 'dinonaktifkan'}`, on ? 'ok' : 'in');
    refresh(); if (S.open === id) fill(u);
  }
  async function bulkStatus(on) {
    const us = [...S.sel].map(byId).filter(u => u && !isMe(u) && canStatus(u) && act(u) !== on);
    if (!us.length) return toast('Tidak ada akun yang perlu diubah', 'in');
    if (!on && !(await ask(`Nonaktifkan ${us.length} akun?`, 'Akun terpilih tidak akan bisa masuk sampai diaktifkan kembali.', 'Nonaktifkan', true))) return;
    us.forEach(u => u.active = on); save();
    toast(`${us.length} akun ${on ? 'diaktifkan' : 'dinonaktifkan'}`, on ? 'ok' : 'in'); refresh();
  }
  async function bulkRole(r) {
    const us = [...S.sel].map(byId).filter(u => u && !isMe(u) && u.role !== r);
    if (!us.length) return toast('Tidak ada perubahan: role sudah sama atau hanya akun Anda yang dipilih', 'in');
    if (!(await ask('Ubah role?', `${us.length} pengguna akan diubah menjadi <b>${esc(roleLabel(r))}</b>.`, 'Ubah Role'))) return;
    us.forEach(u => { u.role = r; if (!sb() && r === 'admin' && u.p) { u.ph = sha256(u.p); u.p = ''; } });
    save(); toast(`${us.length} pengguna kini berperan ${roleLabel(r)}`); refresh();
  }
  async function delUsers(ids) {
    ids = ids.filter(i => me && i !== me.id);
    if (!ids.length) return toast('Akun Anda sendiri tidak bisa dihapus', 'er');
    const names = ids.map(i => (byId(i) || {}).name);
    if (sb()) {
      const { error } = await SB.rpc('admin_delete_users', { ids });
      if (error) return toast('Gagal menghapus: ' + (/admin_delete_users|function/i.test(error.message) ? 'jalankan supabase/upgrade_users.sql dulu' : error.message), 'er');
    }
    db.users = db.users.filter(u => !ids.includes(u.id));
    ids.forEach(i => { delete db.done[i]; delete db.scores[i]; S.sel.delete(i); });
    if (!sb()) save();
    toast(ids.length === 1 ? `Pengguna “${names[0]}” dihapus` : `${ids.length} pengguna dihapus`);
    refresh();
  }
  const tempPw = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
  async function resetPw(id) {
    const u = byId(id); if (!u) return;
    if (sb()) {
      if (!u.em) return toast('Email pengguna belum tersedia. Jalankan supabase/upgrade_users.sql dulu.', 'er');
      if (!(await ask('Reset password?', `Tautan reset kata sandi akan dikirim ke <b>${esc(u.em)}</b>.`, 'Kirim Tautan'))) return;
      const { error } = await SB.auth.resetPasswordForEmail(u.em, { redirectTo: location.origin + location.pathname });
      if (error) return toast('Gagal mengirim: ' + error.message, 'er');
      S.rs = { id, html: `<div class="rsb">${ic('u_mail')}<div><b>Tautan terkirim</b><small>Email reset kata sandi dikirim ke ${esc(u.em)}.</small></div></div>` };
      toast('Tautan reset dikirim ke ' + u.em);
    } else {
      if (!(await ask('Reset password?', `Password <b>${esc(u.name)}</b> akan diganti dengan password sementara.`, 'Reset'))) return;
      const t = tempPw(); u.p = t; if (u.role === 'admin') { u.ph = sha256(t); u.p = ''; } save();
      S.rs = { id, html: `<div class="rsb">${ic('u_key')}<div><b>Password sementara</b><code>${t}</code><button class="btn s o" style="color:var(--n)" data-act="u_copy" data-id="${t}">${ic('u_copy')} Salin</button><small>Catat sekarang; password ini tidak ditampilkan lagi.</small></div></div>` };
      toast('Password direset');
    }
    if (S.open === id) fill(u);
  }

  /* ---------- ekspor ---------- */
  const cs = v => { v = v == null ? '' : v; if (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + String(v).replace(/"/g, '""') + '"'; };
  function dl(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function exportUsers(fmt) {
    const L = S.sel.size ? [...S.sel].map(byId).filter(Boolean) : filt();
    if (!L.length) return toast('Tidak ada data untuk diekspor', 'er');
    const rows = [['Nama', 'Username', 'Email', 'Role', 'Status', 'Bergabung', 'Total Poin'],
      ...L.map(u => [u.name || '', u.u || '', u.em || '', roleLabel(u.role), act(u) ? 'Aktif' : 'Nonaktif', u.ct ? new Date(u.ct).toLocaleDateString('id-ID') : '', pts(u.id)])];
    const nm = 'pengguna-smart-academy-' + new Date().toISOString().slice(0, 10);
    if (fmt === 'csv') dl(new Blob(['\uFEFF' + rows.map(r => r.map(cs).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), nm + '.csv');
    else {
      const sf = v => (typeof v === 'string' && /^[=+\-@]/.test(v)) ? "'" + v : v;
      const h = '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table border="1">' +
        rows.map((r, i) => '<tr>' + r.map(c => `<${i ? 'td' : 'th'}>${esc(sf(c))}</${i ? 'td' : 'th'}>`).join('') + '</tr>').join('') + '</table></body></html>';
      dl(new Blob([h], { type: 'application/vnd.ms-excel;charset=utf-8' }), nm + '.xls');
    }
    toast(`${L.length} pengguna diekspor ke ${fmt === 'csv' ? 'CSV' : 'Excel'}`);
  }

  /* ---------- daftar aksi (data-act) ---------- */
  window.UXA = {
    u_view: id => openDrawer(id),
    u_mode: id => { S.view = id === 'grid' ? 'grid' : 'table'; LS('sa_uview', S.view); document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.id === S.view)); paintList(); },
    u_more: () => { S.lim += 25; paintList(); },
    u_rf: () => { S.q = ''; S.role = ''; S.st = ''; S.lim = 25; const a = q('#uxq'), b = q('#uxr'), c = q('#uxt'); if (a) a.value = ''; if (b) b.value = ''; if (c) c.value = ''; paintList(); },
    u_clr: () => { S.sel.clear(); syncSel(); },
    u_bon: () => bulkStatus(true),
    u_boff: () => bulkStatus(false),
    u_bdel: async () => {
      const ids = [...S.sel].filter(i => me && i !== me.id); if (!ids.length) return;
      if (await ask(`Hapus ${ids.length} pengguna?`, 'Akun terpilih beserta progres dan nilainya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.', 'Hapus Terpilih', true)) delUsers(ids);
    },
    u_del: async id => {
      const u = byId(id); if (!u) return;
      if (isMe(u)) return toast('Akun Anda sendiri tidak bisa dihapus', 'er');
      if (!(await ask('Hapus pengguna?', `Akun <b>${esc(u.name)}</b> beserta progres dan nilainya akan dihapus permanen.`, 'Hapus', true))) return;
      await delUsers([id]);
      if (S.open === id) { S.open = null; A.close(); }
    },
    u_rst: id => resetPw(id),
    u_exp: fmt => exportUsers(fmt),
    u_copy: t => { try { navigator.clipboard.writeText(t).then(() => toast('Password disalin')); } catch (e) { toast('Salin manual dari kotak di atas', 'in'); } }
  };

  /* ---------- event global ---------- */
  document.addEventListener('input', e => { if (e.target.id === 'uxq') { S.q = e.target.value; S.lim = 25; paintList(); } });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'uxr') { S.role = t.value; S.lim = 25; paintList(); }
    else if (t.id === 'uxt') { S.st = t.value; S.lim = 25; paintList(); }
    else if (t.classList.contains('uxck')) { t.checked ? S.sel.add(t.dataset.id) : S.sel.delete(t.dataset.id); syncSel(); }
    else if (t.id === 'uxall') { filt().filter(u => !isMe(u)).forEach(u => t.checked ? S.sel.add(u.id) : S.sel.delete(u.id)); syncSel(); }
    else if (t.classList.contains('uxsw')) setActive(S.open, t.checked);
    else if (t.id === 'ubr') { const v = t.value; t.value = ''; if (v) bulkRole(v); }
  });
  document.addEventListener('click', e => { if (e.target.classList && e.target.classList.contains('so')) { S.open = null; A.close(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && q('#modal .sod') && !q('.ucf')) { S.open = null; A.close(); } });
})();
