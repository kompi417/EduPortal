/**
 * ============================================================================
 * EDUPORTAL API CLIENT (GAS-PRO-API + GAS-SCALE-TURBO)
 * ============================================================================
 * - Zero google.script.run; pure fetch() CORS-safe (Content-Type: text/plain)
 * - SWR Cache (RAM + localStorage) untuk render 0ms instan antar menu
 * - Deduplikasi request in-flight & writeEpoch invalidation
 * - Drain antrean email asinkron otomatis saat server mengembalikan res.nq > 0
 * - Fallback Mode Demo Lokal otomatis jika GAS_URL masih placeholder
 * ============================================================================
 */
window.EduAPI = (function () {
  const SESSION_KEY = 'eduportal_session_v1';
  const CACHE_PREFIX = 'eduportal_swr_';
  const DEMO_DB_KEY = 'eduportal_demo_db_v1';

  const _mem = {};
  const _inflight = {};
  let _writeEpoch = 0;

  function getGasUrl() {
    return (window.EDUPORTAL_CONFIG && window.EDUPORTAL_CONFIG.GAS_URL) || '';
  }

  function isDemoMode() {
    const u = getGasUrl();
    return !u || u.indexOf('GANTI_DENGAN_ID_DEPLOYMENT') > -1 || u.indexOf('script.google.com') === -1;
  }

  function getToken() {
    try { return localStorage.getItem(SESSION_KEY) || ''; } catch (e) { return ''; }
  }

  function setToken(t) {
    try {
      if (t) localStorage.setItem(SESSION_KEY, t);
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }

  // SWR Cache Helpers
  function cacheKey(action, data) {
    return CACHE_PREFIX + action + '|' + JSON.stringify(data || {});
  }

  function getCached(action, data, maxAgeMs) {
    const k = cacheKey(action, data);
    const now = Date.now();
    let entry = _mem[k];
    if (!entry) {
      try {
        const raw = localStorage.getItem(k);
        if (raw) { entry = JSON.parse(raw); _mem[k] = entry; }
      } catch (e) {}
    }
    if (!entry) return null;
    if (maxAgeMs && (now - entry.t) > maxAgeMs) return { data: entry.d, stale: true };
    return { data: entry.d, stale: false };
  }

  function setCached(action, data, val) {
    const k = cacheKey(action, data);
    const entry = { t: Date.now(), d: val };
    _mem[k] = entry;
    try { localStorage.setItem(k, JSON.stringify(entry)); } catch (e) {}
  }

  function clearCacheByPrefix(prefix) {
    Object.keys(_mem).forEach(function (k) {
      if (!prefix || k.indexOf(CACHE_PREFIX + prefix) === 0) delete _mem[k];
    });
    try {
      const rm = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf(CACHE_PREFIX + (prefix || '')) === 0) rm.push(k);
      }
      rm.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
  }

  // Kompresi gambar bukti bayar di sisi browser (<5MB)
  function compressImage(file, maxW, quality) {
    maxW = maxW || 1280;
    quality = quality || 0.78;
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('File kosong'));
      if (file.type === 'application/pdf') {
        if (file.size > 5 * 1024 * 1024) return reject(new Error('Ukuran PDF maksimal 5 MB.'));
        const r = new FileReader();
        r.onload = function () {
          resolve({ base64: String(r.result).split(',')[1], mimeType: file.type, fileName: file.name, dataUrl: r.result });
        };
        r.onerror = reject;
        r.readAsDataURL(file);
        return;
      }
      const reader = new FileReader();
      reader.onload = function (ev) {
        const img = new Image();
        img.onload = function () {
          const ratio = Math.min(1, maxW / img.width);
          const w = Math.round(img.width * ratio);
          const h = Math.round(img.height * ratio);
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve({ base64: dataUrl.split(',')[1], mimeType: 'image/jpeg', fileName: file.name.replace(/\.[^.]+$/, '.jpg'), dataUrl: dataUrl });
        };
        img.onerror = function () { reject(new Error('Gagal memproses gambar.')); };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // Real GAS Fetch (CORS-safe POST text/plain)
  async function rawCall(action, data, opts) {
    if (isDemoMode()) return demoDispatch(action, data || {}, getToken());

    const token = (opts && opts.token !== undefined) ? opts.token : getToken();
    const res = await fetch(getGasUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // WAJIB anti-preflight CORS
      body: JSON.stringify({ action: action, data: data || {}, token: token })
    });
    const json = await res.json();
    // Jika backend menunda email ke queue, drain diam-diam di background
    if (json && json.nq > 0 && action !== 'notif.drain') {
      setTimeout(function () {
        fetch(getGasUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'notif.drain', data: {} })
        }).catch(function () {});
      }, 200);
    }
    return json;
  }

  // Deduplikasi in-flight + writeEpoch
  async function call(action, data, opts) {
    opts = opts || {};
    const isRead = /^(public\.boot|catalog\.|module\.|cert\.verify|learner\.boot|admin\.boot|admin\.settingsGet|admin\.reportsData|learning\.getModule|auth\.me)/i.test(action);
    if (!isRead) {
      _writeEpoch++;
      const res = await rawCall(action, data, opts);
      if (res && res.success) {
        if (/^(learning|profile|checkout|cert\.issue)/i.test(action)) clearCacheByPrefix('learner.boot');
        if (/^(admin|checkout|auth\.register|cert\.issue)/i.test(action)) clearCacheByPrefix('admin.boot');
        if (/^(admin\.module|admin\.lesson|admin\.announcement|admin\.settings|admin\.clearCache)/i.test(action)) clearCacheByPrefix('public.boot');
      }
      return res;
    }

    const k = _writeEpoch + '|' + action + '|' + JSON.stringify(data || {});
    if (_inflight[k]) return _inflight[k];
    const p = rawCall(action, data, opts).then(function (res) {
      if (res && res.success && !opts.noCache) setCached(action, data, res.data);
      return res;
    });
    _inflight[k] = p;
    p.finally(function () { delete _inflight[k]; });
    return p;
  }

  /**
   * Stale-While-Revalidate helper:
   * - Kembalikan cache instan (0ms!) jika tersedia via onData(cached, true)
   * - Diam-diam ambil data terbaru di background lalu panggil onData(fresh, false)
   */
  async function swr(action, data, onData, opts) {
    const c = getCached(action, data, (opts && opts.maxAgeMs) || 300000);
    if (c && c.data && onData) {
      onData(c.data, true);
    }
    try {
      const res = await call(action, data, opts);
      if (res && res.success) {
        if (onData) onData(res.data, false);
        return res;
      }
      return res;
    } catch (err) {
      return { success: false, message: err.message || 'Gagal menghubungi server.' };
    }
  }

  // ==========================================================================
  // DEMO LOCAL ENGINE (berjalan instan 0ms saat GAS_URL masih placeholder)
  // ==========================================================================
  function loadDemoDB() {
    try {
      const raw = localStorage.getItem(DEMO_DB_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    const db = window.EDUPORTAL_DEMO_SEED();
    saveDemoDB(db);
    return db;
  }

  function saveDemoDB(db) {
    try { localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db)); } catch (e) {}
  }

  function resetDemoDB() {
    const db = window.EDUPORTAL_DEMO_SEED();
    saveDemoDB(db);
    clearCacheByPrefix('');
    return db;
  }

  function demoTokenUser(db, token) {
    if (!token || token.indexOf('DEMO:') !== 0) return null;
    const email = token.slice(5);
    return db.users.find(function (u) { return u.email === email; }) || null;
  }

  function demoDispatch(action, data, token) {
    const db = loadDemoDB();
    const ok = function (d) { return { success: true, data: d, ms: 4, demo: true }; };
    const fail = function (m, code) { return { success: false, message: m, code: code, ms: 3, demo: true }; };
    const rand = function (n) { return Math.random().toString(36).slice(2, 2 + n).toUpperCase(); };

    const enrichModules = function () {
      return db.modules.filter(function (m) { return m.status_aktif !== false; }).map(function (m) {
        const ls = db.lessons.filter(function (l) { return l.id_modul === m.id_modul && l.status_aktif !== false; });
        return Object.assign({}, m, {
          jumlah_materi: ls.length,
          jumlah_file: ls.filter(function (l) { return !!l.url_file_pendukung; }).length,
          has_preview: ls.some(function (l) { return !!l.is_preview; })
        });
      });
    };

    if (action === 'ping') return ok({ status: 'demo', version: '1.0.0' });
    if (action === 'public.boot') {
      return ok({
        modules: enrichModules(),
        pengumuman: db.announcements.filter(function (a) { return a.status_aktif !== false; }),
        stats: { total_modul: db.modules.length, total_peserta: 1240 + db.users.length, total_sertifikat: 310 + db.certificates.length },
        settings: db.settings
      });
    }
    if (action === 'catalog.list') {
      let list = enrichModules();
      if (data.kategori && data.kategori !== 'Semua') list = list.filter(function (m) { return m.kategori === data.kategori; });
      if (data.q) {
        const q = data.q.toLowerCase();
        list = list.filter(function (m) { return (m.judul_modul + ' ' + m.deskripsi + ' ' + m.kategori).toLowerCase().indexOf(q) > -1; });
      }
      return ok(list);
    }
    if (action === 'module.detail') {
      const m = enrichModules().find(function (x) { return x.id_modul === data.id_modul; });
      if (!m) return fail('Modul tidak ditemukan.');
      const ls = db.lessons.filter(function (l) { return l.id_modul === m.id_modul && l.status_aktif !== false; }).sort(function (a, b) { return a.urutan - b.urutan; }).map(function (l) {
        return { id_materi: l.id_materi, judul_materi: l.judul_materi, urutan: l.urutan, deskripsi: l.deskripsi, is_preview: !!l.is_preview, url_video: l.is_preview ? l.url_video : '', has_file: !!l.url_file_pendukung };
      });
      return ok({ module: m, lessons: ls });
    }
    if (action === 'cert.verify') {
      const q = String(data.code || '').trim().toUpperCase();
      const c = db.certificates.find(function (x) { return x.nomor_sertifikat.toUpperCase() === q || x.kode_verifikasi.toUpperCase() === q; });
      return ok(c ? { valid: true, certificate: c } : { valid: false, query: q });
    }
    if (action === 'auth.login') {
      const em = String(data.email || '').toLowerCase().trim();
      const u = db.users.find(function (x) { return x.email === em; });
      if (!u || (u.demo_pass && data.password !== u.demo_pass)) return fail('Email atau kata sandi salah. (Demo: budi@demo.id / demo12345 atau admin@demo.id / admin12345)');
      const safe = Object.assign({}, u); delete safe.demo_pass;
      return ok({ token: 'DEMO:' + u.email, user: safe });
    }
    if (action === 'auth.register') {
      const em = String(data.email || '').toLowerCase().trim();
      if (db.users.some(function (x) { return x.email === em; })) return fail('Email sudah terdaftar.');
      const u = { id_user: 'USR-' + rand(6), nama: data.nama, email: em, no_wa: data.no_wa, role: 'peserta', demo_pass: data.password, tanggal_daftar: new Date().toISOString(), status_akun: 'Aktif' };
      db.users.push(u); saveDemoDB(db);
      const safe = Object.assign({}, u); delete safe.demo_pass;
      return ok({ token: 'DEMO:' + u.email, user: safe });
    }
    if (action === 'auth.forgotOtp') return ok({ sent: true, message: 'Mode Demo: gunakan OTP 123456 untuk uji reset password.' });
    if (action === 'auth.resetPassword') {
      if (String(data.otp) !== '123456') return fail('Kode OTP tidak valid (Demo: gunakan 123456).');
      const u = db.users.find(function (x) { return x.email === String(data.email).toLowerCase().trim(); });
      if (u) { u.demo_pass = data.newPassword; saveDemoDB(db); }
      return ok({ message: 'Kata sandi diperbarui (Demo).' });
    }

    const user = demoTokenUser(db, token);
    if (!user) return fail('Silakan masuk terlebih dahulu.', 'UNAUTHORIZED');
    const safeU = Object.assign({}, user); delete safeU.demo_pass;

    if (action === 'auth.me') return ok(safeU);
    if (action === 'auth.logoutAll') return ok({ loggedOut: true });
    if (action === 'profile.update') {
      user.nama = data.nama || user.nama;
      user.no_wa = data.no_wa || user.no_wa;
      saveDemoDB(db);
      return ok({ message: 'Profil berhasil diperbarui.', user: { nama: user.nama, no_wa: user.no_wa } });
    }
    if (action === 'profile.changePassword') {
      if (user.demo_pass && data.oldPassword !== user.demo_pass) return fail('Kata sandi lama tidak sesuai.');
      user.demo_pass = data.newPassword; saveDemoDB(db);
      return ok({ message: 'Kata sandi berhasil diperbarui.' });
    }
    if (action === 'learner.boot') {
      const cat = enrichModules();
      const myAcc = db.access.filter(function (a) { return a.id_user === user.id_user && a.status_akses.indexOf('Aktif') > -1; });
      const ownedIds = myAcc.map(function (a) { return a.id_modul; });
      const myCerts = db.certificates.filter(function (c) { return c.id_user === user.id_user; });
      const myTrx = db.transactions.filter(function (t) { return t.id_user === user.id_user; }).sort(function (a, b) { return String(b.tanggal_bayar).localeCompare(String(a.tanggal_bayar)); });
      const ownedModules = cat.filter(function (m) { return ownedIds.indexOf(m.id_modul) > -1; }).map(function (m) {
        const done = db.progress.filter(function (p) { return p.id_user === user.id_user && p.id_modul === m.id_modul && p.status_selesai; }).length;
        const pct = m.jumlah_materi ? Math.min(100, Math.round((done / m.jumlah_materi) * 100)) : 0;
        return Object.assign({}, m, {
          materi_selesai: done,
          progres_pct: pct,
          sertifikat: myCerts.find(function (c) { return c.id_modul === m.id_modul; }) || null
        });
      });
      const totalL = ownedModules.reduce(function (s, m) { return s + m.jumlah_materi; }, 0);
      const doneL = ownedModules.reduce(function (s, m) { return s + m.materi_selesai; }, 0);
      const avgPct = ownedModules.length ? Math.round(ownedModules.reduce(function (s, m) { return s + m.progres_pct; }, 0) / ownedModules.length) : 0;
      return ok({
        user: safeU,
        catalog: cat,
        ownedModules: ownedModules,
        ownedIds: ownedIds,
        transactions: myTrx,
        certificates: myCerts,
        pengumuman: db.announcements.filter(function (a) { return a.status_aktif !== false; }),
        settings: db.settings,
        summary: {
          modul_dimiliki: ownedModules.length,
          progres_rata_rata: avgPct,
          materi_selesai: doneL,
          total_materi: totalL,
          sertifikat_terbit: myCerts.length,
          menunggu_bayar: myTrx.filter(function (t) { return t.status_bayar === 'Menunggu'; }).length
        }
      });
    }
    if (action === 'checkout.create') {
      const m = db.modules.find(function (x) { return x.id_modul === data.id_modul; });
      if (!m) return fail('Modul tidak ditemukan.');
      const pending = db.transactions.find(function (t) { return t.id_user === user.id_user && t.id_modul === data.id_modul && t.status_bayar === 'Menunggu'; });
      if (pending) return ok({ transaction: pending, reused: true });
      const trx = {
        id_transaksi: 'TRX-' + rand(6),
        kode_invoice: 'INV-20261222-' + Math.floor(1000 + Math.random() * 9000),
        id_user: user.id_user,
        id_modul: m.id_modul,
        nominal: m.harga,
        metode_bayar: data.metode_bayar || 'Transfer Bank BCA',
        url_bukti_bayar: '',
        status_bayar: 'Menunggu',
        tanggal_bayar: new Date().toISOString(),
        tanggal_verifikasi: '',
        diverifikasi_oleh: '',
        catatan_admin: ''
      };
      db.transactions.unshift(trx); saveDemoDB(db);
      return ok({ transaction: trx, reused: false });
    }
    if (action === 'checkout.uploadProof') {
      const t = db.transactions.find(function (x) { return x.id_transaksi === data.id_transaksi; });
      if (!t) return fail('Transaksi tidak ditemukan.');
      t.url_bukti_bayar = data.previewDataUrl || ('data:' + (data.mimeType || 'image/jpeg') + ';base64,' + data.fileBase64);
      t.status_bayar = 'Menunggu';
      t.metode_bayar = data.metode_bayar || t.metode_bayar;
      t.catatan_admin = '';
      t.tanggal_bayar = new Date().toISOString();
      saveDemoDB(db);
      return ok({ message: 'Bukti pembayaran berhasil diunggah (Mode Demo).', url_bukti_bayar: t.url_bukti_bayar });
    }
    if (action === 'learning.getModule') {
      const owned = user.role === 'admin' || db.access.some(function (a) { return a.id_user === user.id_user && a.id_modul === data.id_modul && a.status_akses.indexOf('Aktif') > -1; });
      if (!owned) return fail('Akses modul terkunci. Silakan beli modul ini terlebih dahulu.', 'LOCKED_MODULE');
      const m = db.modules.find(function (x) { return x.id_modul === data.id_modul; });
      const ls = db.lessons.filter(function (l) { return l.id_modul === data.id_modul && l.status_aktif !== false; }).sort(function (a, b) { return a.urutan - b.urutan; }).map(function (l) {
        const pr = db.progress.find(function (p) { return p.id_user === user.id_user && p.id_materi === l.id_materi; }) || {};
        return Object.assign({}, l, { status_selesai: !!pr.status_selesai, catatan_pribadi: pr.catatan_pribadi || '' });
      });
      const done = ls.filter(function (l) { return l.status_selesai; }).length;
      const cert = db.certificates.find(function (c) { return c.id_user === user.id_user && c.id_modul === data.id_modul; }) || null;
      return ok({ module: m, lessons: ls, done_count: done, total_count: ls.length, progres_pct: ls.length ? Math.round((done / ls.length) * 100) : 0, certificate: cert });
    }
    if (action === 'learning.toggleComplete') {
      let pr = db.progress.find(function (p) { return p.id_user === user.id_user && p.id_materi === data.id_materi; });
      if (pr) { pr.status_selesai = !!data.status_selesai; pr.updated_at = new Date().toISOString(); }
      else { db.progress.push({ id_progres: 'PRG-' + rand(5), id_user: user.id_user, id_modul: data.id_modul, id_materi: data.id_materi, status_selesai: !!data.status_selesai, catatan_pribadi: '', updated_at: new Date().toISOString() }); }
      saveDemoDB(db);
      return ok({ status_selesai: !!data.status_selesai });
    }
    if (action === 'learning.saveNote') {
      let pr = db.progress.find(function (p) { return p.id_user === user.id_user && p.id_materi === data.id_materi; });
      if (pr) { pr.catatan_pribadi = data.catatan_pribadi; pr.updated_at = new Date().toISOString(); }
      else { db.progress.push({ id_progres: 'PRG-' + rand(5), id_user: user.id_user, id_modul: data.id_modul, id_materi: data.id_materi, status_selesai: false, catatan_pribadi: data.catatan_pribadi, updated_at: new Date().toISOString() }); }
      saveDemoDB(db);
      return ok({ saved: true });
    }
    if (action === 'cert.issue') {
      const existing = db.certificates.find(function (c) { return c.id_user === user.id_user && c.id_modul === data.id_modul; });
      if (existing) return ok({ certificate: existing, existed: true });
      const m = db.modules.find(function (x) { return x.id_modul === data.id_modul; });
      const ls = db.lessons.filter(function (l) { return l.id_modul === data.id_modul && l.status_aktif !== false; });
      const done = db.progress.filter(function (p) { return p.id_user === user.id_user && p.id_modul === data.id_modul && p.status_selesai; }).length;
      if (!ls.length || done < ls.length) return fail('Selesaikan 100% materi modul (' + done + '/' + ls.length + ') terlebih dahulu.');
      const seq = ('0000' + (db.certificates.length + 1)).slice(-4);
      const cert = {
        id_sertifikat: 'CRT-' + rand(6),
        nomor_sertifikat: (db.settings.CERT_PREFIX || 'CRT-2026') + '-' + data.id_modul.replace(/[^A-Z0-9]/gi, '').slice(0, 6) + '-' + seq,
        id_user: user.id_user,
        id_modul: data.id_modul,
        nama_peserta: user.nama,
        judul_modul: m.judul_modul,
        tanggal_terbit: '22 Des 2026',
        kode_verifikasi: 'EDU' + rand(7),
        url_pdf_sertifikat: ''
      };
      db.certificates.unshift(cert); saveDemoDB(db);
      return ok({ certificate: cert, existed: false });
    }

    if (user.role !== 'admin') return fail('Akses ditolak. Khusus Admin.', 'FORBIDDEN');

    if (action === 'admin.boot' || action === 'admin.reportsData') {
      const appTrx = db.transactions.filter(function (t) { return t.status_bayar === 'Disetujui'; });
      const salesByModule = {};
      appTrx.forEach(function (t) {
        const m = db.modules.find(function (x) { return x.id_modul === t.id_modul; });
        const k = m ? m.judul_modul : t.id_modul;
        salesByModule[k] = (salesByModule[k] || 0) + Number(t.nominal);
      });
      const progressSummary = db.access.map(function (a) {
        const u = db.users.find(function (x) { return x.id_user === a.id_user; }) || {};
        const m = db.modules.find(function (x) { return x.id_modul === a.id_modul; }) || {};
        const tot = db.lessons.filter(function (l) { return l.id_modul === a.id_modul && l.status_aktif !== false; }).length;
        const done = db.progress.filter(function (p) { return p.id_user === a.id_user && p.id_modul === a.id_modul && p.status_selesai; }).length;
        return { id_user: a.id_user, nama_peserta: u.nama || '-', email_peserta: u.email || '-', id_modul: a.id_modul, judul_modul: m.judul_modul || a.id_modul, materi_selesai: done, total_materi: tot, progres_pct: tot ? Math.round((done / tot) * 100) : 0, tanggal_aktif: a.tanggal_aktif };
      });
      return ok({
        kpi: {
          total_pendapatan: appTrx.reduce(function (s, t) { return s + Number(t.nominal); }, 0),
          total_peserta: db.users.filter(function (u) { return u.role !== 'admin'; }).length,
          transaksi_menunggu: db.transactions.filter(function (t) { return t.status_bayar === 'Menunggu'; }).length,
          sertifikat_terbit: db.certificates.length,
          total_modul: db.modules.length
        },
        salesByModule: salesByModule,
        modules: db.modules.map(function (m) {
          const ls = db.lessons.filter(function (l) { return l.id_modul === m.id_modul; }).sort(function (a, b) { return a.urutan - b.urutan; });
          const buyers = db.access.filter(function (a) { return a.id_modul === m.id_modul; }).length;
          return Object.assign({}, m, { jumlah_materi: ls.length, jumlah_peserta: buyers, lessons: ls });
        }),
        transactions: db.transactions.map(function (t) {
          const u = db.users.find(function (x) { return x.id_user === t.id_user; }) || {};
          const m = db.modules.find(function (x) { return x.id_modul === t.id_modul; }) || {};
          return Object.assign({}, t, { nama_peserta: u.nama || '-', email_peserta: u.email || '-', no_wa_peserta: u.no_wa || '-', judul_modul: m.judul_modul || t.id_modul });
        }),
        users: db.users.map(function (u) {
          const safe = Object.assign({}, u); delete safe.demo_pass;
          safe.modul_dimiliki = db.access.filter(function (a) { return a.id_user === u.id_user; }).length;
          return safe;
        }),
        progressSummary: progressSummary,
        certificates: db.certificates,
        announcements: db.announcements,
        system: { gmail_quota_remaining: 88, version: '1.0.0-demo' }
      });
    }
    if (action === 'admin.verifyPayment') {
      const t = db.transactions.find(function (x) { return x.id_transaksi === data.id_transaksi; });
      if (!t) return fail('Transaksi tidak ditemukan.');
      t.status_bayar = data.decision === 'approve' ? 'Disetujui' : 'Ditolak';
      t.tanggal_verifikasi = new Date().toISOString();
      t.diverifikasi_oleh = user.email;
      t.catatan_admin = data.catatan_admin || '';
      if (data.decision === 'approve') {
        if (!db.access.some(function (a) { return a.id_user === t.id_user && a.id_modul === t.id_modul; })) {
          db.access.push({ id_akses: 'AKS-' + rand(6), id_user: t.id_user, id_modul: t.id_modul, id_transaksi: t.id_transaksi, tanggal_aktif: new Date().toISOString(), status_akses: 'Aktif Seumur Hidup' });
        }
      }
      saveDemoDB(db);
      return ok({ message: data.decision === 'approve' ? 'Pembayaran disetujui & akses seumur hidup aktif!' : 'Pembayaran ditolak.' });
    }
    if (action === 'admin.moduleSave') {
      if (data.id_modul) {
        const idx = db.modules.findIndex(function (m) { return m.id_modul === data.id_modul; });
        if (idx > -1) db.modules[idx] = Object.assign({}, db.modules[idx], data);
      } else {
        db.modules.push(Object.assign({}, data, { id_modul: 'MOD-' + rand(5), status_aktif: data.status_aktif !== false }));
      }
      saveDemoDB(db);
      return ok({ message: 'Modul berhasil disimpan.' });
    }
    if (action === 'admin.moduleToggle') {
      const m = db.modules.find(function (x) { return x.id_modul === data.id_modul; });
      if (m) m.status_aktif = !!data.status_aktif;
      saveDemoDB(db);
      return ok({ message: 'Status modul diperbarui.' });
    }
    if (action === 'admin.lessonSave') {
      if (data.id_materi) {
        const idx = db.lessons.findIndex(function (l) { return l.id_materi === data.id_materi; });
        if (idx > -1) db.lessons[idx] = Object.assign({}, db.lessons[idx], data);
      } else {
        db.lessons.push(Object.assign({}, data, { id_materi: 'MAT-' + rand(5), status_aktif: true }));
      }
      saveDemoDB(db);
      return ok({ message: 'Materi berhasil disimpan.' });
    }
    if (action === 'admin.lessonDelete') {
      const l = db.lessons.find(function (x) { return x.id_materi === data.id_materi; });
      if (l) l.status_aktif = false;
      saveDemoDB(db);
      return ok({ message: 'Materi dinonaktifkan.' });
    }
    if (action === 'admin.userToggleStatus') {
      const u = db.users.find(function (x) { return x.id_user === data.id_user; });
      if (u) u.status_akun = data.status_akun;
      saveDemoDB(db);
      return ok({ message: 'Status akun diperbarui.' });
    }
    if (action === 'admin.announcementSave') {
      if (data.id_pengumuman) {
        const idx = db.announcements.findIndex(function (a) { return a.id_pengumuman === data.id_pengumuman; });
        if (idx > -1) db.announcements[idx] = Object.assign({}, db.announcements[idx], data);
      } else {
        db.announcements.unshift(Object.assign({}, data, { id_pengumuman: 'ANN-' + rand(5), status_aktif: true, tanggal_terbit: new Date().toISOString() }));
      }
      saveDemoDB(db);
      return ok({ message: 'Pengumuman disimpan.' });
    }
    if (action === 'admin.announcementDelete') {
      const a = db.announcements.find(function (x) { return x.id_pengumuman === data.id_pengumuman; });
      if (a) a.status_aktif = false;
      saveDemoDB(db);
      return ok({ message: 'Pengumuman dihapus.' });
    }
    if (action === 'admin.settingsGet') {
      return ok({
        settings: db.settings,
        secrets: {
          FONNTE_TOKEN: { ada: false, masked: '' },
          WEBHOOK_SECRET: { ada: false, masked: '' },
          GOOGLE_CLIENT_ID: { ada: false, masked: '' },
          EMAIL_ADMIN: { ada: true, masked: 'admi••••••.id' },
          CERT_TEMPLATE_ID: { ada: false, masked: '' }
        },
        system: { gmail_quota_remaining: 88, spreadsheet_id_masked: 'DEMO••••••XYZ', version: '1.0.0-demo' }
      });
    }
    if (action === 'admin.settingsSave') {
      Object.assign(db.settings, data.settings || {});
      saveDemoDB(db);
      return ok({ message: 'Pengaturan platform berhasil disimpan.' });
    }
    if (action === 'admin.saveSecrets') return ok({ message: 'Mode Demo: sambungkan ke GAS live untuk menyimpan Script Properties.' });
    if (action === 'admin.clearCache') { clearCacheByPrefix(''); return ok({ message: 'Cache katalog & analitik berhasil dibersihkan.' }); }
    if (action === 'admin.migrasiPreview' || action === 'admin.migrasiRun') {
      return ok({
        dryRun: action === 'admin.migrasiPreview',
        sourceName: 'Simulasi Spreadsheet Lama (Demo)',
        summary: [
          { sheet: 'Pengguna', inserted: 12, updated: 2, skipped: 1 },
          { sheet: 'Modul', inserted: 3, updated: 0, skipped: 3 },
          { sheet: 'Transaksi', inserted: 24, updated: 1, skipped: 4 }
        ],
        totals: { inserted: 39, updated: 3, skipped: 8 }
      });
    }
    return fail('Action demo belum didukung: ' + action);
  }

  return {
    isDemoMode: isDemoMode,
    getToken: getToken,
    setToken: setToken,
    call: call,
    swr: swr,
    clearCache: clearCacheByPrefix,
    compressImage: compressImage,
    resetDemoDB: resetDemoDB
  };
})();
