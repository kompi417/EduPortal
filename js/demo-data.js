/**
 * Data Demo Lokal EduPortal — HANYA aktif saat GAS_URL masih placeholder.
 * Tidak mengandung kredensial asli. Begitu GAS_URL live diisi di js/config.js,
 * seluruh aplikasi langsung terhubung ke backend Google Apps Script REST API.
 */
(function () {
  const SAMPLE_PROOF_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="520" height="620" viewBox="0 0 520 620">' +
    '<rect width="520" height="620" fill="#F8FAFC"/>' +
    '<rect x="36" y="32" width="448" height="556" rx="20" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>' +
    '<rect x="36" y="32" width="448" height="96" rx="20" fill="#0A46C2"/>' +
    '<text x="260" y="76" text-anchor="middle" fill="#FFFFFF" font-family="Arial" font-size="22" font-weight="bold">BUKTI TRANSFER BERHASIL</text>' +
    '<text x="260" y="106" text-anchor="middle" fill="#DBEAFE" font-family="Arial" font-size="13">Bank BCA • m-Banking (Simulasi Demo)</text>' +
    '<circle cx="260" cy="182" r="28" fill="#DCFCE7"/>' +
    '<path d="M248 182 l8 8 l16 -16" fill="none" stroke="#16A34A" stroke-width="5" stroke-linecap="round"/>' +
    '<text x="260" y="242" text-anchor="middle" fill="#0F172A" font-family="Arial" font-size="34" font-weight="bold">Rp 149.000,00</text>' +
    '<text x="260" y="268" text-anchor="middle" fill="#64748B" font-family="Arial" font-size="13">22 Desember 2026 • 14:32 WIB</text>' +
    '<line x1="76" y1="300" x2="444" y2="300" stroke="#E2E8F0"/>' +
    '<text x="76" y="338" fill="#64748B" font-family="Arial" font-size="13">Penerima</text><text x="444" y="338" text-anchor="end" fill="#0F172A" font-family="Arial" font-size="14" font-weight="bold">PT EduPortal Indonesia</text>' +
    '<text x="76" y="378" fill="#64748B" font-family="Arial" font-size="13">No. Rekening</text><text x="444" y="378" text-anchor="end" fill="#0F172A" font-family="Arial" font-size="14" font-weight="bold">8840 1928 3746</text>' +
    '<text x="76" y="418" fill="#64748B" font-family="Arial" font-size="13">Pengirim</text><text x="444" y="418" text-anchor="end" fill="#0F172A" font-family="Arial" font-size="14" font-weight="bold">Budi Santoso</text>' +
    '<text x="76" y="458" fill="#64748B" font-family="Arial" font-size="13">No. Referensi</text><text x="444" y="458" text-anchor="end" fill="#155EEF" font-family="Arial" font-size="13" font-weight="bold">REF-DEMO-20261222</text>' +
    '<rect x="76" y="498" width="368" height="54" rx="10" fill="#EEF4FF"/>' +
    '<text x="260" y="530" text-anchor="middle" fill="#1D4ED8" font-family="Arial" font-size="12" font-weight="bold">Catatan: Pembayaran Modul EduPortal (Demo)</text>' +
    '</svg>'
  );

  window.EDUPORTAL_DEMO_SEED = function () {
    return {
      settings: {
        APP_NAME: 'EduPortal',
        APP_TAGLINE: 'Smart Learning, Lifetime Access',
        WEBSITE_URL: 'www.eduportal.id',
        KONTAK_WA: '+62 812 5550 1234',
        EMAIL_SUPPORT: 'halo@eduportal.id',
        ALAMAT_FOOTER: 'Jakarta, Indonesia',
        REKENING_LIST: JSON.stringify([
          { bank: 'Bank BCA', norek: '884019283746', atas_nama: 'PT EduPortal Indonesia' },
          { bank: 'Bank Mandiri', norek: '1370009822145', atas_nama: 'PT EduPortal Indonesia' }
        ]),
        QRIS_NMID: 'ID1020394857123',
        CERT_PREFIX: 'CRT-2026',
        NAMA_PENANDATANGAN: 'Rizky Pratama',
        JABATAN_PENANDATANGAN: 'Direktur Akademik EduPortal'
      },
      users: [
        { id_user: 'USR-DEMO01', nama: 'Budi Santoso', email: 'budi@demo.id', no_wa: '081234567890', role: 'peserta', demo_pass: 'demo12345', tanggal_daftar: '2026-10-12T08:00:00Z', status_akun: 'Aktif' },
        { id_user: 'USR-DEMO02', nama: 'Siti Rahmawati', email: 'siti@demo.id', no_wa: '081298765432', role: 'peserta', demo_pass: 'demo12345', tanggal_daftar: '2026-11-04T09:15:00Z', status_akun: 'Aktif' },
        { id_user: 'USR-DEMO03', nama: 'Dimas Pratama', email: 'dimas@demo.id', no_wa: '081355667788', role: 'peserta', demo_pass: 'demo12345', tanggal_daftar: '2026-11-28T13:20:00Z', status_akun: 'Aktif' },
        { id_user: 'USR-ADMIN', nama: 'Rizky Pratama', email: 'admin@demo.id', no_wa: '081200001111', role: 'admin', demo_pass: 'admin12345', tanggal_daftar: '2026-09-01T07:00:00Z', status_akun: 'Aktif' }
      ],
      modules: [
        {
          id_modul: 'MOD-GAS01',
          judul_modul: 'Mastering Google Apps Script & Sheets',
          kategori: 'Web Development',
          deskripsi: 'Bangun aplikasi web full-stack, REST API JSON, dan otomatisasi email laporan langsung di Google Workspace tanpa biaya server.',
          thumbnail_url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&q=80',
          harga: 149000,
          estimasi_durasi: '6 Jam',
          urutan: 1,
          status_aktif: true
        },
        {
          id_modul: 'MOD-XLS02',
          judul_modul: 'Master Excel & Data Analytics Bisnis',
          kategori: 'Data & Excel',
          deskripsi: 'Kuasai Pivot Table, Power Query, dashboard KPI interaktif, dan formula dinamis untuk pengambilan keputusan bisnis.',
          thumbnail_url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&q=80',
          harga: 129000,
          estimasi_durasi: '5 Jam',
          urutan: 2,
          status_aktif: true
        },
        {
          id_modul: 'MOD-UIX03',
          judul_modul: 'Desain UI/UX & Design System dengan Figma',
          kategori: 'Desain UI/UX',
          deskripsi: 'Pelajari alur lengkap dari PRD ke wireframe, design tokens, komponen auto-layout, hingga prototype siap presentasi.',
          thumbnail_url: 'https://images.unsplash.com/photo-1561070791-2526d30994b5?w=800&q=80',
          harga: 179000,
          estimasi_durasi: '8 Jam',
          urutan: 3,
          status_aktif: true
        },
        {
          id_modul: 'MOD-MKT04',
          judul_modul: 'Strategi Digital Marketing & Meta Ads',
          kategori: 'Bisnis Digital',
          deskripsi: 'Rancang funnel penjualan modern, optimasi biaya iklan, copywriting konversi tinggi, dan pembacaan metrik ROAS.',
          thumbnail_url: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&q=80',
          harga: 149000,
          estimasi_durasi: '4 Jam',
          urutan: 4,
          status_aktif: true
        },
        {
          id_modul: 'MOD-SQL05',
          judul_modul: 'SQL & Visualisasi Data Looker Studio',
          kategori: 'Data & Excel',
          deskripsi: 'Tulis query analitik cepat dan ubah data mentah menjadi laporan eksekutif real-time yang mudah dipahami.',
          thumbnail_url: 'https://images.unsplash.com/photo-1504868584819-f8e8b4b6d7e3?w=800&q=80',
          harga: 159000,
          estimasi_durasi: '6 Jam',
          urutan: 5,
          status_aktif: true
        },
        {
          id_modul: 'MOD-API06',
          judul_modul: 'Keamanan REST API & Deploy GitHub Pages',
          kategori: 'Web Development',
          deskripsi: 'Amankan rahasia aplikasi dengan Script Properties, token HMAC stateless, dan publikasikan frontend modern secara gratis.',
          thumbnail_url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&q=80',
          harga: 199000,
          estimasi_durasi: '7 Jam',
          urutan: 6,
          status_aktif: true
        }
      ],
      lessons: [
        { id_materi: 'MAT-101', id_modul: 'MOD-GAS01', judul_materi: 'Pengenalan Google Apps Script IDE', urutan: 1, deskripsi: 'Mengenal editor V8 runtime, izin akses, dan eksekusi script.', url_video: 'https://www.youtube.com/embed/M7lc1UVf-VE', url_file_pendukung: 'https://drive.google.com', nama_file_pendukung: 'Panduan_Awal_GAS_IDE.pdf', catatan_materi: 'Poin penting:\n• Apps Script berjalan di cloud Google tanpa instalasi lokal.\n• Gunakan Logger.log() dan Execution Log untuk debugging.\n• Selalu pisahkan data konfigurasi rahasia di Script Properties.', is_preview: true, status_aktif: true },
        { id_materi: 'MAT-102', id_modul: 'MOD-GAS01', judul_materi: 'Baca & Tulis Batch di Google Sheets', urutan: 2, deskripsi: 'Optimasi getValues() dan setValues() agar bebas lag.', url_video: 'https://www.youtube.com/embed/M7lc1UVf-VE', url_file_pendukung: 'https://drive.google.com', nama_file_pendukung: 'Template_Batch_Sheets.xlsx', catatan_materi: 'Hindari memanggil appendRow() atau getValue() di dalam loop. Baca sekali ke array memori, olah, lalu tulis rentang blok kontigu.', is_preview: false, status_aktif: true },
        { id_materi: 'MAT-103', id_modul: 'MOD-GAS01', judul_materi: 'Otomatisasi Email & Antrean Asinkron', urutan: 3, deskripsi: 'Mengirim notifikasi HTML profesional di luar LockService.', url_video: 'https://www.youtube.com/embed/M7lc1UVf-VE', url_file_pendukung: 'https://drive.google.com', nama_file_pendukung: 'Snippet_MailApp_Queue.pdf', catatan_materi: 'Simpan tugas kirim email ke cache queue lalu jalankan lewat drain endpoint atau trigger 1 menit agar klik user terasa instan.', is_preview: false, status_aktif: true },
        { id_materi: 'MAT-104', id_modul: 'MOD-GAS01', judul_materi: 'Deploy Web App REST API & Sertifikat PDF', urutan: 4, deskripsi: 'Menghasilkan output JSON murni dan PDF sertifikat otomatis.', url_video: 'https://www.youtube.com/embed/M7lc1UVf-VE', url_file_pendukung: 'https://drive.google.com', nama_file_pendukung: 'Checklist_Deploy_GAS.pdf', catatan_materi: 'Untuk fetch POST dari browser eksternal, wajib gunakan Content-Type: text/plain;charset=utf-8 agar tidak memicu preflight CORS.', is_preview: false, status_aktif: true },

        { id_materi: 'MAT-201', id_modul: 'MOD-XLS02', judul_materi: 'Merapikan Data Mentah dengan Power Query', urutan: 1, deskripsi: 'Ubah data berantakan jadi tabel rapi sekali klik.', url_video: 'https://www.youtube.com/embed/M7lc1UVf-VE', url_file_pendukung: 'https://drive.google.com', nama_file_pendukung: 'Dataset_Penjualan_Latihan.xlsx', catatan_materi: 'Gunakan Unpivot Columns dan Trim untuk membersihkan ekspor CSV sebelum dianalisis.', is_preview: true, status_aktif: true },
        { id_materi: 'MAT-202', id_modul: 'MOD-XLS02', judul_materi: 'Pivot Table & Dashboard KPI Dinamis', urutan: 2, deskripsi: 'Visualisasikan tren penjualan dan performa per produk.', url_video: 'https://www.youtube.com/embed/M7lc1UVf-VE', url_file_pendukung: 'https://drive.google.com', nama_file_pendukung: 'Workbook_Dashboard_KPI.xlsx', catatan_materi: 'Gabungkan Slicer dengan beberapa Pivot Chart untuk filter interaktif satu klik.', is_preview: false, status_aktif: true },

        { id_materi: 'MAT-301', id_modul: 'MOD-UIX03', judul_materi: 'Fondasi Design Token & Tipografi', urutan: 1, deskripsi: 'Menentukan skala warna, radius, dan hierarki font.', url_video: 'https://www.youtube.com/embed/M7lc1UVf-VE', url_file_pendukung: 'https://drive.google.com', nama_file_pendukung: 'Design_Token_Starter.pdf', catatan_materi: 'Gunakan base grid 8px dan maksimal 2 font family agar antarmuka terasa kohesif.', is_preview: true, status_aktif: true },
        { id_materi: 'MAT-302', id_modul: 'MOD-UIX03', judul_materi: 'Komponen Auto-Layout & Responsif', urutan: 2, deskripsi: 'Membangun kartu & tabel yang rapi di mobile hingga desktop.', url_video: 'https://www.youtube.com/embed/M7lc1UVf-VE', url_file_pendukung: '', nama_file_pendukung: '', catatan_materi: 'Terapkan fill container dan min/max width pada kartu KPI dan quick action.', is_preview: false, status_aktif: true },

        { id_materi: 'MAT-401', id_modul: 'MOD-MKT04', judul_materi: 'Riset Audiens & Struktur Campaign', urutan: 1, deskripsi: 'Pemetaan TOFU, MOFU, dan BOFU yang hemat budget.', url_video: 'https://www.youtube.com/embed/M7lc1UVf-VE', url_file_pendukung: 'https://drive.google.com', nama_file_pendukung: 'Worksheet_Funnel_Ads.pdf', catatan_materi: 'Pisahkan kampanye testing kreatif dan scaling agar pembacaan data tetap bersih.', is_preview: true, status_aktif: true },
        { id_materi: 'MAT-501', id_modul: 'MOD-SQL05', judul_materi: 'Dasar SELECT, JOIN & Agregasi', urutan: 1, deskripsi: 'Query analitik esensial untuk laporan bisnis.', url_video: 'https://www.youtube.com/embed/M7lc1UVf-VE', url_file_pendukung: 'https://drive.google.com', nama_file_pendukung: 'CheatSheet_SQL.pdf', catatan_materi: 'Pahami perbedaan INNER JOIN dan LEFT JOIN agar baris transaksi tidak hilang.', is_preview: true, status_aktif: true },
        { id_materi: 'MAT-601', id_modul: 'MOD-API06', judul_materi: 'Pola Script Properties & Sesi HMAC', urutan: 1, deskripsi: 'Mencegah kebocoran API key di repositori GitHub.', url_video: 'https://www.youtube.com/embed/M7lc1UVf-VE', url_file_pendukung: 'https://drive.google.com', nama_file_pendukung: 'Audit_Keamanan_GAS.pdf', catatan_materi: 'File config.js frontend hanya boleh memuat GAS_URL.', is_preview: true, status_aktif: true }
      ],
      access: [
        { id_akses: 'AKS-001', id_user: 'USR-DEMO01', id_modul: 'MOD-GAS01', id_transaksi: 'TRX-001', tanggal_aktif: '2026-11-10T09:00:00Z', status_akses: 'Aktif Seumur Hidup' },
        { id_akses: 'AKS-002', id_user: 'USR-DEMO01', id_modul: 'MOD-XLS02', id_transaksi: 'TRX-002', tanggal_aktif: '2026-11-22T14:20:00Z', status_akses: 'Aktif Seumur Hidup' },
        { id_akses: 'AKS-003', id_user: 'USR-DEMO02', id_modul: 'MOD-UIX03', id_transaksi: 'TRX-003', tanggal_aktif: '2026-12-01T10:15:00Z', status_akses: 'Aktif Seumur Hidup' }
      ],
      transactions: [
        { id_transaksi: 'TRX-001', kode_invoice: 'INV-20261110-1001', id_user: 'USR-DEMO01', id_modul: 'MOD-GAS01', nominal: 149000, metode_bayar: 'Transfer Bank BCA', url_bukti_bayar: SAMPLE_PROOF_SVG, status_bayar: 'Disetujui', tanggal_bayar: '2026-11-10T08:45:00Z', tanggal_verifikasi: '2026-11-10T09:00:00Z', diverifikasi_oleh: 'admin@demo.id', catatan_admin: 'Nominal sesuai mutasi.' },
        { id_transaksi: 'TRX-002', kode_invoice: 'INV-20261122-1044', id_user: 'USR-DEMO01', id_modul: 'MOD-XLS02', nominal: 129000, metode_bayar: 'QRIS Instan', url_bukti_bayar: SAMPLE_PROOF_SVG, status_bayar: 'Disetujui', tanggal_bayar: '2026-11-22T14:00:00Z', tanggal_verifikasi: '2026-11-22T14:20:00Z', diverifikasi_oleh: 'admin@demo.id', catatan_admin: '' },
        { id_transaksi: 'TRX-003', kode_invoice: 'INV-20261201-1089', id_user: 'USR-DEMO02', id_modul: 'MOD-UIX03', nominal: 179000, metode_bayar: 'Transfer Bank Mandiri', url_bukti_bayar: SAMPLE_PROOF_SVG, status_bayar: 'Disetujui', tanggal_bayar: '2026-12-01T10:00:00Z', tanggal_verifikasi: '2026-12-01T10:15:00Z', diverifikasi_oleh: 'admin@demo.id', catatan_admin: '' },
        { id_transaksi: 'TRX-004', kode_invoice: 'INV-20261221-2007', id_user: 'USR-DEMO03', id_modul: 'MOD-API06', nominal: 199000, metode_bayar: 'Transfer Bank BCA', url_bukti_bayar: SAMPLE_PROOF_SVG, status_bayar: 'Menunggu', tanggal_bayar: '2026-12-21T16:12:00Z', tanggal_verifikasi: '', diverifikasi_oleh: '', catatan_admin: '' },
        { id_transaksi: 'TRX-005', kode_invoice: 'INV-20261222-2015', id_user: 'USR-DEMO01', id_modul: 'MOD-UIX03', nominal: 179000, metode_bayar: 'Transfer Bank BCA', url_bukti_bayar: SAMPLE_PROOF_SVG, status_bayar: 'Menunggu', tanggal_bayar: '2026-12-22T08:30:00Z', tanggal_verifikasi: '', diverifikasi_oleh: '', catatan_admin: '' }
      ],
      progress: [
        { id_progres: 'PRG-001', id_user: 'USR-DEMO01', id_modul: 'MOD-GAS01', id_materi: 'MAT-101', status_selesai: true, catatan_pribadi: 'Catatan: Gunakan Script Properties untuk menyimpan SESSION_SECRET.', updated_at: '2026-11-12T10:00:00Z' },
        { id_progres: 'PRG-002', id_user: 'USR-DEMO01', id_modul: 'MOD-GAS01', id_materi: 'MAT-102', status_selesai: true, catatan_pribadi: 'Batch update 10x lebih cepat dibanding setValue di dalam loop.', updated_at: '2026-11-14T15:00:00Z' },
        { id_progres: 'PRG-003', id_user: 'USR-DEMO01', id_modul: 'MOD-GAS01', id_materi: 'MAT-103', status_selesai: true, catatan_pribadi: '', updated_at: '2026-11-18T11:30:00Z' },
        { id_progres: 'PRG-004', id_user: 'USR-DEMO01', id_modul: 'MOD-XLS02', id_materi: 'MAT-201', status_selesai: true, catatan_pribadi: '', updated_at: '2026-11-24T09:00:00Z' },
        { id_progres: 'PRG-005', id_user: 'USR-DEMO01', id_modul: 'MOD-XLS02', id_materi: 'MAT-202', status_selesai: true, catatan_pribadi: 'Modul selesai, siap unduh sertifikat!', updated_at: '2026-11-29T18:00:00Z' }
      ],
      certificates: [
        { id_sertifikat: 'CRT-001', nomor_sertifikat: 'CRT-2026-MODXLS-0001', id_user: 'USR-DEMO01', id_modul: 'MOD-XLS02', nama_peserta: 'Budi Santoso', judul_modul: 'Master Excel & Data Analytics Bisnis', tanggal_terbit: '29 Nov 2026', kode_verifikasi: 'EDUXLS9A7K', url_pdf_sertifikat: '' },
        { id_sertifikat: 'CRT-002', nomor_sertifikat: 'CRT-2026-MODUIX-0002', id_user: 'USR-DEMO02', id_modul: 'MOD-UIX03', nama_peserta: 'Siti Rahmawati', judul_modul: 'Desain UI/UX & Design System dengan Figma', tanggal_terbit: '12 Des 2026', kode_verifikasi: 'EDUUIX4M2P', url_pdf_sertifikat: '' }
      ],
      announcements: [
        { id_pengumuman: 'ANN-001', judul: 'Pembaruan Materi Apps Script', isi: 'Studi kasus REST API decoupled & Deploy GitHub Pages kini tersedia lengkap di modul Web Development.', target_role: 'all', status_aktif: true, tanggal_terbit: '2026-12-20T09:00:00Z' },
        { id_pengumuman: 'ANN-002', judul: 'Sertifikat PDF Ber-QR Resmi', isi: 'Setiap modul yang selesai 100% langsung membuka tombol terbit sertifikat dengan halaman verifikasi publik.', target_role: 'all', status_aktif: true, tanggal_terbit: '2026-12-15T08:00:00Z' }
      ]
    };
  };
})();
