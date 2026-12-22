/**
 * ============================================================================
 * KONFIGURASI FRONTEND EDUPORTAL (Aturan R11 — gas-rahasia-script-properties)
 * ============================================================================
 * PENTING:
 *   - File ini HANYA boleh memuat satu nilai: GAS_URL (URL /exec Web App GAS).
 *   - DILARANG menaruh API key, token, kata sandi, atau SPREADSHEET_ID di sini.
 *
 * Cara menghubungkan ke backend live:
 *   1. Deploy backend/Kode.gs sebagai Web App (Execute as: Me, Who has access: Anyone).
 *   2. Ganti nilai GAS_URL di bawah dengan URL /exec hasil deployment Anda.
 *   3. Selama masih berisi placeholder, EduPortal otomatis berjalan dalam
 *      Mode Demo Lokal yang 100% interaktif agar semua halaman bisa diuji.
 * ============================================================================
 */
window.EDUPORTAL_CONFIG = {
  GAS_URL: 'https://script.google.com/macros/s/AKfycbyv1FNcJQndKSc2g2VKeNgN6DTuZ_X55mDvAt_RGakgJmHdQnwSMFUxtSA5IcYFDBtQ/exec'
};
