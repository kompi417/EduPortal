/**
 * Utilitas Ekspor Excel (.xlsx), PDF Laporan, & Sertifikat PDF Ber-QR
 */
window.EduExport = (function () {
  function toExcel(filename, sheetName, rows) {
    if (!rows || !rows.length) {
      throw new Error('Tidak ada data untuk diekspor.');
    }
    if (typeof XLSX === 'undefined') {
      // Fallback CSV jika CDN SheetJS belum termuat
      const cols = Object.keys(rows[0]);
      const csv = [cols.join(',')].concat(rows.map(function (r) {
        return cols.map(function (c) { return '"' + String(r[c] === undefined ? '' : r[c]).replace(/"/g, '""') + '"'; }).join(',');
      })).join('\n');
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename.replace(/\.xlsx$/i, '.csv');
      a.click();
      return;
    }
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, (sheetName || 'Laporan').slice(0, 31));
    XLSX.writeFile(wb, filename);
  }

  function toPdfTable(filename, title, subtitle, headers, bodyRows) {
    if (typeof window.jspdf === 'undefined') {
      throw new Error('Library jsPDF sedang dimuat. Coba beberapa detik lagi.');
    }
    const doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    doc.setFillColor(10, 70, 194);
    doc.rect(0, 0, doc.internal.pageSize.getWidth(), 68, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text(title, 36, 32);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(subtitle || ('Diekspor pada ' + new Date().toLocaleString('id-ID')), 36, 50);

    doc.autoTable({
      startY: 86,
      head: [headers],
      body: bodyRows,
      styles: { fontSize: 9, cellPadding: 6, textColor: [15, 23, 42] },
      headStyles: { fillColor: [21, 94, 239], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [244, 247, 252] },
      margin: { left: 36, right: 36 }
    });
    doc.save(filename);
  }

  function generateQrDataUrl(text) {
    return new Promise(function (resolve) {
      if (typeof QRCode === 'undefined') return resolve('');
      const div = document.createElement('div');
      div.style.position = 'fixed';
      div.style.left = '-9999px';
      document.body.appendChild(div);
      try {
        new QRCode(div, { text: text, width: 160, height: 160, correctLevel: QRCode.CorrectLevel.M });
        setTimeout(function () {
          const canvas = div.querySelector('canvas');
          const url = canvas ? canvas.toDataURL('image/png') : '';
          document.body.removeChild(div);
          resolve(url);
        }, 60);
      } catch (e) {
        document.body.removeChild(div);
        resolve('');
      }
    });
  }

  /**
   * Membuat Sertifikat PDF A4 Landscape berdesain elegan Royal Blue + Gold + QR verifikasi
   */
  async function downloadCertificatePdf(cert, settings) {
    if (typeof window.jspdf === 'undefined') {
      throw new Error('Library jsPDF sedang dimuat.');
    }
    const appName = (settings && settings.APP_NAME) || 'EduPortal';
    const signer = (settings && settings.NAMA_PENANDATANGAN) || 'Rizky Pratama';
    const signerTitle = (settings && settings.JABATAN_PENANDATANGAN) || 'Direktur Akademik';
    const verifyUrl = location.origin + location.pathname + '#/verifikasi?code=' + encodeURIComponent(cert.nomor_sertifikat);
    const qrUrl = await generateQrDataUrl(verifyUrl);

    const doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();

    // Latar & bingkai Royal Blue + Violet Accent
    doc.setFillColor(246, 249, 254);
    doc.rect(0, 0, w, h, 'F');
    doc.setDrawColor(10, 70, 194);
    doc.setLineWidth(6);
    doc.rect(24, 24, w - 48, h - 48);
    doc.setDrawColor(124, 58, 237);
    doc.setLineWidth(1.5);
    doc.rect(36, 36, w - 72, h - 72);

    // Header band
    doc.setFillColor(10, 70, 194);
    doc.rect(36, 36, w - 72, 16, 'F');

    doc.setTextColor(21, 94, 239);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(appName.toUpperCase() + '  •  OFFICIAL CREDENTIAL', w / 2, 108, { align: 'center' });

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(34);
    doc.text('SERTIFIKAT KELULUSAN', w / 2, 160, { align: 'center' });

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    doc.text('Diberikan dengan bangga kepada:', w / 2, 206, { align: 'center' });

    doc.setTextColor(10, 70, 194);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(32);
    doc.text(cert.nama_peserta || 'Peserta EduPortal', w / 2, 256, { align: 'center' });

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(1);
    doc.line(w / 2 - 180, 272, w / 2 + 180, 272);

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    doc.text('Atas keberhasilannya menyelesaikan 100% materi pembelajaran pada modul:', w / 2, 308, { align: 'center' });

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text(cert.judul_modul || '-', w / 2, 344, { align: 'center', maxWidth: w - 160 });

    // Footer Metadata
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text('Nomor Sertifikat: ' + cert.nomor_sertifikat, 72, 468);
    doc.text('Kode Verifikasi: ' + cert.kode_verifikasi, 72, 488);
    doc.text('Tanggal Terbit: ' + cert.tanggal_terbit, 72, 508);

    // Penandatangan kanan
    doc.setDrawColor(15, 23, 42);
    doc.line(w - 260, 472, w - 72, 472);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(signer, w - 166, 492, { align: 'center' });
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text(signerTitle, w - 166, 510, { align: 'center' });

    // QR Code di tengah bawah
    if (qrUrl) {
      doc.addImage(qrUrl, 'PNG', w / 2 - 42, 412, 84, 84);
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Pindai untuk Verifikasi', w / 2, 510, { align: 'center' });
    }

    doc.save(cert.nomor_sertifikat + '.pdf');
  }

  return { toExcel: toExcel, toPdfTable: toPdfTable, downloadCertificatePdf: downloadCertificatePdf, generateQrDataUrl: generateQrDataUrl };
})();
