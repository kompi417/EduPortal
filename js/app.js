/**
 * ============================================================================
 * EDUPORTAL — SINGLE PAGE APPLICATION CONTROLLER (Zero-Delay SWR + Optimistic UI)
 * ============================================================================
 * Mencakup seluruh layar W-01 s.d. W-14 + W-06M Mobile dari Stitch Design System
 */
(function () {
  'use strict';

  // State global ringan di memori
  const S = {
    route: 'katalog',
    params: {},
    query: {},
    user: null,
    publicData: null,
    learnerData: null,
    adminData: null,
    settingsData: null,
    learning: null,
    activeLessonId: null,
    learnTab: 'files',
    detailTab: 'overview',
    catalogFilter: { q: '', kategori: 'Semua' },
    checkout: { idModul: null, trx: null, pendingFile: null },
    verifyQueueIdx: 0,
    proofZoom: 1,
    reportTab: 'trx',
    reportFilter: { q: '', modul: '', status: '', from: '', to: '', page: 1 },
    adminEditMod: null,
    annIdx: 0,
    sidebarOpen: false,
    migrasiResult: null
  };

  // ==========================================================================
  // HELPERS
  // ==========================================================================
  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function rp(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  }

  function fmtDate(d) {
    if (!d) return '-';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return String(d);
    return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function initials(name) {
    const p = String(name || 'E').trim().split(/\s+/);
    return (p[0][0] + (p[1] ? p[1][0] : '')).toUpperCase();
  }

  function safeUrl(u) {
    const s = String(u || '').trim();
    if (!s) return '';
    if (/^(https?:|data:image\/)/i.test(s)) return s;
    return '';
  }

  function getEmbedVideo(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    const yt = s.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (yt) return 'https://www.youtube.com/embed/' + yt[1];
    const gd = s.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/);
    if (gd) return 'https://drive.google.com/file/d/' + gd[1] + '/preview';
    return s;
  }

  function parseRekening(raw) {
    try {
      if (Array.isArray(raw)) return raw;
      return JSON.parse(raw || '[]');
    } catch (e) { return []; }
  }

  function settings() {
    return (S.learnerData && S.learnerData.settings) || (S.publicData && S.publicData.settings) || {
      APP_NAME: 'EduPortal', APP_TAGLINE: 'Smart Learning, Lifetime Access', WEBSITE_URL: 'www.eduportal.id', KONTAK_WA: '+62 812 5550 1234', EMAIL_SUPPORT: 'halo@eduportal.id', ALAMAT_FOOTER: 'Jakarta, Indonesia'
    };
  }

  function icon(name, cls) {
    return '<i data-lucide="' + name + '"' + (cls ? ' class="' + cls + '"' : '') + '></i>';
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function toast(msg, type) {
    type = type || 'info';
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.innerHTML = icon(type === 'success' ? 'check-circle-2' : type === 'error' ? 'alert-circle' : type === 'warning' ? 'alert-triangle' : 'info') + '<span>' + esc(msg) + '</span>';
    root.appendChild(el);
    refreshIcons();
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s';
      setTimeout(function () { el.remove(); }, 220);
    }, 3400);
  }

  function openModal(title, bodyHtml, wide) {
    const root = document.getElementById('modal-root');
    root.innerHTML =
      '<div class="modal-card' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true">' +
      '<div class="modal-head"><h3>' + esc(title) + '</h3>' +
      '<button class="icon-btn" id="modal-close-btn" aria-label="Tutup">' + icon('x') + '</button></div>' +
      '<div>' + bodyHtml + '</div></div>';
    root.classList.add('open');
    root.setAttribute('aria-hidden', 'false');
    refreshIcons();
    root.querySelector('#modal-close-btn').onclick = closeModal;
    root.onclick = function (ev) { if (ev.target === root) closeModal(); };
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    root.classList.remove('open');
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '';
  }

  function copyText(text, label) {
    if (navigator.clipboard) navigator.clipboard.writeText(String(text));
    toast((label || 'Teks') + ' berhasil disalin!', 'success');
  }

  function statusBadge(st) {
    const s = String(st || '');
    if (/disetujui|lunas|aktif|valid|selesai/i.test(s)) return '<span class="badge badge-green">' + esc(s) + '</span>';
    if (/menunggu|pending/i.test(s)) return '<span class="badge badge-amber">' + esc(s) + '</span>';
    if (/ditolak|gagal|nonaktif/i.test(s)) return '<span class="badge badge-red">' + esc(s) + '</span>';
    return '<span class="badge badge-neutral">' + esc(s || '-') + '</span>';
  }

  // ==========================================================================
  // ROUTER (Instant Hash SPA — Zero Reload)
  // ==========================================================================
  function parseHash() {
    const raw = (location.hash || '#/').replace(/^#\/?/, '');
    const parts = raw.split('?');
    const path = parts[0] || '';
    const query = {};
    if (parts[1]) {
      new URLSearchParams(parts[1]).forEach(function (v, k) { query[k] = v; });
    }
    const seg = path.split('/').filter(Boolean);
    S.query = query;
    S.params = {};

    if (!seg.length || seg[0] === 'katalog') S.route = 'katalog';
    else if (seg[0] === 'modul' && seg[1]) { S.route = 'modul-detail'; S.params.id = seg[1]; }
    else if (seg[0] === 'verifikasi') S.route = 'verifikasi';
    else if (seg[0] === 'masuk') S.route = 'masuk';
    else if (seg[0] === 'daftar') S.route = 'daftar';
    else if (seg[0] === 'dashboard') S.route = 'dashboard';
    else if (seg[0] === 'modul-saya') S.route = 'modul-saya';
    else if (seg[0] === 'checkout' && seg[1]) { S.route = 'checkout'; S.params.id = seg[1]; }
    else if (seg[0] === 'belajar' && seg[1]) { S.route = 'belajar'; S.params.id = seg[1]; }
    else if (seg[0] === 'sertifikat') S.route = 'sertifikat';
    else if (seg[0] === 'transaksi') S.route = 'transaksi';
    else if (seg[0] === 'profil') S.route = 'profil';
    else if (seg[0] === 'admin' && !seg[1]) S.route = 'admin';
    else if (seg[0] === 'admin' && seg[1] === 'modul') S.route = 'admin-modul';
    else if (seg[0] === 'admin' && seg[1] === 'verifikasi') S.route = 'admin-verifikasi';
    else if (seg[0] === 'admin' && seg[1] === 'laporan') S.route = 'admin-laporan';
    else if (seg[0] === 'admin' && seg[1] === 'pengaturan') S.route = 'admin-pengaturan';
    else S.route = 'katalog';
  }

  function go(hash) {
    S.sidebarOpen = false;
    if (location.hash === hash) { render(); return; }
    location.hash = hash;
  }

  // ==========================================================================
  // CHROME COMPONENTS (Demo Strip, Brand, Footer, Public Navbar, Shell)
  // ==========================================================================
  function demoStripHtml() {
    if (!EduAPI.isDemoMode()) return '';
    return '<div class="demo-strip">' +
      '<span>⚡ <strong>Mode Demo Lokal Aktif</strong> — Isi <code>GAS_URL</code> di <code>js/config.js</code> untuk terhubung ke Google Sheets live. Akun demo: <code>budi@demo.id / demo12345</code> • Admin: <code>admin@demo.id / admin12345</code></span>' +
      '<button type="button" id="btn-reset-demo">Reset Data Demo</button>' +
      '</div>';
  }

  function brandHtml(isAdmin) {
    const st = settings();
    return '<div class="brand" data-go="' + (isAdmin ? '#/admin' : '#/') + '">' +
      '<div class="brand-mark">' + icon('graduation-cap') + '</div>' +
      '<div><div class="brand-name">' + esc(st.APP_NAME || 'EduPortal') + '</div>' +
      (isAdmin ? '<span class="admin-tag">ADMIN PANEL</span>' : '<div class="brand-sub">' + esc(st.APP_TAGLINE || 'Smart Learning, Lifetime Access') + '</div>') +
      '</div></div>';
  }

  function footerHtml() {
    const st = settings();
    return '<footer class="site-footer">' +
      '<div class="footer-items">' +
      '<span>' + icon('globe') + ' ' + esc(st.WEBSITE_URL || 'www.eduportal.id') + '</span>' +
      '<span>' + icon('phone') + ' ' + esc(st.KONTAK_WA || '+62 812 5550 1234') + '</span>' +
      '<span>' + icon('mail') + ' ' + esc(st.EMAIL_SUPPORT || 'halo@eduportal.id') + '</span>' +
      '<span>' + icon('map-pin') + ' ' + esc(st.ALAMAT_FOOTER || 'Jakarta, Indonesia') + '</span>' +
      '</div><div>© 2026 ' + esc(st.APP_NAME || 'EduPortal') + '. All Rights Reserved.</div></footer>';
  }

  function pubNavHtml() {
    const u = S.user;
    return demoStripHtml() +
      '<header class="pub-nav"><div class="pub-nav-inner">' +
      brandHtml(false) +
      '<nav class="pub-links">' +
      '<a class="pub-link' + (S.route === 'katalog' ? ' active' : '') + '" data-go="#/katalog">Katalog Modul</a>' +
      '<a class="pub-link' + (S.route === 'verifikasi' ? ' active' : '') + '" data-go="#/verifikasi">Verifikasi Sertifikat</a>' +
      (u ? '<a class="pub-link" data-go="' + (u.role === 'admin' ? '#/admin' : '#/dashboard') + '">Dashboard</a>' : '') +
      '</nav>' +
      '<div class="pub-actions">' +
      (u
        ? '<button class="btn btn-primary btn-sm" data-go="' + (u.role === 'admin' ? '#/admin' : '#/dashboard') + '">' + icon('layout-dashboard') + ' Buka Dashboard</button>'
        : '<button class="btn btn-outline-primary btn-sm" data-go="#/masuk">Masuk</button>' +
          '<button class="btn btn-primary btn-sm" data-go="#/daftar">Daftar Gratis</button>') +
      '</div></div></header>';
  }

  function shellHtml(title, subtitle, bodyHtml, isAdmin) {
    const u = S.user || { nama: 'Peserta', email: '', role: 'peserta' };
    const ownedCount = (S.learnerData && S.learnerData.summary) ? S.learnerData.summary.modul_dimiliki : 0;
    const certCount = (S.learnerData && S.learnerData.summary) ? S.learnerData.summary.sertifikat_terbit : 0;
    const pendingAdmin = (S.adminData && S.adminData.kpi) ? S.adminData.kpi.transaksi_menunggu : 0;

    const learnerMenu = [
      { id: 'dashboard', label: 'Dashboard', ico: 'layout-dashboard', go: '#/dashboard' },
      { id: 'katalog', label: 'Katalog Modul', ico: 'grid-2x2', go: '#/katalog' },
      { id: 'modul-saya', label: 'Modul Saya', ico: 'book-open', go: '#/modul-saya', badge: ownedCount || '' },
      { id: 'sertifikat', label: 'Sertifikat Saya', ico: 'award', go: '#/sertifikat', badge: certCount || '' },
      { id: 'transaksi', label: 'Riwayat Transaksi', ico: 'receipt', go: '#/transaksi' },
      { id: 'profil', label: 'Profil Saya', ico: 'user', go: '#/profil' }
    ];
    if (u.role === 'admin') learnerMenu.push({ id: 'admin', label: 'Panel Admin', ico: 'shield', go: '#/admin' });

    const adminMenu = [
      { id: 'admin', label: 'Dashboard Admin', ico: 'layout-dashboard', go: '#/admin' },
      { id: 'admin-verifikasi', label: 'Verifikasi Bayar', ico: 'check-square', go: '#/admin/verifikasi', badge: pendingAdmin || '', red: true },
      { id: 'admin-modul', label: 'Kelola Modul', ico: 'book-open', go: '#/admin/modul' },
      { id: 'admin-laporan', label: 'Laporan & Ekspor', ico: 'bar-chart-3', go: '#/admin/laporan' },
      { id: 'admin-pengaturan', label: 'Pengaturan', ico: 'settings', go: '#/admin/pengaturan' },
      { id: 'dashboard', label: 'Mode Peserta', ico: 'graduation-cap', go: '#/dashboard' }
    ];

    const menu = isAdmin ? adminMenu : learnerMenu;
    const navItems = menu.map(function (m) {
      const act = S.route === m.id || (m.id === 'modul-saya' && S.route === 'checkout');
      return '<button class="nav-item' + (act ? ' active' : '') + '" data-go="' + m.go + '">' +
        icon(m.ico) + '<span>' + esc(m.label) + '</span>' +
        (m.badge ? '<span class="nav-badge' + (m.red ? ' red' : '') + '">' + m.badge + '</span>' : '') +
        '</button>';
    }).join('');

    return demoStripHtml() +
      '<div class="shell">' +
      '<div class="drawer-backdrop' + (S.sidebarOpen ? ' open' : '') + '" id="drawer-bg"></div>' +
      '<aside class="sidebar' + (S.sidebarOpen ? ' open' : '') + '" id="app-sidebar">' +
      '<div class="sidebar-head">' + brandHtml(isAdmin) + '</div>' +
      '<nav class="nav-list">' + navItems + '</nav>' +
      '<button class="nav-item logout" id="btn-logout">' + icon('log-out') + '<span>Keluar</span></button>' +
      (!isAdmin ? '<div class="sidebar-promo"><div class="sidebar-promo-icon">' + icon('trophy') + '</div><h4>Belajar. Praktik. Raih.</h4><p>Akses seumur hidup & sertifikat resmi PDF.</p></div>' : '') +
      '</aside>' +
      '<div class="shell-main">' +
      '<header class="topbar">' +
      '<div class="topbar-left">' +
      '<button class="icon-btn hamburger" id="btn-menu" aria-label="Menu">' + icon('menu') + '</button>' +
      '<div><div class="topbar-title">' + esc(title) + '</div><div class="topbar-sub">' + esc(subtitle) + '</div></div>' +
      '</div>' +
      '<div class="search-box">' + icon('search') + '<input type="search" id="global-search" placeholder="Cari modul, materi, atau sertifikat..." /></div>' +
      '<div class="topbar-right">' +
      '<button class="icon-btn" data-go="' + (isAdmin ? '#/admin/verifikasi' : '#/transaksi') + '" title="Notifikasi">' + icon('bell') +
      ((isAdmin ? pendingAdmin : ((S.learnerData && S.learnerData.summary && S.learnerData.summary.menunggu_bayar) || 0)) > 0
        ? '<span class="dot-badge">' + (isAdmin ? pendingAdmin : S.learnerData.summary.menunggu_bayar) + '</span>' : '') +
      '</button>' +
      '<button class="avatar-pill" data-go="#/profil"><div class="avatar">' + esc(initials(u.nama)) + '</div>' +
      '<div class="avatar-meta"><b>Halo, ' + esc(String(u.nama).split(' ')[0]) + '</b><span>' + (u.role === 'admin' ? 'Admin' : 'Peserta Aktif') + '</span></div></button>' +
      '</div></header>' +
      '<main class="content-area">' + bodyHtml + '</main>' +
      footerHtml() +
      '</div></div>' +
      '<nav class="bottom-nav">' +
      '<button class="bnav-btn' + (S.route === 'dashboard' ? ' active' : '') + '" data-go="#/dashboard">' + icon('layout-dashboard') + '<span>Dashboard</span></button>' +
      '<button class="bnav-btn' + (S.route === 'katalog' ? ' active' : '') + '" data-go="#/katalog">' + icon('grid-2x2') + '<span>Katalog</span></button>' +
      '<button class="bnav-btn' + (S.route === 'modul-saya' ? ' active' : '') + '" data-go="#/modul-saya">' + icon('book-open') + '<span>Belajar</span></button>' +
      '<button class="bnav-btn' + (S.route === 'sertifikat' ? ' active' : '') + '" data-go="#/sertifikat">' + icon('award') + '<span>Sertifikat</span></button>' +
      '</nav>';
  }

  // ==========================================================================
  // VIEWS — SECTION 1: PUBLIC PORTAL (W-01, W-02, W-03)
  // ==========================================================================
  function viewKatalog() {
    const pub = S.publicData || { modules: [], stats: { total_modul: 0, total_peserta: 0, total_sertifikat: 0 } };
    const ownedIds = (S.learnerData && S.learnerData.ownedIds) || [];
    const cats = ['Semua'].concat(Array.from(new Set(pub.modules.map(function (m) { return m.kategori; }))));
    const q = S.catalogFilter.q.toLowerCase();
    const list = pub.modules.filter(function (m) {
      if (S.catalogFilter.kategori !== 'Semua' && m.kategori !== S.catalogFilter.kategori) return false;
      if (q && (m.judul_modul + ' ' + m.deskripsi + ' ' + m.kategori).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    const cards = list.length ? list.map(function (m) {
      const owned = ownedIds.indexOf(m.id_modul) > -1;
      const thumb = safeUrl(m.thumbnail_url);
      return '<article class="mod-card">' +
        '<div class="mod-thumb">' + (thumb ? '<img src="' + esc(thumb) + '" alt="' + esc(m.judul_modul) + '" loading="lazy" />' : '') +
        '<span class="badge floating-badge ' + (owned ? 'badge-green' : 'badge-blue') + '">' + (owned ? 'Sudah Dimiliki' : (m.has_preview ? 'Preview Gratis' : m.kategori)) + '</span></div>' +
        '<div class="mod-body">' +
        '<div><span class="badge badge-purple">' + esc(m.kategori) + '</span></div>' +
        '<div class="mod-title">' + esc(m.judul_modul) + '</div>' +
        '<div class="mod-meta"><span>' + icon('clock') + ' ' + esc(m.estimasi_durasi || '4 Jam') + '</span><span>' + icon('play-circle') + ' ' + (m.jumlah_materi || 0) + ' Materi</span></div>' +
        '<div class="mod-price-row"><span class="mod-price tabular-nums">' + rp(m.harga) + '</span><span class="badge badge-green">Sekali Bayar</span></div>' +
        '<div class="mod-actions">' +
        '<button class="btn btn-outline btn-sm" data-go="#/modul/' + esc(m.id_modul) + '">Lihat Detail</button>' +
        (owned
          ? '<button class="btn btn-green btn-sm" data-go="#/belajar/' + esc(m.id_modul) + '">Mulai Belajar</button>'
          : '<button class="btn btn-primary btn-sm" data-buy="' + esc(m.id_modul) + '">Beli Modul</button>') +
        '</div></div></article>';
    }).join('') : '<div class="card" style="grid-column:1/-1;"><div class="empty-state"><div class="empty-icon">' + icon('search-x') + '</div><h3>Modul tidak ditemukan</h3><p>Coba kata kunci atau kategori lain.</p><button class="btn btn-outline-primary btn-sm" id="btn-reset-filter">Reset Filter</button></div></div>';

    return pubNavHtml() +
      '<div class="container">' +
      '<section class="hero-banner" style="margin-bottom:20px;">' +
      '<div class="hero-copy"><div class="hero-eyebrow">' + icon('shield-check') + ' Platform Tutorial & Sertifikasi Terpercaya</div>' +
      '<h1>Tingkatkan Skill Baru dengan Akses Seumur Hidup</h1>' +
      '<p>Pelajari keterampilan digital melalui video tutorial terstruktur, file pendukung, catatan pribadi, dan sertifikat resmi PDF ber-QR. Cukup sekali bayar per modul.</p>' +
      '<div class="hero-ctas"><button class="btn btn-white btn-pill btn-lg" id="btn-scroll-catalog">Jelajahi Modul ' + icon('arrow-right') + '</button>' +
      '<button class="btn btn-ghost-white btn-pill btn-lg" data-go="#/verifikasi">' + icon('award') + ' Cek Sertifikat</button></div></div>' +
      '<div class="hero-glass-group">' +
      '<div class="glass-stat"><div class="gs-label">' + icon('users') + ' Peserta Aktif</div><div class="gs-val tabular-nums">' + (pub.stats.total_peserta || 0).toLocaleString('id-ID') + '+</div><div class="gs-sub">Belajar fleksibel</div></div>' +
      '<div class="glass-stat"><div class="gs-label">' + icon('check-circle-2') + ' Sertifikat Terbit</div><div class="gs-val tabular-nums">' + (pub.stats.total_sertifikat || 0).toLocaleString('id-ID') + '+</div><div class="gs-sub">Terverifikasi QR</div></div>' +
      '</div></section>' +

      '<section class="kpi-grid" style="margin-bottom:28px;">' +
      '<div class="kpi-card"><div class="kpi-head"><div class="kpi-icon blue">' + icon('book-open') + '</div></div><div class="kpi-value tabular-nums">' + pub.modules.length + '+</div><div class="kpi-label">Modul Terstruktur</div></div>' +
      '<div class="kpi-card"><div class="kpi-head"><div class="kpi-icon green">' + icon('award') + '</div></div><div class="kpi-value tabular-nums">' + (pub.stats.total_sertifikat || 0).toLocaleString('id-ID') + '+</div><div class="kpi-label">Alumni Tersertifikasi</div></div>' +
      '<div class="kpi-card"><div class="kpi-head"><div class="kpi-icon purple">' + icon('star') + '</div></div><div class="kpi-value tabular-nums">4.9/5</div><div class="kpi-label">Rating Kepuasan</div></div>' +
      '<div class="kpi-card"><div class="kpi-head"><div class="kpi-icon orange">' + icon('infinity') + '</div></div><div class="kpi-value">100%</div><div class="kpi-label">Akses Seumur Hidup</div></div>' +
      '</section>' +

      '<section id="catalog-section"><div style="margin-bottom:14px;"><h2 style="font-size:22px;">Katalog Modul Pilihan</h2><p style="color:var(--text-muted);font-size:13.5px;">Pilih modul sesuai kebutuhan Anda. Materi dapat diakses selamanya tanpa biaya langganan.</p></div>' +
      '<div class="filter-card">' +
      '<div class="search-box" style="display:block;max-width:340px;">' + icon('search') + '<input id="cat-search" type="search" value="' + esc(S.catalogFilter.q) + '" placeholder="Cari modul tutorial..." /></div>' +
      '<div class="chip-row">' + cats.map(function (c) {
        return '<button class="chip' + (S.catalogFilter.kategori === c ? ' active' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="catalog-grid">' + cards + '</div></section></div>' + footerHtml();
  }

  function viewModuleDetail() {
    const d = S.moduleDetail;
    if (!d) {
      return pubNavHtml() + '<div class="container"><div class="skeleton" style="height:360px;margin-bottom:18px;"></div><div class="skeleton" style="height:180px;"></div></div>' + footerHtml();
    }
    const m = d.module;
    const owned = ((S.learnerData && S.learnerData.ownedIds) || []).indexOf(m.id_modul) > -1;
    const prevLesson = d.lessons.find(function (l) { return l.is_preview && l.url_video; });
    const thumb = safeUrl(m.thumbnail_url);

    return pubNavHtml() +
      '<div class="container">' +
      '<div style="font-size:12.5px;color:var(--text-muted);margin-bottom:14px;"><a data-go="#/katalog" style="cursor:pointer;">Katalog Modul</a> &rsaquo; ' + esc(m.kategori) + ' &rsaquo; <b style="color:var(--text);">' + esc(m.judul_modul) + '</b></div>' +
      '<div class="detail-grid">' +
      '<div style="display:flex;flex-direction:column;gap:18px;">' +
      '<div class="video-box">' +
      (prevLesson
        ? '<iframe src="' + esc(getEmbedVideo(prevLesson.url_video)) + '" allowfullscreen loading="lazy"></iframe>'
        : (thumb ? '<img src="' + esc(thumb) + '" style="width:100%;height:100%;object-fit:cover;opacity:.55;" />' : '') + '<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;gap:8px;">' + icon('lock') + '<b>Beli modul untuk membuka seluruh video</b></div>') +
      '</div>' +
      '<div><span class="badge badge-blue" style="margin-bottom:8px;">' + esc(m.kategori) + '</span>' +
      '<h1 style="font-size:26px;margin-bottom:10px;">' + esc(m.judul_modul) + '</h1>' +
      '<div class="mod-meta" style="font-size:13px;"><span>' + icon('play-circle') + ' ' + m.jumlah_materi + ' Materi</span><span>' + icon('file-text') + ' ' + (m.jumlah_file || 0) + ' File Pendukung</span><span>' + icon('award') + ' Sertifikat PDF Resmi</span></div></div>' +
      '<div class="card">' +
      '<div class="line-tabs">' +
      '<button class="line-tab' + (S.detailTab === 'overview' ? ' active' : '') + '" data-dtab="overview">Ringkasan</button>' +
      '<button class="line-tab' + (S.detailTab === 'kurikulum' ? ' active' : '') + '" data-dtab="kurikulum">Kurikulum (' + d.lessons.length + ')</button>' +
      '<button class="line-tab' + (S.detailTab === 'benefit' ? ' active' : '') + '" data-dtab="benefit">Yang Didapat</button>' +
      '</div>' +
      (S.detailTab === 'overview' ? '<p style="font-size:14.5px;line-height:1.7;color:var(--text-secondary);">' + esc(m.deskripsi) + '</p>' : '') +
      (S.detailTab === 'kurikulum' ? d.lessons.map(function (l, i) {
        return '<div class="rail-item" style="margin-bottom:8px;cursor:default;"><div><b>' + (i + 1) + '. ' + esc(l.judul_materi) + '</b><span>' + esc(l.deskripsi || 'Video tutorial terstruktur') + '</span></div>' +
          (l.is_preview || owned ? '<span class="badge badge-blue">Preview</span>' : '<span class="badge badge-neutral">' + icon('lock') + ' Terkunci</span>') + '</div>';
      }).join('') : '') +
      (S.detailTab === 'benefit' ? '<ul style="margin:0;padding-left:18px;line-height:2;color:var(--text-secondary);"><li>Akses video tutorial HD seumur hidup (sekali bayar)</li><li>File pendukung, template & modul PDF siap unduh</li><li>Catatan materi resmi & ruang catatan pribadi per pelajaran</li><li>Sertifikat kelulusan PDF otomatis lengkap dengan QR verifikasi</li></ul>' : '') +
      '</div></div>' +

      '<aside class="sticky-col"><div class="card">' +
      (thumb ? '<div style="aspect-ratio:16/9;border-radius:12px;overflow:hidden;margin-bottom:14px;"><img src="' + esc(thumb) + '" style="width:100%;height:100%;object-fit:cover;" /></div>' : '') +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;"><span class="mod-price tabular-nums" style="font-size:26px;">' + rp(m.harga) + '</span><span class="badge badge-green">Akses Seumur Hidup</span></div>' +
      '<div style="font-size:13px;color:var(--text-secondary);display:flex;flex-direction:column;gap:8px;margin-bottom:16px;">' +
      '<div style="display:flex;gap:8px;align-items:center;"><span style="color:var(--green-solid);">' + icon('check-circle-2') + '</span> ' + m.jumlah_materi + ' video tutorial terstruktur</div>' +
      '<div style="display:flex;gap:8px;align-items:center;"><span style="color:var(--green-solid);">' + icon('check-circle-2') + '</span> File pendukung & catatan materi</div>' +
      '<div style="display:flex;gap:8px;align-items:center;"><span style="color:var(--green-solid);">' + icon('check-circle-2') + '</span> Catatan pribadi per materi</div>' +
      '<div style="display:flex;gap:8px;align-items:center;"><span style="color:var(--green-solid);">' + icon('check-circle-2') + '</span> Sertifikat PDF ber-QR verifikasi</div></div>' +
      (owned
        ? '<button class="btn btn-green btn-block btn-lg" data-go="#/belajar/' + esc(m.id_modul) + '">' + icon('play') + ' Lanjutkan Belajar</button>'
        : '<button class="btn btn-gradient btn-block btn-lg" data-buy="' + esc(m.id_modul) + '">' + icon('shopping-bag') + ' Beli Modul Ini</button>') +
      '</div></aside></div></div>' + footerHtml();
  }

  function viewVerifikasi() {
    const res = S.verifyResult;
    const preCode = S.query.code || '';
    return pubNavHtml() +
      '<div class="container" style="max-width:680px;padding-top:44px;padding-bottom:64px;">' +
      '<div class="card" style="padding:32px;text-align:center;">' +
      '<div class="empty-icon" style="background:var(--purple-tint);color:var(--purple-solid);">' + icon('shield-check') + '</div>' +
      '<h1 style="font-size:26px;margin-bottom:6px;">Verifikasi Keaslian Sertifikat</h1>' +
      '<p style="color:var(--text-muted);margin-bottom:22px;">Masukkan nomor seri sertifikat atau kode verifikasi untuk memeriksa keaslian secara real-time.</p>' +
      '<form id="form-verify" style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-bottom:22px;">' +
      '<input class="input" id="verify-input" style="flex:1;min-width:240px;" value="' + esc(preCode) + '" placeholder="Contoh: CRT-2026-MODXLS-0001" required />' +
      '<button type="submit" class="btn btn-primary btn-lg">' + icon('search') + ' Cek Sertifikat</button>' +
      '</form>' +
      (EduAPI.isDemoMode() ? '<div style="font-size:12px;color:var(--text-muted);margin-bottom:18px;">Contoh demo: <a style="cursor:pointer;" id="demo-fill-cert"><code>CRT-2026-MODXLS-0001</code></a></div>' : '') +
      (res && res.valid ? '<div class="cert-preview" style="text-align:left;border-color:#86EFAC;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">' +
        '<span class="badge badge-green" style="font-size:12.5px;padding:6px 12px;">' + icon('check-circle-2') + ' SERTIFIKAT VALID & TERVERIFIKASI</span>' +
        '<span class="badge badge-purple">' + esc(res.certificate.kode_verifikasi) + '</span></div>' +
        '<div style="display:grid;gap:10px;font-size:13.5px;">' +
        '<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:8px;"><span style="color:var(--text-muted);">Nama Peserta</span><b>' + esc(res.certificate.nama_peserta) + '</b></div>' +
        '<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:8px;"><span style="color:var(--text-muted);">Judul Modul</span><b>' + esc(res.certificate.judul_modul) + '</b></div>' +
        '<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:8px;"><span style="color:var(--text-muted);">Nomor Seri</span><b class="tabular-nums">' + esc(res.certificate.nomor_sertifikat) + '</b></div>' +
        '<div style="display:flex;justify-content:space-between;"><span style="color:var(--text-muted);">Tanggal Terbit</span><b>' + esc(res.certificate.tanggal_terbit) + '</b></div>' +
        '</div></div>' : '') +
      (res && !res.valid ? '<div style="background:var(--danger-bg);color:var(--danger-text);padding:16px;border-radius:12px;display:flex;align-items:center;gap:10px;justify-content:center;font-weight:600;">' + icon('alert-circle') + ' Data sertifikat "' + esc(res.query) + '" tidak ditemukan. Pastikan nomor/kode sesuai.</div>' : '') +
      '</div></div>' + footerHtml();
  }

  // ==========================================================================
  // VIEWS — SECTION 2: AUTHENTICATION (W-04, W-05)
  // ==========================================================================
  function viewLogin() {
    return demoStripHtml() +
      '<div class="auth-page"><div class="auth-card">' +
      '<div style="display:flex;justify-content:center;margin-bottom:18px;">' + brandHtml(false) + '</div>' +
      '<h1 style="font-size:23px;text-align:center;margin-bottom:4px;">Masuk ke Akun Anda</h1>' +
      '<p style="text-align:center;color:var(--text-muted);font-size:13.5px;margin-bottom:22px;">Lanjutkan belajar atau beli modul baru</p>' +
      '<form id="form-login">' +
      '<div class="field"><label for="login-email">Email</label><input class="input" id="login-email" type="email" placeholder="nama@email.com" required /></div>' +
      '<div class="field"><label for="login-pass">Kata Sandi</label><input class="input" id="login-pass" type="password" placeholder="Masukkan kata sandi" required />' +
      '<div style="text-align:right;"><a style="font-size:12.5px;font-weight:600;cursor:pointer;" id="btn-forgot-modal">Lupa Kata Sandi?</a></div></div>' +
      '<button type="submit" class="btn btn-gradient btn-block btn-lg" id="btn-login-submit">Masuk</button>' +
      '</form>' +
      (EduAPI.isDemoMode() ? '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px;">' +
        '<button type="button" class="btn btn-outline btn-sm" id="btn-demo-user">Demo Peserta</button>' +
        '<button type="button" class="btn btn-outline btn-sm" id="btn-demo-admin">Demo Admin</button></div>' : '') +
      '<div style="text-align:center;margin-top:20px;font-size:13.5px;color:var(--text-muted);">Belum punya akun? <a style="font-weight:700;cursor:pointer;" data-go="#/daftar">Daftar Sekarang</a></div>' +
      '<div style="text-align:center;margin-top:10px;"><a style="font-size:12.5px;color:var(--text-muted);cursor:pointer;" data-go="#/katalog">&larr; Kembali ke Katalog</a></div>' +
      '</div></div>';
  }

  function viewRegister() {
    return demoStripHtml() +
      '<div class="auth-page"><div class="auth-card">' +
      '<div style="display:flex;justify-content:center;margin-bottom:18px;">' + brandHtml(false) + '</div>' +
      '<h1 style="font-size:23px;text-align:center;margin-bottom:4px;">Buat Akun Baru</h1>' +
      '<p style="text-align:center;color:var(--text-muted);font-size:13.5px;margin-bottom:20px;">Gratis mendaftar, bayar hanya modul yang Anda pilih</p>' +
      '<form id="form-register">' +
      '<div class="field"><label for="reg-nama">Nama Lengkap</label><input class="input" id="reg-nama" placeholder="Nama lengkap Anda" required /><span class="hint" style="color:var(--blue-badge-text);">Digunakan sebagai nama resmi di sertifikat PDF.</span></div>' +
      '<div class="field"><label for="reg-email">Email Aktif</label><input class="input" id="reg-email" type="email" placeholder="nama@email.com" required /></div>' +
      '<div class="field"><label for="reg-wa">Nomor WhatsApp</label><input class="input" id="reg-wa" placeholder="08xxxxxxxxxx" required /></div>' +
      '<div class="field"><label for="reg-pass">Kata Sandi</label><input class="input" id="reg-pass" type="password" placeholder="Minimal 8 karakter" required /><div class="strength-bar" id="strength-bar"><div class="strength-seg"></div><div class="strength-seg"></div><div class="strength-seg"></div></div></div>' +
      '<div class="field"><label for="reg-pass2">Konfirmasi Kata Sandi</label><input class="input" id="reg-pass2" type="password" placeholder="Ulangi kata sandi" required /></div>' +
      '<button type="submit" class="btn btn-gradient btn-block btn-lg" id="btn-reg-submit">Daftar Akun</button>' +
      '</form>' +
      '<div style="text-align:center;margin-top:18px;font-size:13.5px;color:var(--text-muted);">Sudah punya akun? <a style="font-weight:700;cursor:pointer;" data-go="#/masuk">Masuk</a></div>' +
      '</div></div>';
  }

  // ==========================================================================
  // VIEWS — SECTION 3: LEARNER WORKSPACE (W-06, W-06M, W-07, W-08, W-09)
  // ==========================================================================
  function viewDashboard() {
    const ld = S.learnerData;
    if (!ld) {
      return shellHtml('Dashboard Belajar', 'Pantau progres modul & sertifikasi Anda',
        '<div class="skeleton" style="height:180px;margin-bottom:18px;"></div><div class="kpi-grid"><div class="skeleton" style="height:110px;"></div><div class="skeleton" style="height:110px;"></div><div class="skeleton" style="height:110px;"></div><div class="skeleton" style="height:110px;"></div></div>', false);
    }
    const u = ld.user;
    const sum = ld.summary || {};
    const anns = ld.pengumuman || [];
    const ann = anns[S.annIdx % Math.max(1, anns.length)] || { judul: 'Selamat Datang di EduPortal', isi: 'Mulai belajar modul pilihan Anda hari ini.' };
    const continueMod = ld.ownedModules.find(function (m) { return m.progres_pct < 100; }) || ld.ownedModules[0];

    const body =
      '<div class="dash-grid">' +
      '<div class="dash-main">' +
      // Hero Banner
      '<section class="hero-banner">' +
      '<div class="hero-copy"><div class="hero-eyebrow">' + icon('sparkles') + ' Sesi Belajar Aktif</div>' +
      '<h1>Selamat Datang Kembali, ' + esc(String(u.nama).split(' ')[0]) + '!</h1>' +
      '<p>Siap melanjutkan pembelajaran hari ini? Selesaikan modul aktif Anda untuk meraih sertifikat kelulusan resmi.</p>' +
      '<div class="hero-ctas"><button class="btn btn-white btn-pill" data-go="' + (continueMod ? '#/belajar/' + esc(continueMod.id_modul) : '#/katalog') + '">' + (continueMod ? 'Lanjutkan Belajar' : 'Jelajahi Modul') + ' ' + icon('arrow-right') + '</button></div></div>' +
      '<div class="hero-glass-group">' +
      '<div class="glass-stat"><div class="gs-label">' + icon('trending-up') + ' Progres Total</div><div class="gs-val tabular-nums">' + (sum.progres_rata_rata || 0) + '%</div><div class="gs-sub">Rata-rata modul</div></div>' +
      '<div class="glass-stat"><div class="gs-label">' + icon('award') + ' Pencapaian</div><div class="gs-val tabular-nums">' + (sum.sertifikat_terbit || 0) + '</div><div class="gs-sub">Sertifikat</div></div>' +
      '</div></section>' +

      // 4 Quick Action Cards (Pastel)
      '<div class="quick-grid">' +
      '<div class="quick-card blue"><div class="quick-top"><div class="quick-icon">' + icon('grid-2x2') + '</div><div><h4>Katalog Modul</h4><p>Jelajahi modul baru</p></div></div><button class="quick-cta" data-go="#/katalog">Lihat Katalog ' + icon('arrow-right') + '</button></div>' +
      '<div class="quick-card green"><div class="quick-top"><div class="quick-icon">' + icon('folder-down') + '</div><div><h4>Materi & File</h4><p>Unduh bahan ajar</p></div></div><button class="quick-cta" data-go="' + (continueMod ? '#/belajar/' + esc(continueMod.id_modul) : '#/modul-saya') + '">Buka Materi ' + icon('arrow-right') + '</button></div>' +
      '<div class="quick-card purple"><div class="quick-top"><div class="quick-icon">' + icon('award') + '</div><div><h4>Sertifikat Saya</h4><p>Unduh sertifikat PDF</p></div></div><button class="quick-cta" data-go="#/sertifikat">Lihat Sertifikat ' + icon('arrow-right') + '</button></div>' +
      '<div class="quick-card orange"><div class="quick-top"><div class="quick-icon">' + icon('receipt') + '</div><div><h4>Riwayat Transaksi</h4><p>Cek status bayar</p></div></div><button class="quick-cta" data-go="#/transaksi">Cek Status ' + icon('arrow-right') + '</button></div>' +
      '</div>' +

      // 4 KPI Overview Cards
      '<div class="card"><div class="card-head"><h3>Ringkasan Performa</h3><span class="badge badge-blue">Aktif</span></div>' +
      '<div class="kpi-grid">' +
      '<div class="kpi-card"><div class="kpi-head"><div class="kpi-icon blue">' + icon('book-open') + '</div><span class="kpi-trend">' + icon('infinity') + ' Lifetime</span></div><div class="kpi-value tabular-nums">' + (sum.modul_dimiliki || 0) + '</div><div class="kpi-label">Modul Dimiliki</div></div>' +
      '<div class="kpi-card"><div class="kpi-head"><div class="kpi-icon green">' + icon('trending-up') + '</div><span class="kpi-trend">↑ Aktif</span></div><div class="kpi-value tabular-nums">' + (sum.progres_rata_rata || 0) + '%</div><div class="kpi-label">Rata-rata Progres</div></div>' +
      '<div class="kpi-card"><div class="kpi-head"><div class="kpi-icon purple">' + icon('check-circle-2') + '</div></div><div class="kpi-value tabular-nums">' + (sum.materi_selesai || 0) + '/' + (sum.total_materi || 0) + '</div><div class="kpi-label">Materi Selesai</div></div>' +
      '<div class="kpi-card"><div class="kpi-head"><div class="kpi-icon orange">' + icon('award') + '</div></div><div class="kpi-value tabular-nums">' + (sum.sertifikat_terbit || 0) + '</div><div class="kpi-label">Sertifikat Terbit</div></div>' +
      '</div></div>' +

      // 2 Analytics Charts
      '<div class="charts-grid">' +
      '<div class="card"><div class="card-head"><h3>Tren Progres Belajar</h3><span class="badge badge-blue">' + (sum.progres_rata_rata || 0) + '% Rata-rata</span></div><div class="chart-wrap"><canvas id="chart-learner-trend"></canvas></div></div>' +
      '<div class="card"><div class="card-head"><h3>Progres per Modul</h3><span class="sub">' + (ld.ownedModules.length) + ' Modul</span></div><div class="chart-wrap"><canvas id="chart-learner-donut"></canvas></div></div>' +
      '</div></div>' +

      // Right Rail
      '<aside class="dash-rail">' +
      '<div class="card"><div class="card-head"><h3>Profil Peserta</h3><button class="icon-btn" data-go="#/profil">' + icon('settings') + '</button></div>' +
      '<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;"><div class="avatar lg">' + esc(initials(u.nama)) + '</div>' +
      '<div style="min-width:0;"><b style="display:block;font-size:15px;">' + esc(u.nama) + '</b><span style="font-size:12px;color:var(--text-muted);display:block;">ID: ' + esc(u.id_user) + '</span><span style="font-size:11.5px;color:var(--text-muted);">' + esc(u.email) + '</span></div></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px;"><span style="color:var(--text-muted);">Progres Belajar Total</span><b style="color:var(--primary);">' + (sum.progres_rata_rata || 0) + '%</b></div>' +
      '<div class="prog-track"><div class="prog-fill" style="width:' + (sum.progres_rata_rata || 0) + '%;"></div></div></div>' +

      '<div class="card"><div class="card-head"><h3>Modul Aktif</h3><a style="font-size:12px;font-weight:600;cursor:pointer;" data-go="#/modul-saya">Lihat Semua</a></div>' +
      '<div class="rail-list">' +
      (ld.ownedModules.length ? ld.ownedModules.slice(0, 4).map(function (m) {
        return '<div class="rail-item" data-go="#/belajar/' + esc(m.id_modul) + '"><div><b>' + esc(m.judul_modul) + '</b><span>' + m.materi_selesai + ' dari ' + m.jumlah_materi + ' materi</span></div>' +
          '<span class="badge ' + (m.progres_pct >= 100 ? 'badge-purple' : 'badge-green') + '">' + (m.progres_pct >= 100 ? 'Selesai 100%' : m.progres_pct + '%') + '</span></div>';
      }).join('') : '<div style="font-size:13px;color:var(--text-muted);text-align:center;padding:12px;">Belum ada modul dimiliki.</div>') +
      '</div></div>' +

      '<div class="card"><div class="card-head"><h3>Pengumuman</h3></div>' +
      '<div style="background:var(--blue-tint);border-radius:12px;padding:14px;display:flex;gap:10px;align-items:flex-start;">' +
      '<div class="kpi-icon blue" style="flex-shrink:0;">' + icon('megaphone') + '</div>' +
      '<div><b style="display:block;font-size:13px;margin-bottom:3px;">' + esc(ann.judul) + '</b><p style="font-size:12px;color:var(--text-secondary);">' + esc(ann.isi) + '</p></div></div>' +
      (anns.length > 1 ? '<div style="display:flex;gap:6px;justify-content:center;margin-top:10px;">' + anns.map(function (_, i) {
        return '<button data-ann="' + i + '" style="width:' + (i === (S.annIdx % anns.length) ? '18px' : '7px') + ';height:7px;border-radius:99px;border:none;cursor:pointer;background:' + (i === (S.annIdx % anns.length) ? 'var(--primary)' : '#CBD5E1') + ';"></button>';
      }).join('') + '</div>' : '') +
      '</div></aside></div>';

    return shellHtml('Dashboard Belajar', 'Pantau progres modul & sertifikasi Anda', body, false);
  }

  function viewModulSaya() {
    const ld = S.learnerData || { ownedModules: [] };
    const cards = ld.ownedModules.length ? ld.ownedModules.map(function (m) {
      const thumb = safeUrl(m.thumbnail_url);
      return '<article class="mod-card"><div class="mod-thumb">' + (thumb ? '<img src="' + esc(thumb) + '" />' : '') +
        '<span class="badge badge-green floating-badge">Akses Seumur Hidup</span></div>' +
        '<div class="mod-body"><div class="mod-title">' + esc(m.judul_modul) + '</div>' +
        '<div><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;"><span>' + m.materi_selesai + '/' + m.jumlah_materi + ' Materi selesai</span><b style="color:var(--primary);">' + m.progres_pct + '%</b></div>' +
        '<div class="prog-track"><div class="prog-fill' + (m.progres_pct >= 100 ? ' green' : '') + '" style="width:' + m.progres_pct + '%;"></div></div></div>' +
        '<div style="display:flex;gap:8px;margin-top:auto;">' +
        '<button class="btn btn-primary btn-sm" style="flex:1;" data-go="#/belajar/' + esc(m.id_modul) + '">' + icon('play') + ' Lanjutkan Belajar</button>' +
        (m.progres_pct >= 100 ? '<button class="btn btn-purple btn-sm" data-go="#/sertifikat">' + icon('award') + '</button>' : '') +
        '</div></div></article>';
    }).join('') : '<div class="card"><div class="empty-state"><div class="empty-icon">' + icon('book-open') + '</div><h3>Belum ada modul dimiliki</h3><p>Pilih modul di katalog dan lakukan pembayaran sekali bayar untuk akses seumur hidup.</p><button class="btn btn-primary" data-go="#/katalog">Jelajahi Katalog</button></div></div>';

    const body =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:18px;">' +
      '<div><h2 style="font-size:22px;">Modul Saya</h2><p style="color:var(--text-muted);">Seluruh modul yang sudah Anda beli dengan akses seumur hidup.</p></div>' +
      '<div class="pill-tabs"><button class="pill-tab active" data-go="#/modul-saya">Modul Saya</button><button class="pill-tab" data-go="#/transaksi">Riwayat Bayar</button></div></div>' +
      '<div class="catalog-grid">' + cards + '</div>';
    return shellHtml('Modul Saya', 'Akses seumur hidup per modul yang telah dibeli', body, false);
  }

  function viewCheckout() {
    const ld = S.learnerData;
    const mod = ((ld && ld.catalog) || []).find(function (m) { return m.id_modul === S.params.id; }) ||
                ((S.publicData && S.publicData.modules) || []).find(function (m) { return m.id_modul === S.params.id; });
    const trx = S.checkout.trx;
    const rekList = parseRekening(settings().REKENING_LIST);
    if (!mod) return shellHtml('Checkout Modul', 'Pembayaran & aktivasi modul', '<div class="card">Memuat data modul...</div>', false);

    const step = trx ? (trx.status_bayar === 'Disetujui' ? 4 : (trx.url_bukti_bayar ? 3 : 2)) : 1;
    const pf = S.checkout.pendingFile;

    const body =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:18px;">' +
      '<div><h2 style="font-size:22px;">Pembayaran & Aktivasi Modul</h2><p style="color:var(--text-muted);">Selesaikan pembayaran sekali bayar lalu unggah bukti transfer.</p></div>' +
      '<div class="pill-tabs"><button class="pill-tab" data-go="#/modul-saya">Modul Saya</button><button class="pill-tab active">Checkout & Status Bayar</button></div></div>' +

      '<div class="split-review" style="grid-template-columns:1fr 1.1fr;">' +
      // Kiri: Invoice & Rekening
      '<div class="card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">' +
      '<div><div style="font-size:11px;font-weight:700;color:var(--text-muted);letter-spacing:.05em;">NOMOR INVOICE</div>' +
      '<div style="display:flex;align-items:center;gap:8px;"><b style="font-size:18px;color:var(--primary);" class="tabular-nums">' + esc(trx ? trx.kode_invoice : 'MEMBUAT...') + '</b>' +
      (trx ? '<button class="icon-btn" style="width:28px;height:28px;" data-copy="' + esc(trx.kode_invoice) + '" data-label="Invoice">' + icon('copy') + '</button>' : '') + '</div></div>' +
      '<span class="badge badge-blue">Akses Selamanya</span></div>' +
      '<div style="display:flex;gap:12px;padding:12px;background:var(--bg-canvas);border-radius:12px;margin-bottom:16px;align-items:center;">' +
      (safeUrl(mod.thumbnail_url) ? '<img src="' + esc(safeUrl(mod.thumbnail_url)) + '" style="width:80px;height:56px;object-fit:cover;border-radius:8px;" />' : '') +
      '<div><b style="display:block;font-size:14px;">' + esc(mod.judul_modul) + '</b><span class="mod-price tabular-nums" style="color:var(--primary);">' + rp(mod.harga) + '</span></div></div>' +
      '<h4 style="font-size:13.5px;margin-bottom:10px;display:flex;gap:6px;align-items:center;">' + icon('landmark') + ' Transfer Bank Manual</h4>' +
      rekList.map(function (r) {
        return '<div class="rail-item" style="margin-bottom:8px;cursor:default;"><div><span style="display:block;">' + esc(r.bank) + ' (a.n. ' + esc(r.atas_nama) + ')</span><b style="font-size:15px;" class="tabular-nums">' + esc(r.norek) + '</b></div>' +
          '<button class="btn btn-outline btn-sm" data-copy="' + esc(r.norek) + '" data-label="No. Rekening">' + icon('copy') + ' Salin</button></div>';
      }).join('') +
      '<div style="margin-top:16px;padding:16px;border-radius:12px;background:var(--bg-canvas);text-align:center;">' +
      '<b style="display:block;font-size:13.5px;margin-bottom:4px;">Pembayaran Instan QRIS</b><p style="font-size:12px;color:var(--text-muted);margin-bottom:10px;">NMID: ' + esc(settings().QRIS_NMID || 'ID1020394857123') + '</p>' +
      (safeUrl(settings().QRIS_URL) ? '<img src="' + esc(safeUrl(settings().QRIS_URL)) + '" style="max-width:190px;margin:0 auto;border-radius:10px;" />' : '<div style="width:160px;height:160px;margin:0 auto;border-radius:12px;background:#fff;border:1px dashed var(--border-strong);display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--text-muted);font-size:11.5px;">' + icon('qr-code') + '<span style="margin-top:6px;">Upload QRIS di Pengaturan</span></div>') +
      '</div></div>' +

      // Kanan: Stepper & Upload Bukti
      '<div class="card">' +
      '<div class="stepper">' +
      ['Pilih Modul', 'Transfer', 'Unggah Bukti', 'Aktif'].map(function (lbl, i) {
        const n = i + 1;
        const cls = n < step ? 'done' : (n === step ? 'active' : '');
        return '<div class="step ' + cls + '"><div class="step-num">' + (n < step ? '✓' : n) + '</div><div class="step-lbl">' + lbl + '</div></div>';
      }).join('') + '</div>' +
      '<form id="form-upload-proof">' +
      '<div class="field"><label>Metode Pembayaran</label><select class="select" id="pay-method">' +
      rekList.map(function (r) { return '<option value="Transfer ' + esc(r.bank) + '">Transfer ' + esc(r.bank) + ' (' + esc(r.norek) + ')</option>'; }).join('') +
      '<option value="QRIS Instan">QRIS Instan</option></select></div>' +
      '<div class="field"><label>Bukti Transfer (JPG/PNG/PDF, Maks 5 MB)</label>' +
      '<div class="dropzone" id="proof-dropzone"><input type="file" id="proof-file-input" accept="image/*,application/pdf" hidden />' + icon('cloud-upload') +
      '<div><b>Klik atau seret berkas bukti transfer ke sini</b></div><div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Gambar akan dikompresi otomatis agar unggah instan.</div></div>' +
      (pf ? '<div class="rail-item" style="margin-top:10px;background:var(--green-tint);"><div><b>' + esc(pf.fileName) + '</b><span>Siap dikirim</span></div><button type="button" class="icon-btn" id="btn-remove-proof" style="color:var(--danger);">' + icon('trash-2') + '</button></div>' : '') +
      '</div>' +
      '<button type="submit" class="btn btn-primary btn-block btn-lg" id="btn-send-proof"' + (!trx || !pf ? ' disabled' : '') + '>' + icon('send') + ' Kirim Bukti Pembayaran</button>' +
      '</form>' +
      (trx && trx.status_bayar === 'Disetujui' ? '<div style="margin-top:16px;padding:14px;border-radius:12px;background:var(--green-badge-bg);color:var(--green-badge-text);font-weight:600;display:flex;justify-content:space-between;align-items:center;gap:10px;"><span>' + icon('check-circle-2') + ' Akses Seumur Hidup Telah Aktif!</span><button class="btn btn-green btn-sm" data-go="#/belajar/' + esc(mod.id_modul) + '">Mulai Belajar</button></div>' : '') +
      (trx && trx.status_bayar === 'Menunggu' && trx.url_bukti_bayar ? '<div style="margin-top:16px;padding:14px;border-radius:12px;background:var(--amber-bg);color:var(--amber-text);font-size:13px;"><b>Menunggu Verifikasi Admin</b><br>Bukti transfer telah diterima. Notifikasi email akan dikirim begitu Admin menyetujui akses seumur hidup Anda.</div>' : '') +
      (trx && trx.status_bayar === 'Ditolak' ? '<div style="margin-top:16px;padding:14px;border-radius:12px;background:var(--danger-bg);color:var(--danger-text);font-size:13px;"><b>Pembayaran Ditolak</b><br>Alasan: ' + esc(trx.catatan_admin || 'Bukti belum sesuai.') + '<br>Silakan unggah ulang bukti transfer di atas.</div>' : '') +
      '</div></div>';

    return shellHtml('Checkout Modul', 'Konfirmasi pembayaran sekali bayar seumur hidup', body, false);
  }

  function viewLearning() {
    const lr = S.learning;
    if (!lr) {
      return shellHtml('Ruang Belajar', 'Memuat video & materi...', '<div class="skeleton" style="height:420px;"></div>', false);
    }
    const lessons = lr.lessons || [];
    const cur = lessons.find(function (l) { return l.id_materi === S.activeLessonId; }) || lessons[0];
    if (cur) S.activeLessonId = cur.id_materi;
    const curIdx = cur ? lessons.indexOf(cur) : -1;
    const pct = lr.progres_pct || 0;
    const is100 = pct >= 100;

    const body =
      '<div class="card" style="padding:14px 18px;margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">' +
      '<div style="display:flex;align-items:center;gap:12px;min-width:0;"><button class="btn btn-outline btn-sm" data-go="#/modul-saya">' + icon('arrow-left') + ' Modul Saya</button>' +
      '<b style="font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(lr.module.judul_modul) + '</b></div>' +
      '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">' +
      '<div style="display:flex;align-items:center;gap:8px;min-width:170px;"><div class="prog-track" style="width:110px;"><div class="prog-fill' + (is100 ? ' green' : '') + '" style="width:' + pct + '%;"></div></div><b style="font-size:13px;color:var(--primary);">' + pct + '%</b></div>' +
      '<button class="btn ' + (is100 ? 'btn-purple' : 'btn-outline') + ' btn-sm" id="btn-claim-cert"' + (!is100 ? ' disabled' : '') + '>' + icon('award') + ' ' + (lr.certificate ? 'Lihat Sertifikat' : 'Terbitkan Sertifikat') + '</button>' +
      '</div></div>' +

      '<div class="learn-grid">' +
      '<div style="display:flex;flex-direction:column;gap:16px;min-width:0;">' +
      '<div class="video-box">' +
      (cur && cur.url_video ? '<iframe src="' + esc(getEmbedVideo(cur.url_video)) + '" allowfullscreen loading="lazy"></iframe>' : '<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#94A3B8;">Video belum tersedia untuk materi ini.</div>') +
      '</div>' +
      (cur ? '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">' +
        '<div><span class="badge badge-blue" style="margin-bottom:6px;">Materi ' + (curIdx + 1) + ' dari ' + lessons.length + '</span><h2 style="font-size:20px;">' + esc(cur.judul_materi) + '</h2></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        '<button class="btn ' + (cur.status_selesai ? 'btn-green' : 'btn-outline-green') + ' btn-pill" id="btn-toggle-complete">' + icon('check-circle-2') + ' ' + (cur.status_selesai ? 'Selesai' : 'Tandai Selesai') + '</button>' +
        '<button class="btn btn-outline btn-sm" id="btn-prev-lesson"' + (curIdx <= 0 ? ' disabled' : '') + '>' + icon('chevron-left') + '</button>' +
        '<button class="btn btn-outline btn-sm" id="btn-next-lesson"' + (curIdx >= lessons.length - 1 ? ' disabled' : '') + '>' + icon('chevron-right') + '</button>' +
        '</div></div>' +
        '<div class="line-tabs">' +
        '<button class="line-tab' + (S.learnTab === 'files' ? ' active' : '') + '" data-ltab="files">File Pendukung</button>' +
        '<button class="line-tab' + (S.learnTab === 'notes' ? ' active' : '') + '" data-ltab="notes">Catatan Materi</button>' +
        '<button class="line-tab' + (S.learnTab === 'personal' ? ' active' : '') + '" data-ltab="personal">Catatan Pribadi</button>' +
        '</div>' +
        (S.learnTab === 'files' ? (cur.url_file_pendukung
          ? '<div class="rail-item" style="cursor:default;"><div style="display:flex;align-items:center;gap:12px;"><div class="kpi-icon orange">' + icon('file-text') + '</div><div><b>' + esc(cur.nama_file_pendukung || 'File Pendukung Materi') + '</b><span>Dokumen pendamping pelajaran</span></div></div><a class="btn btn-outline-primary btn-sm" href="' + esc(safeUrl(cur.url_file_pendukung)) + '" target="_blank" rel="noopener">' + icon('download') + ' Unduh File</a></div>'
          : '<div style="color:var(--text-muted);font-size:13.5px;padding:10px 0;">Tidak ada file tambahan pada materi ini.</div>') : '') +
        (S.learnTab === 'notes' ? '<div style="white-space:pre-line;line-height:1.75;color:var(--text-secondary);background:var(--blue-tint);border-left:4px solid var(--primary);padding:16px;border-radius:10px;">' + esc(cur.catatan_materi || cur.deskripsi || 'Belum ada catatan resmi instruktur.') + '</div>' : '') +
        (S.learnTab === 'personal' ? '<div class="field"><textarea class="textarea" id="personal-note" placeholder="Tulis ringkasan atau catatan pribadi Anda untuk materi ini...">' + esc(cur.catatan_pribadi || '') + '</textarea></div><div style="display:flex;justify-content:flex-end;"><button class="btn btn-primary btn-sm" id="btn-save-note">' + icon('save') + ' Simpan Catatan</button></div>' : '') +
        '</div>' : '') +
      '</div>' +

      '<aside class="card" style="padding:0;overflow:hidden;">' +
      '<div style="padding:16px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;"><h3>Daftar Materi</h3><span class="badge badge-blue">' + (lr.done_count || 0) + '/' + lessons.length + ' Selesai</span></div>' +
      '<div>' + lessons.map(function (l, i) {
        const isAct = cur && l.id_materi === cur.id_materi;
        return '<div class="lesson-row' + (isAct ? ' active' : '') + '" data-lesson="' + esc(l.id_materi) + '">' +
          '<div class="lesson-check' + (l.status_selesai ? ' done' : (isAct ? ' playing' : '')) + '">' + (l.status_selesai ? icon('check') : (isAct ? icon('play') : '')) + '</div>' +
          '<div><b style="font-size:13px;display:block;color:' + (isAct ? 'var(--primary)' : 'var(--text)') + ';">' + (i + 1) + '. ' + esc(l.judul_materi) + '</b><span style="font-size:11.5px;color:var(--text-muted);">' + (l.url_file_pendukung ? 'Video & File' : 'Video') + (l.status_selesai ? ' • Selesai' : '') + '</span></div></div>';
      }).join('') + '</div></aside></div>';

    return shellHtml('Ruang Belajar', lr.module.judul_modul, body, false);
  }

  function viewSertifikat() {
    const ld = S.learnerData || { certificates: [], ownedModules: [] };
    const certs = ld.certificates || [];
    const incomplete = (ld.ownedModules || []).filter(function (m) { return !m.sertifikat; });

    const body =
      '<div style="margin-bottom:18px;"><h2 style="font-size:22px;">Sertifikat Saya</h2><p style="color:var(--text-muted);">Sertifikat resmi PDF otomatis terbuka saat progres modul mencapai 100%.</p></div>' +
      '<div class="form-grid-2" style="margin-bottom:24px;">' +
      (certs.map(function (c) {
        const vUrl = location.origin + location.pathname + '#/verifikasi?code=' + encodeURIComponent(c.nomor_sertifikat);
        return '<div class="cert-preview"><div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px;">' +
          '<span class="badge badge-purple">' + icon('award') + ' Terverifikasi Resmi</span><span class="badge badge-neutral">' + esc(c.tanggal_terbit) + '</span></div>' +
          '<h3 style="font-size:18px;margin-bottom:4px;">' + esc(c.judul_modul) + '</h3>' +
          '<p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">Penerima: <b>' + esc(c.nama_peserta) + '</b></p>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;"><span class="badge badge-blue tabular-nums">' + esc(c.nomor_sertifikat) + '</span><span class="badge badge-green">Kode: ' + esc(c.kode_verifikasi) + '</span></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button class="btn btn-purple btn-sm" data-dl-cert="' + esc(c.id_sertifikat) + '">' + icon('download') + ' Unduh PDF</button>' +
          '<button class="btn btn-outline btn-sm" data-copy="' + esc(vUrl) + '" data-label="Link Verifikasi">' + icon('link') + ' Salin Link Verifikasi</button>' +
          '</div></div>';
      }).join('')) +
      (incomplete.map(function (m) {
        return '<div class="card" style="background:var(--surface-low);border-style:dashed;">' +
          '<span class="badge badge-neutral" style="margin-bottom:10px;">' + icon('lock') + ' Belum Terbuka</span>' +
          '<h4 style="font-size:15px;margin-bottom:6px;">' + esc(m.judul_modul) + '</h4>' +
          '<p style="font-size:12.5px;color:var(--text-muted);margin-bottom:10px;">Selesaikan 100% materi untuk menerbitkan sertifikat.</p>' +
          '<div class="prog-track" style="margin-bottom:12px;"><div class="prog-fill" style="width:' + m.progres_pct + '%;"></div></div>' +
          '<button class="btn btn-outline-primary btn-sm" data-go="#/belajar/' + esc(m.id_modul) + '">Lanjutkan (' + m.progres_pct + '%)</button></div>';
      }).join('')) +
      '</div>' +
      (!certs.length && !incomplete.length ? '<div class="card"><div class="empty-state"><div class="empty-icon">' + icon('award') + '</div><h3>Belum ada sertifikat</h3><p>Beli dan selesaikan modul pertama Anda untuk meraih sertifikat kelulusan resmi.</p><button class="btn btn-primary" data-go="#/katalog">Jelajahi Modul</button></div></div>' : '');

    return shellHtml('Sertifikat Saya', 'Unduh sertifikat PDF & bagikan tautan verifikasi', body, false);
  }

  function viewTransaksi() {
    const ld = S.learnerData || { transactions: [], catalog: [] };
    const modMap = {};
    (ld.catalog || []).forEach(function (m) { modMap[m.id_modul] = m.judul_modul; });
    const rows = ld.transactions || [];

    const body =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">' +
      '<div><h2 style="font-size:22px;">Riwayat Transaksi Pribadi</h2><p style="color:var(--text-muted);">Pantau status verifikasi pembayaran modul Anda.</p></div>' +
      '<button class="btn btn-primary btn-sm" data-go="#/katalog">' + icon('plus') + ' Beli Modul Lain</button></div>' +
      '<div class="card" style="padding:0;overflow:hidden;"><div class="table-wrap"><table class="data-table"><thead><tr><th>Invoice</th><th>Modul</th><th>Nominal</th><th>Tanggal</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (t) {
        return '<tr><td><b style="color:var(--primary);" class="tabular-nums">' + esc(t.kode_invoice) + '</b></td>' +
          '<td>' + esc(modMap[t.id_modul] || t.id_modul) + '</td>' +
          '<td><b class="tabular-nums">' + rp(t.nominal) + '</b></td>' +
          '<td>' + fmtDate(t.tanggal_bayar) + '</td>' +
          '<td>' + statusBadge(t.status_bayar) + '</td>' +
          '<td>' + (t.status_bayar === 'Disetujui'
            ? '<button class="btn btn-outline-green btn-sm" data-go="#/belajar/' + esc(t.id_modul) + '">Buka Modul</button>'
            : '<button class="btn btn-outline-primary btn-sm" data-go="#/checkout/' + esc(t.id_modul) + '">' + (t.status_bayar === 'Ditolak' ? 'Unggah Ulang' : 'Lihat Detail') + '</button>') + '</td></tr>';
      }).join('') : '<tr><td colspan="6"><div class="empty-state"><p>Belum ada riwayat transaksi.</p></div></td></tr>') +
      '</tbody></table></div></div>';
    return shellHtml('Riwayat Transaksi', 'Status pembelian & pembayaran modul Anda', body, false);
  }

  function viewProfil() {
    const u = S.user || {};
    const body =
      '<div class="form-grid-2">' +
      '<div class="card"><div class="card-head"><h3>Informasi Profil</h3></div>' +
      '<form id="form-profile">' +
      '<div class="field"><label>Nama Lengkap (Nama pada Sertifikat)</label><input class="input" id="prof-nama" value="' + esc(u.nama || '') + '" required /></div>' +
      '<div class="field"><label>Email</label><input class="input" value="' + esc(u.email || '') + '" disabled /></div>' +
      '<div class="field"><label>Nomor WhatsApp</label><input class="input" id="prof-wa" value="' + esc(u.no_wa || '') + '" required /></div>' +
      '<button type="submit" class="btn btn-primary">' + icon('save') + ' Simpan Profil</button></form></div>' +
      '<div class="card"><div class="card-head"><h3>Ubah Kata Sandi</h3></div>' +
      '<form id="form-chpass">' +
      '<div class="field"><label>Kata Sandi Lama</label><input class="input" id="cp-old" type="password" required /></div>' +
      '<div class="field"><label>Kata Sandi Baru</label><input class="input" id="cp-new" type="password" placeholder="Minimal 8 karakter" required /></div>' +
      '<button type="submit" class="btn btn-outline-primary">' + icon('key-round') + ' Perbarui Kata Sandi</button></form></div></div>';
    return shellHtml('Profil Saya', 'Kelola identitas akun & keamanan kata sandi', body, false);
  }

  // ==========================================================================
  // VIEWS — SECTION 4: ADMIN PANEL (W-10, W-11, W-12, W-13, W-14)
  // ==========================================================================
  function viewAdminDash() {
    const ad = S.adminData;
    if (!ad) return shellHtml('Dashboard Admin', 'Memuat ringkasan operasional...', '<div class="kpi-grid"><div class="skeleton" style="height:110px;"></div><div class="skeleton" style="height:110px;"></div><div class="skeleton" style="height:110px;"></div><div class="skeleton" style="height:110px;"></div></div>', true);
    const k = ad.kpi || {};
    const body =
      '<div class="kpi-grid" style="margin-bottom:20px;">' +
      '<div class="kpi-card"><div class="kpi-head"><div class="kpi-icon blue">' + icon('wallet') + '</div><span class="kpi-trend">↑ +14%</span></div><div class="kpi-value tabular-nums">' + rp(k.total_pendapatan) + '</div><div class="kpi-label">Total Pendapatan</div></div>' +
      '<div class="kpi-card"><div class="kpi-head"><div class="kpi-icon green">' + icon('users') + '</div><span class="kpi-trend">↑ +8.5%</span></div><div class="kpi-value tabular-nums">' + (k.total_peserta || 0) + '</div><div class="kpi-label">Total Peserta Aktif</div></div>' +
      '<div class="kpi-card"><div class="kpi-head"><div class="kpi-icon orange">' + icon('clock') + '</div><a class="badge badge-orange" style="cursor:pointer;" data-go="#/admin/verifikasi">Verifikasi &rarr;</a></div><div class="kpi-value tabular-nums">' + (k.transaksi_menunggu || 0) + '</div><div class="kpi-label">Transaksi Menunggu</div></div>' +
      '<div class="kpi-card"><div class="kpi-head"><div class="kpi-icon purple">' + icon('award') + '</div><span class="kpi-trend">↑ +18%</span></div><div class="kpi-value tabular-nums">' + (k.sertifikat_terbit || 0) + '</div><div class="kpi-label">Sertifikat Terbit</div></div>' +
      '</div>' +
      '<div class="charts-grid" style="margin-bottom:20px;">' +
      '<div class="card"><div class="card-head"><div><h3>Tren Pendapatan & Peserta Baru</h3><span class="sub">Pertumbuhan 6 bulan terakhir</span></div></div><div class="chart-wrap"><canvas id="chart-admin-trend"></canvas></div></div>' +
      '<div class="card"><div class="card-head"><div><h3>Porsi Penjualan Modul</h3><span class="sub">Distribusi pendapatan disetujui</span></div></div><div class="chart-wrap"><canvas id="chart-admin-donut"></canvas></div></div>' +
      '</div>' +
      '<div class="card" style="padding:0;overflow:hidden;"><div style="padding:16px 20px;display:flex;justify-content:space-between;align-items:center;"><h3>Transaksi Terbaru</h3><a style="font-size:13px;font-weight:600;cursor:pointer;" data-go="#/admin/laporan">Lihat Semua Transaksi &rarr;</a></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Invoice</th><th>Peserta</th><th>Modul</th><th>Nominal</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
      (ad.transactions || []).slice(0, 6).map(function (t) {
        return '<tr><td><b style="color:var(--primary);" class="tabular-nums">' + esc(t.kode_invoice) + '</b></td>' +
          '<td><b>' + esc(t.nama_peserta) + '</b></td><td>' + esc(t.judul_modul) + '</td>' +
          '<td class="tabular-nums"><b>' + rp(t.nominal) + '</b></td><td>' + statusBadge(t.status_bayar) + '</td>' +
          '<td><button class="btn btn-primary btn-sm" data-go="#/admin/verifikasi">Review</button></td></tr>';
      }).join('') + '</tbody></table></div></div>';
    return shellHtml('Dashboard Admin', 'Ringkasan operasional, analitik pendapatan & verifikasi', body, true);
  }

  function viewAdminModul() {
    const ad = S.adminData || { modules: [] };
    const body =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:18px;">' +
      '<div><h2 style="font-size:22px;">Kelola Modul & Materi</h2><p style="color:var(--text-muted);">Atur harga sekali bayar seumur hidup, video tutorial, file pendukung, dan preview gratis.</p></div>' +
      '<button class="btn btn-primary" id="btn-add-module">' + icon('plus') + ' Tambah Modul Baru</button></div>' +
      '<div class="card" style="padding:0;overflow:hidden;"><div class="table-wrap"><table class="data-table"><thead><tr><th>Modul</th><th>Kategori</th><th>Harga</th><th>Materi</th><th>Peserta</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
      ad.modules.map(function (m) {
        return '<tr><td><div style="display:flex;align-items:center;gap:10px;">' +
          (safeUrl(m.thumbnail_url) ? '<img src="' + esc(safeUrl(m.thumbnail_url)) + '" style="width:52px;height:36px;object-fit:cover;border-radius:7px;" />' : '') +
          '<b>' + esc(m.judul_modul) + '</b></div></td>' +
          '<td><span class="badge badge-blue">' + esc(m.kategori) + '</span></td>' +
          '<td class="tabular-nums"><b>' + rp(m.harga) + '</b></td>' +
          '<td>' + (m.jumlah_materi || 0) + ' Materi</td><td>' + (m.jumlah_peserta || 0) + '</td>' +
          '<td>' + statusBadge(m.status_aktif ? 'Aktif' : 'Nonaktif') + '</td>' +
          '<td><div style="display:flex;gap:6px;">' +
          '<button class="btn btn-outline btn-sm" data-edit-mod="' + esc(m.id_modul) + '">' + icon('pencil') + ' Edit</button>' +
          '<button class="btn btn-outline-primary btn-sm" data-manage-lessons="' + esc(m.id_modul) + '">' + icon('list-video') + ' Materi</button>' +
          '</div></td></tr>';
      }).join('') + '</tbody></table></div></div>';
    return shellHtml('Kelola Modul & Materi', 'CRUD modul berbayar & kurikulum video tutorial', body, true);
  }

  function viewAdminVerifikasi() {
    const ad = S.adminData || { transactions: [] };
    const queue = (ad.transactions || []).filter(function (t) { return t.status_bayar === 'Menunggu'; });
    if (!queue.length) {
      return shellHtml('Verifikasi Pembayaran', 'Antrean bukti transfer manual',
        '<div class="card"><div class="empty-state"><div class="empty-icon" style="background:var(--green-tint);color:var(--green-solid);">' + icon('check-circle-2') + '</div><h3>Semua pembayaran sudah diverifikasi!</h3><p>Tidak ada bukti transfer yang sedang menunggu tinjauan saat ini.</p><button class="btn btn-outline-primary" data-go="#/admin/laporan">Lihat Riwayat Laporan</button></div></div>', true);
    }
    if (S.verifyQueueIdx >= queue.length) S.verifyQueueIdx = 0;
    const t = queue[S.verifyQueueIdx];
    const proofUrl = safeUrl(t.url_bukti_bayar);

    const body =
      '<div class="card" style="padding:12px 16px;margin-bottom:18px;display:flex;align-items:center;gap:10px;overflow-x:auto;">' +
      '<span class="badge badge-amber" style="flex-shrink:0;">' + queue.length + ' Menunggu Verifikasi</span>' +
      queue.map(function (q, i) {
        return '<button class="chip' + (i === S.verifyQueueIdx ? ' active' : '') + '" data-vq="' + i + '">' + esc(q.kode_invoice) + ' · ' + esc(String(q.nama_peserta).split(' ')[0]) + '</button>';
      }).join('') + '</div>' +

      '<div class="split-review">' +
      '<div class="card"><div class="card-head"><div><h3>Bukti Transfer</h3><span class="sub">Diunggah ' + fmtDate(t.tanggal_bayar) + '</span></div>' +
      '<div style="display:flex;gap:6px;align-items:center;"><button class="icon-btn" id="btn-zoom-out">' + icon('zoom-out') + '</button><span style="font-size:12px;font-weight:700;">' + Math.round(S.proofZoom * 100) + '%</span><button class="icon-btn" id="btn-zoom-in">' + icon('zoom-in') + '</button>' +
      (proofUrl ? '<a class="btn btn-outline-primary btn-sm" href="' + esc(proofUrl) + '" target="_blank" rel="noopener">Buka Asli</a>' : '') + '</div></div>' +
      '<div class="proof-canvas">' +
      (proofUrl ? '<img src="' + esc(proofUrl) + '" style="transform:scale(' + S.proofZoom + ');" alt="Bukti Transfer" />' : '<div class="empty-state"><p>Peserta belum mengunggah berkas bukti transfer.</p></div>') +
      '</div></div>' +

      '<div class="card"><div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px;"><div><div style="font-size:11px;font-weight:700;color:var(--text-muted);letter-spacing:.05em;">DETAIL TRANSAKSI</div><h3 style="font-size:20px;" class="tabular-nums">' + esc(t.kode_invoice) + '</h3></div>' + statusBadge(t.status_bayar) + '</div>' +
      '<div style="display:grid;gap:12px;font-size:13.5px;margin-bottom:18px;">' +
      '<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:9px;"><span style="color:var(--text-muted);">Pembeli</span><div style="text-align:right;"><b>' + esc(t.nama_peserta) + '</b><div style="font-size:12px;color:var(--text-muted);">' + esc(t.email_peserta) + ' • ' + esc(t.no_wa_peserta) + '</div></div></div>' +
      '<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:9px;"><span style="color:var(--text-muted);">Modul</span><b>' + esc(t.judul_modul) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:9px;"><span style="color:var(--text-muted);">Metode</span><b>' + esc(t.metode_bayar) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><span style="color:var(--text-muted);">Nominal Transfer</span><b style="font-size:22px;color:var(--primary);" class="tabular-nums">' + rp(t.nominal) + '</b></div></div>' +
      '<div style="background:var(--orange-tint);border:1px solid #FED7AA;color:var(--orange-badge-text);padding:12px 14px;border-radius:12px;font-size:12.5px;display:flex;gap:8px;margin-bottom:16px;">' + icon('alert-triangle') + '<span>Pastikan nominal mutasi rekening sesuai sebelum mengaktifkan akses seumur hidup.</span></div>' +
      '<div style="display:flex;flex-direction:column;gap:10px;">' +
      '<button class="btn btn-green btn-pill btn-lg btn-block" data-approve-trx="' + esc(t.id_transaksi) + '">' + icon('check-circle-2') + ' SETUJUI & AKTIFKAN AKSES SEUMUR HIDUP</button>' +
      '<button class="btn btn-outline-danger btn-pill btn-lg btn-block" data-reject-trx="' + esc(t.id_transaksi) + '">' + icon('x-circle') + ' TOLAK PEMBAYARAN</button>' +
      '</div></div></div>';
    return shellHtml('Verifikasi Pembayaran', 'Panel review bukti transfer split-screen', body, true);
  }

  function getFilteredReportRows() {
    const ad = S.adminData || { transactions: [], users: [], progressSummary: [], certificates: [] };
    const f = S.reportFilter;
    const q = f.q.toLowerCase();
    if (S.reportTab === 'trx') {
      return ad.transactions.filter(function (t) {
        if (q && (t.kode_invoice + ' ' + t.nama_peserta + ' ' + t.email_peserta + ' ' + t.judul_modul).toLowerCase().indexOf(q) === -1) return false;
        if (f.modul && t.id_modul !== f.modul) return false;
        if (f.status && t.status_bayar !== f.status) return false;
        return true;
      });
    }
    if (S.reportTab === 'users') {
      return ad.users.filter(function (u) { return !q || (u.nama + ' ' + u.email + ' ' + u.no_wa).toLowerCase().indexOf(q) > -1; });
    }
    if (S.reportTab === 'progress') {
      return ad.progressSummary.filter(function (p) {
        if (q && (p.nama_peserta + ' ' + p.judul_modul).toLowerCase().indexOf(q) === -1) return false;
        if (f.modul && p.id_modul !== f.modul) return false;
        return true;
      });
    }
    return ad.certificates.filter(function (c) {
      return !q || (c.nomor_sertifikat + ' ' + c.nama_peserta + ' ' + c.judul_modul + ' ' + c.kode_verifikasi).toLowerCase().indexOf(q) > -1;
    });
  }

  function viewAdminLaporan() {
    const ad = S.adminData || { modules: [] };
    const rows = getFilteredReportRows();
    const f = S.reportFilter;
    const totalNom = S.reportTab === 'trx' ? rows.filter(function (t) { return t.status_bayar === 'Disetujui'; }).reduce(function (s, t) { return s + Number(t.nominal || 0); }, 0) : 0;

    let thead = '', tbody = '';
    if (S.reportTab === 'trx') {
      thead = '<tr><th>Invoice</th><th>Peserta</th><th>Modul</th><th>Tanggal</th><th>Nominal</th><th>Status</th></tr>';
      tbody = rows.map(function (t) {
        return '<tr><td><b style="color:var(--primary);" class="tabular-nums">' + esc(t.kode_invoice) + '</b></td><td><b>' + esc(t.nama_peserta) + '</b><div style="font-size:11.5px;color:var(--text-muted);">' + esc(t.email_peserta) + '</div></td><td>' + esc(t.judul_modul) + '</td><td>' + fmtDate(t.tanggal_bayar) + '</td><td class="tabular-nums"><b>' + rp(t.nominal) + '</b></td><td>' + statusBadge(t.status_bayar) + '</td></tr>';
      }).join('');
    } else if (S.reportTab === 'users') {
      thead = '<tr><th>Nama</th><th>Email</th><th>No WA</th><th>Modul Dimiliki</th><th>Role</th><th>Status</th><th>Aksi</th></tr>';
      tbody = rows.map(function (u) {
        return '<tr><td><b>' + esc(u.nama) + '</b></td><td>' + esc(u.email) + '</td><td>' + esc(u.no_wa) + '</td><td>' + (u.modul_dimiliki || 0) + '</td><td><span class="badge badge-blue">' + esc(u.role) + '</span></td><td>' + statusBadge(u.status_akun) + '</td>' +
          '<td>' + (u.role !== 'admin' ? '<button class="btn btn-outline btn-sm" data-toggle-user="' + esc(u.id_user) + '" data-next="' + (u.status_akun === 'Aktif' ? 'Nonaktif' : 'Aktif') + '">' + (u.status_akun === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan') + '</button>' : '-') + '</td></tr>';
      }).join('');
    } else if (S.reportTab === 'progress') {
      thead = '<tr><th>Peserta</th><th>Modul</th><th>Selesai</th><th>Progres</th><th>Tgl Aktif</th></tr>';
      tbody = rows.map(function (p) {
        return '<tr><td><b>' + esc(p.nama_peserta) + '</b></td><td>' + esc(p.judul_modul) + '</td><td>' + p.materi_selesai + '/' + p.total_materi + '</td><td style="min-width:140px;"><div style="display:flex;align-items:center;gap:8px;"><div class="prog-track"><div class="prog-fill' + (p.progres_pct >= 100 ? ' green' : '') + '" style="width:' + p.progres_pct + '%;"></div></div><b class="tabular-nums">' + p.progres_pct + '%</b></div></td><td>' + fmtDate(p.tanggal_aktif) + '</td></tr>';
      }).join('');
    } else {
      thead = '<tr><th>Nomor Seri</th><th>Kode Verifikasi</th><th>Peserta</th><th>Modul</th><th>Tanggal Terbit</th><th>Aksi</th></tr>';
      tbody = rows.map(function (c) {
        return '<tr><td><b style="color:var(--purple-solid);" class="tabular-nums">' + esc(c.nomor_sertifikat) + '</b></td><td><code>' + esc(c.kode_verifikasi) + '</code></td><td>' + esc(c.nama_peserta) + '</td><td>' + esc(c.judul_modul) + '</td><td>' + esc(c.tanggal_terbit) + '</td>' +
          '<td><button class="btn btn-outline-primary btn-sm" data-dl-cert="' + esc(c.id_sertifikat) + '">' + icon('download') + ' PDF</button></td></tr>';
      }).join('');
    }

    const body =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px;">' +
      '<div><h2 style="font-size:22px;">Laporan & Analitik Data</h2><p style="color:var(--text-muted);">Filter data real-time dan ekspor langsung ke Excel (.xlsx) atau PDF.</p></div>' +
      '<div style="display:flex;gap:8px;"><button class="btn btn-outline-green btn-pill" id="btn-export-excel">' + icon('sheet') + ' Ekspor Excel</button>' +
      '<button class="btn btn-outline-danger btn-pill" id="btn-export-pdf">' + icon('file-text') + ' Ekspor PDF</button></div></div>' +

      '<div class="line-tabs">' +
      [['trx', 'Transaksi'], ['users', 'Data Pengguna'], ['progress', 'Progres Peserta'], ['certs', 'Log Sertifikat Terbit']].map(function (t) {
        return '<button class="line-tab' + (S.reportTab === t[0] ? ' active' : '') + '" data-rtab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>' +

      '<div class="card" style="padding:0;overflow:hidden;">' +
      '<div style="padding:14px 16px;border-bottom:1px solid var(--border);display:flex;gap:10px;flex-wrap:wrap;align-items:center;">' +
      '<input class="input" id="rep-q" style="max-width:260px;height:38px;" value="' + esc(f.q) + '" placeholder="Cari data..." />' +
      (S.reportTab === 'trx' || S.reportTab === 'progress' ? '<select class="select" id="rep-mod" style="max-width:220px;height:38px;"><option value="">Semua Modul</option>' + ad.modules.map(function (m) { return '<option value="' + esc(m.id_modul) + '"' + (f.modul === m.id_modul ? ' selected' : '') + '>' + esc(m.judul_modul) + '</option>'; }).join('') + '</select>' : '') +
      (S.reportTab === 'trx' ? '<select class="select" id="rep-st" style="max-width:170px;height:38px;"><option value="">Semua Status</option><option value="Menunggu"' + (f.status === 'Menunggu' ? ' selected' : '') + '>Menunggu</option><option value="Disetujui"' + (f.status === 'Disetujui' ? ' selected' : '') + '>Disetujui</option><option value="Ditolak"' + (f.status === 'Ditolak' ? ' selected' : '') + '>Ditolak</option></select>' : '') +
      '<button class="btn btn-ghost btn-sm" id="btn-rep-reset">' + icon('rotate-ccw') + ' Reset</button></div>' +
      '<div class="table-wrap"><table class="data-table"><thead>' + thead + '</thead><tbody>' + (tbody || '<tr><td colspan="7"><div class="empty-state"><p>Tidak ada data sesuai filter.</p></div></td></tr>') + '</tbody></table></div>' +
      '<div class="table-summary"><span>Menampilkan ' + rows.length + ' entri terfilter</span>' + (S.reportTab === 'trx' ? '<span class="tabular-nums">Total Pendapatan Disetujui: ' + rp(totalNom) + '</span>' : '') + '</div></div>';
    return shellHtml('Laporan & Ekspor', 'Ekspor tabel transaksi, peserta, progres & sertifikat', body, true);
  }

  function viewAdminPengaturan() {
    const sd = S.settingsData || { settings: settings(), secrets: {}, system: { gmail_quota_remaining: 88, version: '1.0.0' } };
    const st = sd.settings || {};
    const sec = sd.secrets || {};
    const qRem = sd.system.gmail_quota_remaining;
    const qPct = Math.min(100, Math.round((qRem / 100) * 100));

    const body =
      '<div style="display:flex;flex-direction:column;gap:18px;">' +
      '<div class="card"><div class="card-head"><h3>1. Identitas Platform & Footer</h3></div>' +
      '<form id="form-settings"><div class="form-grid-2">' +
      '<div class="field"><label>Nama Platform</label><input class="input" name="APP_NAME" value="' + esc(st.APP_NAME || '') + '" /></div>' +
      '<div class="field"><label>Tagline</label><input class="input" name="APP_TAGLINE" value="' + esc(st.APP_TAGLINE || '') + '" /></div>' +
      '<div class="field"><label>Kontak WhatsApp</label><input class="input" name="KONTAK_WA" value="' + esc(st.KONTAK_WA || '') + '" /></div>' +
      '<div class="field"><label>Email Support</label><input class="input" name="EMAIL_SUPPORT" value="' + esc(st.EMAIL_SUPPORT || '') + '" /></div>' +
      '<div class="field"><label>URL Website</label><input class="input" name="WEBSITE_URL" value="' + esc(st.WEBSITE_URL || '') + '" /></div>' +
      '<div class="field"><label>Alamat Footer</label><input class="input" name="ALAMAT_FOOTER" value="' + esc(st.ALAMAT_FOOTER || '') + '" /></div>' +
      '<div class="field"><label>Prefix Nomor Sertifikat</label><input class="input" name="CERT_PREFIX" value="' + esc(st.CERT_PREFIX || 'CRT-2026') + '" /></div>' +
      '<div class="field"><label>NMID QRIS</label><input class="input" name="QRIS_NMID" value="' + esc(st.QRIS_NMID || '') + '" /></div>' +
      '<div class="field"><label>Nama Penandatangan Sertifikat</label><input class="input" name="NAMA_PENANDATANGAN" value="' + esc(st.NAMA_PENANDATANGAN || '') + '" /></div>' +
      '<div class="field"><label>Jabatan Penandatangan</label><input class="input" name="JABATAN_PENANDATANGAN" value="' + esc(st.JABATAN_PENANDATANGAN || '') + '" /></div>' +
      '</div><div class="field"><label>Daftar Rekening (JSON)</label><textarea class="textarea" name="REKENING_LIST" style="font-family:monospace;font-size:12px;">' + esc(st.REKENING_LIST || '[]') + '</textarea></div>' +
      '<div style="display:flex;justify-content:flex-end;"><button type="submit" class="btn btn-primary">' + icon('save') + ' Simpan Pengaturan Publik</button></div></form></div>' +

      '<div class="card"><div class="card-head"><div><h3>2. Rahasia & API Key (Script Properties)</h3><span class="sub">Disimpan terenkripsi di Script Properties backend — tidak pernah dikirim mentah ke browser.</span></div><span class="badge badge-green">R1–R13 Aman</span></div>' +
      '<form id="form-secrets"><div class="form-grid-2">' +
      ['EMAIL_ADMIN', 'CERT_TEMPLATE_ID', 'FONNTE_TOKEN', 'WEBHOOK_SECRET'].map(function (k) {
        const info = sec[k] || { ada: false, masked: '' };
        return '<div class="field"><label>' + k + ' ' + (info.ada ? '<span class="badge badge-green">' + esc(info.masked) + '</span>' : '<span class="badge badge-neutral">Belum diisi</span>') + '</label>' +
          '<input class="input" name="' + k + '" placeholder="Kosong = tidak berubah | Ketik __HAPUS__ untuk hapus" /></div>';
      }).join('') +
      '</div><div style="display:flex;justify-content:flex-end;"><button type="submit" class="btn btn-outline-primary">' + icon('shield') + ' Simpan Rahasia ke Script Properties</button></div></form></div>' +

      '<div class="form-grid-2">' +
      '<div class="card"><div class="card-head"><h3>3. Performa & Kuota GAS</h3></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;"><span>Kuota Email Gmail Tersisa Hari Ini</span><b>' + qRem + ' / 100</b></div>' +
      '<div class="prog-track" style="margin-bottom:16px;"><div class="prog-fill green" style="width:' + qPct + '%;"></div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn btn-outline-primary btn-sm" id="btn-clear-cache">' + icon('refresh-cw') + ' Bersihkan Cache Katalog</button>' +
      '<button class="btn btn-outline btn-sm" id="btn-manage-ann">' + icon('megaphone') + ' Kelola Pengumuman</button></div></div>' +

      '<div class="card"><div class="card-head"><h3>4. Migrasi & Delta-Sync Database</h3><span class="badge badge-blue">Idempoten</span></div>' +
      '<p style="font-size:12.5px;color:var(--text-muted);margin-bottom:12px;">Pindahkan data dari spreadsheet versi lama secara read-only tanpa menyentuh file sumber.</p>' +
      '<div class="field"><input class="input" id="mig-source" placeholder="Tempel ID atau URL Spreadsheet LAMA..." /></div>' +
      '<div style="display:flex;gap:8px;"><button class="btn btn-outline-primary btn-sm" id="btn-mig-dry">' + icon('scan-search') + ' Dry-Run (Pindai)</button>' +
      '<button class="btn btn-primary btn-sm" id="btn-mig-run">' + icon('database') + ' Jalankan Sync</button></div>' +
      (S.migrasiResult ? '<div style="margin-top:12px;padding:12px;background:var(--blue-tint);border-radius:10px;font-size:12.5px;"><b>' + (S.migrasiResult.dryRun ? 'Hasil Simulasi (Dry-Run)' : 'Sinkronisasi Selesai') + '</b>: +' + S.migrasiResult.totals.inserted + ' baru, ' + S.migrasiResult.totals.updated + ' diperbarui, ' + S.migrasiResult.totals.skipped + ' dilewati.</div>' : '') +
      '</div></div></div>';
    return shellHtml('Pengaturan Platform', 'Konfigurasi brand, pembayaran, rahasia GAS & migrasi database', body, true);
  }

  // ==========================================================================
  // MODAL HELPERS (Forgot Password, Module CRUD, Lesson CRUD, Reject Reason)
  // ==========================================================================
  function showForgotModal() {
    openModal('Reset Kata Sandi via OTP Email',
      '<form id="m-otp-req"><div class="field"><label>Email Terdaftar</label><input class="input" id="fp-email" type="email" required placeholder="nama@email.com" /></div>' +
      '<button type="submit" class="btn btn-outline-primary btn-block">Kirim Kode OTP</button></form>' +
      '<hr style="border:none;border-top:1px solid var(--border);margin:16px 0;" />' +
      '<form id="m-otp-reset"><div class="field"><label>Kode OTP (6 digit)</label><input class="input" id="fp-otp" placeholder="123456" required /></div>' +
      '<div class="field"><label>Kata Sandi Baru</label><input class="input" id="fp-new" type="password" placeholder="Minimal 8 karakter" required /></div>' +
      '<button type="submit" class="btn btn-primary btn-block">Simpan Kata Sandi Baru</button></form>');
    document.getElementById('m-otp-req').onsubmit = async function (e) {
      e.preventDefault();
      const res = await EduAPI.call('auth.forgotOtp', { email: document.getElementById('fp-email').value });
      toast(res.message || 'Kode OTP dikirim.', res.success ? 'success' : 'error');
    };
    document.getElementById('m-otp-reset').onsubmit = async function (e) {
      e.preventDefault();
      const res = await EduAPI.call('auth.resetPassword', {
        email: document.getElementById('fp-email').value,
        otp: document.getElementById('fp-otp').value,
        newPassword: document.getElementById('fp-new').value
      });
      toast(res.message || 'Selesai.', res.success ? 'success' : 'error');
      if (res.success) closeModal();
    };
  }

  function showModuleModal(mod) {
    const m = mod || { judul_modul: '', kategori: 'Web Development', deskripsi: '', thumbnail_url: '', harga: 149000, estimasi_durasi: '4 Jam', urutan: 1, status_aktif: true };
    openModal(m.id_modul ? 'Edit Modul' : 'Tambah Modul Baru',
      '<form id="m-mod-form"><div class="field"><label>Judul Modul</label><input class="input" name="judul_modul" value="' + esc(m.judul_modul) + '" required /></div>' +
      '<div class="form-grid-2"><div class="field"><label>Kategori</label><input class="input" name="kategori" value="' + esc(m.kategori) + '" required /></div>' +
      '<div class="field"><label>Harga Sekali Bayar (Rp)</label><input class="input" type="number" name="harga" value="' + esc(m.harga) + '" required /></div></div>' +
      '<div class="form-grid-2"><div class="field"><label>Estimasi Durasi</label><input class="input" name="estimasi_durasi" value="' + esc(m.estimasi_durasi) + '" /></div>' +
      '<div class="field"><label>Urutan Tampil</label><input class="input" type="number" name="urutan" value="' + esc(m.urutan) + '" /></div></div>' +
      '<div class="field"><label>URL Thumbnail (atau Link Drive)</label><input class="input" name="thumbnail_url" value="' + esc(m.thumbnail_url) + '" placeholder="https://..." /></div>' +
      '<div class="field"><label>Deskripsi Modul</label><textarea class="textarea" name="deskripsi">' + esc(m.deskripsi) + '</textarea></div>' +
      '<label class="switch" style="margin-bottom:16px;"><input type="checkbox" name="status_aktif"' + (m.status_aktif !== false ? ' checked' : '') + ' /><span class="switch-track"></span> Modul Aktif (Tampil di Katalog)</label>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;"><button type="button" class="btn btn-outline" onclick="document.getElementById(\'modal-close-btn\').click()">Batal</button>' +
      '<button type="submit" class="btn btn-primary">Simpan Modul</button></div></form>', true);

    document.getElementById('m-mod-form').onsubmit = async function (e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        id_modul: m.id_modul || '',
        judul_modul: fd.get('judul_modul'),
        kategori: fd.get('kategori'),
        harga: Number(fd.get('harga')),
        estimasi_durasi: fd.get('estimasi_durasi'),
        urutan: Number(fd.get('urutan')),
        thumbnail_url: fd.get('thumbnail_url'),
        deskripsi: fd.get('deskripsi'),
        status_aktif: !!fd.get('status_aktif')
      };
      const res = await EduAPI.call('admin.moduleSave', payload);
      toast(res.message || 'Tersimpan!', res.success ? 'success' : 'error');
      if (res.success) { closeModal(); await loadAdmin(true); }
    };
  }

  function showLessonsModal(mod) {
    const ls = mod.lessons || [];
    openModal('Kelola Materi — ' + mod.judul_modul,
      '<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px;">' +
      (ls.length ? ls.map(function (l, i) {
        return '<div class="rail-item" style="cursor:default;"><div><b>' + (i + 1) + '. ' + esc(l.judul_materi) + ' ' + (l.is_preview ? '<span class="badge badge-blue">Preview</span>' : '') + '</b><span>' + esc(l.url_video || 'Belum ada video') + '</span></div>' +
          '<button class="btn btn-outline-danger btn-sm" data-del-lesson="' + esc(l.id_materi) + '">' + icon('trash-2') + '</button></div>';
      }).join('') : '<p style="color:var(--text-muted);font-size:13px;">Belum ada materi. Tambahkan di form bawah.</p>') + '</div>' +
      '<hr style="border:none;border-top:1px solid var(--border);margin:14px 0;" />' +
      '<form id="m-lesson-form"><div class="form-grid-2"><div class="field"><label>Judul Materi</label><input class="input" name="judul_materi" required /></div>' +
      '<div class="field"><label>Urutan</label><input class="input" type="number" name="urutan" value="' + (ls.length + 1) + '" /></div></div>' +
      '<div class="field"><label>URL Video (YouTube / Vimeo / Drive)</label><input class="input" name="url_video" placeholder="https://www.youtube.com/watch?v=..." /></div>' +
      '<div class="form-grid-2"><div class="field"><label>URL File Pendukung (Drive)</label><input class="input" name="url_file_pendukung" /></div>' +
      '<div class="field"><label>Nama File Pendukung</label><input class="input" name="nama_file_pendukung" placeholder="Template.pdf" /></div></div>' +
      '<div class="field"><label>Catatan Resmi Materi</label><textarea class="textarea" name="catatan_materi"></textarea></div>' +
      '<label class="switch" style="margin-bottom:14px;"><input type="checkbox" name="is_preview" /><span class="switch-track"></span> Izinkan sebagai Preview Gratis</label>' +
      '<div style="display:flex;justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Tambah Materi</button></div></form>', true);

    document.querySelectorAll('[data-del-lesson]').forEach(function (btn) {
      btn.onclick = async function () {
        const res = await EduAPI.call('admin.lessonDelete', { id_materi: btn.dataset.delLesson });
        toast(res.message || 'Materi dinonaktifkan.', res.success ? 'success' : 'error');
        if (res.success) { await loadAdmin(true); closeModal(); }
      };
    });
    document.getElementById('m-lesson-form').onsubmit = async function (e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await EduAPI.call('admin.lessonSave', {
        id_modul: mod.id_modul,
        judul_materi: fd.get('judul_materi'),
        urutan: Number(fd.get('urutan')),
        url_video: fd.get('url_video'),
        url_file_pendukung: fd.get('url_file_pendukung'),
        nama_file_pendukung: fd.get('nama_file_pendukung'),
        catatan_materi: fd.get('catatan_materi'),
        is_preview: !!fd.get('is_preview')
      });
      toast(res.message || 'Materi ditambahkan!', res.success ? 'success' : 'error');
      if (res.success) { closeModal(); await loadAdmin(true); }
    };
  }

  function showRejectModal(idTrx) {
    openModal('Tolak Pembayaran',
      '<form id="m-reject-form"><div class="field"><label>Alasan Penolakan (Wajib — dikirim ke email peserta)</label>' +
      '<textarea class="textarea" id="rej-reason" required placeholder="Contoh: Nominal transfer tidak sesuai atau bukti kurang jelas..."></textarea></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;"><button type="button" class="btn btn-outline" onclick="document.getElementById(\'modal-close-btn\').click()">Batal</button>' +
      '<button type="submit" class="btn btn-danger">Kirim Penolakan</button></div></form>');
    document.getElementById('m-reject-form').onsubmit = async function (e) {
      e.preventDefault();
      const res = await EduAPI.call('admin.verifyPayment', { id_transaksi: idTrx, decision: 'reject', catatan_admin: document.getElementById('rej-reason').value });
      toast(res.message || 'Pembayaran ditolak.', res.success ? 'warning' : 'error');
      if (res.success) { closeModal(); await loadAdmin(true); }
    };
  }

  function showAnnModal() {
    openModal('Tambah Pengumuman Baru',
      '<form id="m-ann-form"><div class="field"><label>Judul</label><input class="input" id="ann-t" required /></div>' +
      '<div class="field"><label>Isi Pengumuman</label><textarea class="textarea" id="ann-b" required></textarea></div>' +
      '<div style="display:flex;justify-content:flex-end;"><button type="submit" class="btn btn-primary">Terbitkan Pengumuman</button></div></form>');
    document.getElementById('m-ann-form').onsubmit = async function (e) {
      e.preventDefault();
      const res = await EduAPI.call('admin.announcementSave', { judul: document.getElementById('ann-t').value, isi: document.getElementById('ann-b').value, target_role: 'all' });
      toast(res.message || 'Pengumuman disimpan!', res.success ? 'success' : 'error');
      if (res.success) { closeModal(); await loadPublic(true); }
    };
  }

  // ==========================================================================
  // DATA LOADERS (SWR 0ms Render + Silent Background Sync)
  // ==========================================================================
  async function loadPublic(force) {
    await EduAPI.swr('public.boot', {}, function (d) {
      S.publicData = d;
      if (S.route === 'katalog' || S.route === 'verifikasi') render(true);
    }, { noCache: !!force });
  }

  async function loadLearner(force) {
    if (!EduAPI.getToken()) return;
    const res = await EduAPI.swr('learner.boot', {}, function (d) {
      S.learnerData = d;
      S.user = d.user;
      if (['dashboard', 'modul-saya', 'sertifikat', 'transaksi', 'checkout'].indexOf(S.route) > -1) render(true);
    }, { noCache: !!force });
    if (res && res.code === 'UNAUTHORIZED') {
      EduAPI.setToken(''); S.user = null; go('#/masuk');
    }
  }

  async function loadAdmin(force) {
    if (!S.user || S.user.role !== 'admin') return;
    await EduAPI.swr('admin.boot', {}, function (d) {
      S.adminData = d;
      if (S.route.indexOf('admin') === 0) render(true);
    }, { noCache: !!force });
  }

  async function loadRouteData() {
    if (S.route === 'katalog' && !S.publicData) loadPublic();
    if (S.route === 'modul-detail') {
      S.moduleDetail = null;
      const res = await EduAPI.call('module.detail', { id_modul: S.params.id });
      if (res.success) { S.moduleDetail = res.data; render(true); }
      else toast(res.message || 'Modul tidak ditemukan.', 'error');
    }
    if (S.route === 'verifikasi' && S.query.code) {
      const res = await EduAPI.call('cert.verify', { code: S.query.code });
      if (res.success) { S.verifyResult = res.data; render(true); }
    }
    if (['dashboard', 'modul-saya', 'sertifikat', 'transaksi', 'profil'].indexOf(S.route) > -1) {
      if (!EduAPI.getToken()) return go('#/masuk');
      loadLearner();
    }
    if (S.route === 'checkout') {
      if (!EduAPI.getToken()) return go('#/masuk');
      await loadLearner();
      S.checkout.pendingFile = null;
      const res = await EduAPI.call('checkout.create', { id_modul: S.params.id });
      if (res.success) { S.checkout.trx = res.data.transaction; render(true); }
      else toast(res.message || 'Gagal menyiapkan checkout.', 'error');
    }
    if (S.route === 'belajar') {
      if (!EduAPI.getToken()) return go('#/masuk');
      S.learning = null;
      const res = await EduAPI.call('learning.getModule', { id_modul: S.params.id });
      if (res.success) { S.learning = res.data; S.activeLessonId = res.data.lessons[0] ? res.data.lessons[0].id_materi : null; render(true); }
      else { toast(res.message || 'Akses terkunci.', 'warning'); go('#/checkout/' + S.params.id); }
    }
    if (S.route.indexOf('admin') === 0) {
      if (!EduAPI.getToken()) return go('#/masuk');
      if (S.user && S.user.role !== 'admin') { toast('Khusus Admin.', 'error'); return go('#/dashboard'); }
      loadAdmin();
      if (S.route === 'admin-pengaturan') {
        const res = await EduAPI.call('admin.settingsGet', {});
        if (res.success) { S.settingsData = res.data; render(true); }
      }
    }
  }

  // ==========================================================================
  // RENDER + EVENT BINDING
  // ==========================================================================
  function renderCharts() {
    if (S.route === 'dashboard' && S.learnerData) {
      const mods = S.learnerData.ownedModules || [];
      EduCharts.renderLine('chart-learner-trend', ['Mgg 1', 'Mgg 2', 'Mgg 3', 'Mgg 4', 'Sekarang'], [{
        label: 'Progres Rata-rata (%)',
        data: [15, 32, 48, Math.max(50, S.learnerData.summary.progres_rata_rata - 12), S.learnerData.summary.progres_rata_rata]
      }]);
      EduCharts.renderDonut('chart-learner-donut',
        mods.map(function (m) { return m.judul_modul.slice(0, 18); }),
        mods.map(function (m) { return Math.max(5, m.progres_pct); })
      );
    }
    if (S.route === 'admin' && S.adminData) {
      const sbm = S.adminData.salesByModule || {};
      const rev = S.adminData.kpi.total_pendapatan || 0;
      EduCharts.renderLine('chart-admin-trend', ['Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], [
        { label: 'Pendapatan (ribu Rp)', data: [120, 180, 220, 310, Math.round(rev / 1500), Math.round(rev / 1000)], borderColor: '#155EEF' },
        { label: 'Peserta Baru', data: [8, 12, 18, 22, 29, Math.max(32, S.adminData.kpi.total_peserta * 10)], borderColor: '#16A34A' }
      ]);
      EduCharts.renderDonut('chart-admin-donut', Object.keys(sbm).map(function (k) { return k.slice(0, 18); }), Object.values(sbm));
    }
  }

  function render(skipScroll) {
    EduCharts.cleanup();
    const app = document.getElementById('app');
    let html = '';
    switch (S.route) {
      case 'katalog': html = viewKatalog(); break;
      case 'modul-detail': html = viewModuleDetail(); break;
      case 'verifikasi': html = viewVerifikasi(); break;
      case 'masuk': html = viewLogin(); break;
      case 'daftar': html = viewRegister(); break;
      case 'dashboard': html = viewDashboard(); break;
      case 'modul-saya': html = viewModulSaya(); break;
      case 'checkout': html = viewCheckout(); break;
      case 'belajar': html = viewLearning(); break;
      case 'sertifikat': html = viewSertifikat(); break;
      case 'transaksi': html = viewTransaksi(); break;
      case 'profil': html = viewProfil(); break;
      case 'admin': html = viewAdminDash(); break;
      case 'admin-modul': html = viewAdminModul(); break;
      case 'admin-verifikasi': html = viewAdminVerifikasi(); break;
      case 'admin-laporan': html = viewAdminLaporan(); break;
      case 'admin-pengaturan': html = viewAdminPengaturan(); break;
      default: html = viewKatalog();
    }
    app.innerHTML = html;
    refreshIcons();
    bindEvents();
    setTimeout(renderCharts, 30);
    if (!skipScroll) window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function bindEvents() {
    // Navigation links
    document.querySelectorAll('[data-go]').forEach(function (el) {
      el.onclick = function (e) { e.preventDefault(); go(el.dataset.go); };
    });
    // Reset demo button
    const rst = document.getElementById('btn-reset-demo');
    if (rst) rst.onclick = function () { EduAPI.resetDemoDB(); EduAPI.setToken(''); S.user = null; toast('Data demo direset!', 'info'); go('#/katalog'); location.reload(); };

    // Copy buttons
    document.querySelectorAll('[data-copy]').forEach(function (el) {
      el.onclick = function () { copyText(el.dataset.copy, el.dataset.label); };
    });
    // Buy buttons
    document.querySelectorAll('[data-buy]').forEach(function (el) {
      el.onclick = function () {
        if (!S.user) { toast('Silakan masuk atau daftar akun untuk membeli modul.', 'info'); return go('#/masuk'); }
        go('#/checkout/' + el.dataset.buy);
      };
    });
    // Mobile drawer
    const btnMenu = document.getElementById('btn-menu');
    const drawerBg = document.getElementById('drawer-bg');
    if (btnMenu) btnMenu.onclick = function () { S.sidebarOpen = !S.sidebarOpen; document.getElementById('app-sidebar').classList.toggle('open'); drawerBg.classList.toggle('open'); };
    if (drawerBg) drawerBg.onclick = function () { S.sidebarOpen = false; document.getElementById('app-sidebar').classList.remove('open'); drawerBg.classList.remove('open'); };

    // Logout
    const lo = document.getElementById('btn-logout');
    if (lo) lo.onclick = function () { EduAPI.setToken(''); EduAPI.clearCache('learner.boot'); EduAPI.clearCache('admin.boot'); S.user = null; S.learnerData = null; S.adminData = null; toast('Anda telah keluar.', 'info'); go('#/katalog'); };

    // Global search in topbar
    const gs = document.getElementById('global-search');
    if (gs) gs.onkeydown = function (e) { if (e.key === 'Enter') { S.catalogFilter.q = gs.value; go('#/katalog'); } };

    // Catalog filters
    const scrollCat = document.getElementById('btn-scroll-catalog');
    if (scrollCat) scrollCat.onclick = function () { document.getElementById('catalog-section').scrollIntoView({ behavior: 'smooth' }); };
    const catSearch = document.getElementById('cat-search');
    if (catSearch) catSearch.oninput = function () { S.catalogFilter.q = catSearch.value; render(true); const el = document.getElementById('cat-search'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } };
    document.querySelectorAll('[data-cat]').forEach(function (el) { el.onclick = function () { S.catalogFilter.kategori = el.dataset.cat; render(true); }; });
    const rf = document.getElementById('btn-reset-filter');
    if (rf) rf.onclick = function () { S.catalogFilter = { q: '', kategori: 'Semua' }; render(true); };

    // Detail tabs
    document.querySelectorAll('[data-dtab]').forEach(function (el) { el.onclick = function () { S.detailTab = el.dataset.dtab; render(true); }; });

    // Announcements dots
    document.querySelectorAll('[data-ann]').forEach(function (el) { el.onclick = function () { S.annIdx = Number(el.dataset.ann); render(true); }; });

    // Certificate Verification
    const fVer = document.getElementById('form-verify');
    if (fVer) fVer.onsubmit = async function (e) {
      e.preventDefault();
      const code = document.getElementById('verify-input').value.trim();
      const res = await EduAPI.call('cert.verify', { code: code });
      if (res.success) { S.verifyResult = res.data; render(true); }
      else toast(res.message || 'Gagal memeriksa sertifikat.', 'error');
    };
    const dfc = document.getElementById('demo-fill-cert');
    if (dfc) dfc.onclick = function () { document.getElementById('verify-input').value = 'CRT-2026-MODXLS-0001'; };

    // Login
    const fLogin = document.getElementById('form-login');
    if (fLogin) fLogin.onsubmit = async function (e) {
      e.preventDefault();
      const btn = document.getElementById('btn-login-submit');
      btn.disabled = true; btn.textContent = 'Memproses...';
      const res = await EduAPI.call('auth.login', { email: document.getElementById('login-email').value, password: document.getElementById('login-pass').value });
      btn.disabled = false; btn.textContent = 'Masuk';
      if (!res.success) return toast(res.message || 'Login gagal.', 'error');
      EduAPI.setToken(res.data.token);
      S.user = res.data.user;
      toast('Selamat datang, ' + S.user.nama + '!', 'success');
      go(S.user.role === 'admin' ? '#/admin' : '#/dashboard');
    };
    const du = document.getElementById('btn-demo-user');
    if (du) du.onclick = function () { document.getElementById('login-email').value = 'budi@demo.id'; document.getElementById('login-pass').value = 'demo12345'; };
    const da = document.getElementById('btn-demo-admin');
    if (da) da.onclick = function () { document.getElementById('login-email').value = 'admin@demo.id'; document.getElementById('login-pass').value = 'admin12345'; };
    const fgm = document.getElementById('btn-forgot-modal');
    if (fgm) fgm.onclick = showForgotModal;

    // Register
    const regPass = document.getElementById('reg-pass');
    if (regPass) regPass.oninput = function () {
      const v = regPass.value;
      const segs = document.querySelectorAll('#strength-bar .strength-seg');
      const score = (v.length >= 8 ? 1 : 0) + (/[A-Z0-9]/.test(v) ? 1 : 0) + (/[^A-Za-z0-9]/.test(v) || v.length >= 12 ? 1 : 0);
      const colors = ['#DC2626', '#EA580C', '#16A34A'];
      segs.forEach(function (s, i) { s.style.background = i < score ? colors[score - 1] : 'var(--border)'; });
    };
    const fReg = document.getElementById('form-register');
    if (fReg) fReg.onsubmit = async function (e) {
      e.preventDefault();
      if (document.getElementById('reg-pass').value !== document.getElementById('reg-pass2').value) return toast('Konfirmasi kata sandi tidak cocok.', 'error');
      const res = await EduAPI.call('auth.register', {
        nama: document.getElementById('reg-nama').value,
        email: document.getElementById('reg-email').value,
        no_wa: document.getElementById('reg-wa').value,
        password: document.getElementById('reg-pass').value
      });
      if (!res.success) return toast(res.message || 'Registrasi gagal.', 'error');
      EduAPI.setToken(res.data.token); S.user = res.data.user;
      toast('Akun berhasil dibuat! Selamat belajar.', 'success');
      go('#/dashboard');
    };

    // Checkout Upload Proof
    const dz = document.getElementById('proof-dropzone');
    const fi = document.getElementById('proof-file-input');
    if (dz && fi) {
      dz.onclick = function () { fi.click(); };
      dz.ondragover = function (e) { e.preventDefault(); dz.classList.add('drag'); };
      dz.ondragleave = function () { dz.classList.remove('drag'); };
      dz.ondrop = function (e) { e.preventDefault(); dz.classList.remove('drag'); handleProofFile(e.dataTransfer.files[0]); };
      fi.onchange = function () { handleProofFile(fi.files[0]); };
    }
    const rmProof = document.getElementById('btn-remove-proof');
    if (rmProof) rmProof.onclick = function () { S.checkout.pendingFile = null; render(true); };
    const fProof = document.getElementById('form-upload-proof');
    if (fProof) fProof.onsubmit = async function (e) {
      e.preventDefault();
      const pf = S.checkout.pendingFile;
      if (!pf || !S.checkout.trx) return;
      const btn = document.getElementById('btn-send-proof');
      btn.disabled = true; btn.textContent = 'Mengunggah...';
      const res = await EduAPI.call('checkout.uploadProof', {
        id_transaksi: S.checkout.trx.id_transaksi,
        fileBase64: pf.base64, mimeType: pf.mimeType, fileName: pf.fileName,
        previewDataUrl: EduAPI.isDemoMode() ? pf.dataUrl : undefined,
        metode_bayar: document.getElementById('pay-method').value
      });
      btn.disabled = false;
      toast(res.message || 'Selesai.', res.success ? 'success' : 'error');
      if (res.success) {
        S.checkout.trx.url_bukti_bayar = res.data.url_bukti_bayar;
        S.checkout.trx.status_bayar = 'Menunggu';
        S.checkout.pendingFile = null;
        loadLearner(true);
        render(true);
      }
    };

    // Learning Workspace
    document.querySelectorAll('[data-lesson]').forEach(function (el) { el.onclick = function () { S.activeLessonId = el.dataset.lesson; render(true); }; });
    document.querySelectorAll('[data-ltab]').forEach(function (el) { el.onclick = function () { S.learnTab = el.dataset.ltab; render(true); }; });
    const tgl = document.getElementById('btn-toggle-complete');
    if (tgl) tgl.onclick = async function () {
      const cur = S.learning.lessons.find(function (l) { return l.id_materi === S.activeLessonId; });
      if (!cur) return;
      const next = !cur.status_selesai;
      // Optimistic UI update (0ms!)
      cur.status_selesai = next;
      S.learning.done_count = S.learning.lessons.filter(function (l) { return l.status_selesai; }).length;
      S.learning.progres_pct = Math.round((S.learning.done_count / S.learning.lessons.length) * 100);
      render(true);
      toast(next ? 'Materi ditandai selesai!' : 'Tanda selesai dibatalkan.', next ? 'success' : 'info');
      await EduAPI.call('learning.toggleComplete', { id_modul: S.learning.module.id_modul, id_materi: cur.id_materi, status_selesai: next });
      loadLearner(true);
    };
    const prevBtn = document.getElementById('btn-prev-lesson');
    const nextBtn = document.getElementById('btn-next-lesson');
    if (prevBtn) prevBtn.onclick = function () { const i = S.learning.lessons.findIndex(function (l) { return l.id_materi === S.activeLessonId; }); if (i > 0) { S.activeLessonId = S.learning.lessons[i - 1].id_materi; render(true); } };
    if (nextBtn) nextBtn.onclick = function () { const i = S.learning.lessons.findIndex(function (l) { return l.id_materi === S.activeLessonId; }); if (i < S.learning.lessons.length - 1) { S.activeLessonId = S.learning.lessons[i + 1].id_materi; render(true); } };
    const sn = document.getElementById('btn-save-note');
    if (sn) sn.onclick = async function () {
      const cur = S.learning.lessons.find(function (l) { return l.id_materi === S.activeLessonId; });
      cur.catatan_pribadi = document.getElementById('personal-note').value;
      const res = await EduAPI.call('learning.saveNote', { id_modul: S.learning.module.id_modul, id_materi: cur.id_materi, catatan_pribadi: cur.catatan_pribadi });
      toast(res.success ? 'Catatan pribadi tersimpan!' : res.message, res.success ? 'success' : 'error');
    };
    const cc = document.getElementById('btn-claim-cert');
    if (cc) cc.onclick = async function () {
      if (S.learning.certificate) return go('#/sertifikat');
      cc.disabled = true; cc.textContent = 'Menerbitkan...';
      const res = await EduAPI.call('cert.issue', { id_modul: S.learning.module.id_modul });
      if (res.success) { S.learning.certificate = res.data.certificate; toast('Selamat! Sertifikat kelulusan resmi telah terbit!', 'success'); await loadLearner(true); go('#/sertifikat'); }
      else { cc.disabled = false; toast(res.message || 'Gagal menerbitkan sertifikat.', 'error'); }
    };

    // Download Certificate PDF
    document.querySelectorAll('[data-dl-cert]').forEach(function (btn) {
      btn.onclick = async function () {
        const list = ((S.learnerData && S.learnerData.certificates) || []).concat((S.adminData && S.adminData.certificates) || []);
        const cert = list.find(function (c) { return c.id_sertifikat === btn.dataset.dlCert; });
        if (!cert) return;
        if (cert.url_pdf_sertifikat && safeUrl(cert.url_pdf_sertifikat)) {
          window.open(cert.url_pdf_sertifikat, '_blank', 'noopener');
        } else {
          try { await EduExport.downloadCertificatePdf(cert, settings()); toast('Sertifikat PDF berhasil diunduh!', 'success'); }
          catch (err) { toast(err.message, 'error'); }
        }
      };
    });

    // Profile forms
    const fp = document.getElementById('form-profile');
    if (fp) fp.onsubmit = async function (e) {
      e.preventDefault();
      const res = await EduAPI.call('profile.update', { nama: document.getElementById('prof-nama').value, no_wa: document.getElementById('prof-wa').value });
      if (res.success) { S.user.nama = res.data.user.nama; S.user.no_wa = res.data.user.no_wa; toast('Profil diperbarui!', 'success'); loadLearner(true); render(true); }
      else toast(res.message, 'error');
    };
    const fcp = document.getElementById('form-chpass');
    if (fcp) fcp.onsubmit = async function (e) {
      e.preventDefault();
      const res = await EduAPI.call('profile.changePassword', { oldPassword: document.getElementById('cp-old').value, newPassword: document.getElementById('cp-new').value });
      toast(res.message || 'Selesai.', res.success ? 'success' : 'error');
    };

    // Admin Module CRUD
    const addMod = document.getElementById('btn-add-module');
    if (addMod) addMod.onclick = function () { showModuleModal(null); };
    document.querySelectorAll('[data-edit-mod]').forEach(function (btn) {
      btn.onclick = function () { const m = S.adminData.modules.find(function (x) { return x.id_modul === btn.dataset.editMod; }); showModuleModal(m); };
    });
    document.querySelectorAll('[data-manage-lessons]').forEach(function (btn) {
      btn.onclick = function () { const m = S.adminData.modules.find(function (x) { return x.id_modul === btn.dataset.manageLessons; }); showLessonsModal(m); };
    });

    // Admin Payment Verification Split-Screen
    document.querySelectorAll('[data-vq]').forEach(function (el) { el.onclick = function () { S.verifyQueueIdx = Number(el.dataset.vq); S.proofZoom = 1; render(true); }; });
    const zi = document.getElementById('btn-zoom-in');
    const zo = document.getElementById('btn-zoom-out');
    if (zi) zi.onclick = function () { S.proofZoom = Math.min(2.2, S.proofZoom + 0.25); render(true); };
    if (zo) zo.onclick = function () { S.proofZoom = Math.max(0.75, S.proofZoom - 0.25); render(true); };
    document.querySelectorAll('[data-approve-trx]').forEach(function (btn) {
      btn.onclick = async function () {
        btn.disabled = true;
        const res = await EduAPI.call('admin.verifyPayment', { id_transaksi: btn.dataset.approveTrx, decision: 'approve' });
        toast(res.message || 'Disetujui!', res.success ? 'success' : 'error');
        if (res.success) await loadAdmin(true);
      };
    });
    document.querySelectorAll('[data-reject-trx]').forEach(function (btn) { btn.onclick = function () { showRejectModal(btn.dataset.rejectTrx); }; });

    // Admin Reports & Export
    document.querySelectorAll('[data-rtab]').forEach(function (el) { el.onclick = function () { S.reportTab = el.dataset.rtab; render(true); }; });
    const rq = document.getElementById('rep-q');
    if (rq) rq.oninput = function () { S.reportFilter.q = rq.value; render(true); const x = document.getElementById('rep-q'); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } };
    const rm = document.getElementById('rep-mod');
    if (rm) rm.onchange = function () { S.reportFilter.modul = rm.value; render(true); };
    const rs = document.getElementById('rep-st');
    if (rs) rs.onchange = function () { S.reportFilter.status = rs.value; render(true); };
    const rr = document.getElementById('btn-rep-reset');
    if (rr) rr.onclick = function () { S.reportFilter = { q: '', modul: '', status: '', from: '', to: '', page: 1 }; render(true); };
    document.querySelectorAll('[data-toggle-user]').forEach(function (btn) {
      btn.onclick = async function () {
        const res = await EduAPI.call('admin.userToggleStatus', { id_user: btn.dataset.toggleUser, status_akun: btn.dataset.next });
        toast(res.message, res.success ? 'success' : 'error');
        if (res.success) loadAdmin(true);
      };
    });
    const exXls = document.getElementById('btn-export-excel');
    if (exXls) exXls.onclick = function () {
      try {
        EduExport.toExcel('EduPortal-' + S.reportTab + '.xlsx', S.reportTab, getFilteredReportRows());
        toast('Laporan Excel berhasil diunduh!', 'success');
      } catch (err) { toast(err.message, 'error'); }
    };
    const exPdf = document.getElementById('btn-export-pdf');
    if (exPdf) exPdf.onclick = function () {
      try {
        const rows = getFilteredReportRows();
        if (!rows.length) return toast('Tidak ada data untuk diekspor.', 'warning');
        const cols = Object.keys(rows[0]).filter(function (k) { return k !== 'url_bukti_bayar' && k !== 'url_pdf_sertifikat'; }).slice(0, 7);
        EduExport.toPdfTable('EduPortal-' + S.reportTab + '.pdf', 'Laporan ' + S.reportTab.toUpperCase() + ' — EduPortal', 'Total ' + rows.length + ' baris terfilter', cols, rows.map(function (r) { return cols.map(function (c) { return String(r[c] === undefined ? '' : r[c]); }); }));
        toast('Laporan PDF berhasil diunduh!', 'success');
      } catch (err) { toast(err.message, 'error'); }
    };

    // Admin Settings, Secrets & Migrasi
    const fSet = document.getElementById('form-settings');
    if (fSet) fSet.onsubmit = async function (e) {
      e.preventDefault();
      const obj = {};
      new FormData(fSet).forEach(function (v, k) { obj[k] = v; });
      const res = await EduAPI.call('admin.settingsSave', { settings: obj });
      toast(res.message || 'Disimpan!', res.success ? 'success' : 'error');
      if (res.success) loadPublic(true);
    };
    const fSec = document.getElementById('form-secrets');
    if (fSec) fSec.onsubmit = async function (e) {
      e.preventDefault();
      const obj = {};
      new FormData(fSec).forEach(function (v, k) { if (String(v).trim()) obj[k] = String(v).trim(); });
      const res = await EduAPI.call('admin.saveSecrets', { secrets: obj });
      toast(res.message || 'Tersimpan!', res.success ? 'success' : 'error');
      if (res.success) { const g = await EduAPI.call('admin.settingsGet', {}); if (g.success) { S.settingsData = g.data; render(true); } }
    };
    const ccBtn = document.getElementById('btn-clear-cache');
    if (ccBtn) ccBtn.onclick = async function () {
      const res = await EduAPI.call('admin.clearCache', {});
      EduAPI.clearCache('');
      toast(res.message || 'Cache dibersihkan!', 'success');
    };
    const annBtn = document.getElementById('btn-manage-ann');
    if (annBtn) annBtn.onclick = showAnnModal;
    const migDry = document.getElementById('btn-mig-dry');
    const migRun = document.getElementById('btn-mig-run');
    if (migDry) migDry.onclick = async function () {
      const src = document.getElementById('mig-source').value.trim();
      if (!src) return toast('Masukkan ID atau URL Spreadsheet lama.', 'warning');
      const res = await EduAPI.call('admin.migrasiPreview', { sourceIdOrUrl: src });
      if (res.success) { S.migrasiResult = res.data; toast('Dry-Run selesai!', 'info'); render(true); }
      else toast(res.message, 'error');
    };
    if (migRun) migRun.onclick = async function () {
      const src = document.getElementById('mig-source').value.trim();
      if (!src) return toast('Masukkan ID atau URL Spreadsheet lama.', 'warning');
      const res = await EduAPI.call('admin.migrasiRun', { sourceIdOrUrl: src });
      if (res.success) { S.migrasiResult = res.data; toast('Sinkronisasi selesai!', 'success'); loadAdmin(true); render(true); }
      else toast(res.message, 'error');
    };
  }

  async function handleProofFile(file) {
    if (!file) return;
    try {
      const compressed = await EduAPI.compressImage(file, 1280, 0.78);
      S.checkout.pendingFile = compressed;
      render(true);
      toast('Berkas siap dikirim!', 'success');
    } catch (err) {
      toast(err.message || 'Gagal membaca berkas.', 'error');
    }
  }

  // ==========================================================================
  // BOOTSTRAP AWAL
  // ==========================================================================
  async function init() {
    parseHash();
    // Jika ada token tersimpan, pulihkan sesi instan
    if (EduAPI.getToken()) {
      const me = await EduAPI.call('auth.me', {});
      if (me && me.success) S.user = me.data;
      else EduAPI.setToken('');
    }
    render();
    loadPublic();
    loadRouteData();

    window.addEventListener('hashchange', function () {
      parseHash();
      render();
      loadRouteData();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
