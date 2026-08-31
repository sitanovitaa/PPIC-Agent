# Demo Script PPIC Planner

Target demo ini adalah menunjukkan ke boss bahwa perhitungan PPIC harian bisa dipercepat, lebih rapi, dan tetap bisa diaudit.

## Durasi 3-5 Menit

### 1. Buka masalah bisnis (30-45 detik)
- Jelaskan bahwa tim PPIC biasanya hitung forecast, stok jadi, kebutuhan bahan, dan alert secara manual di Excel.
- Tekankan masalah utama: lambat, rawan salah copy formula, dan sulit ditelusuri saat angka berubah.

Contoh narasi:

> "Hari ini saya mau tunjukkan cara mengganti hitung PPIC manual menjadi workflow AI-assisted yang tetap pakai file operasional kita dan output akhirnya tetap Excel."

### 2. Tunjukkan input yang dipakai (45-60 detik)
- Buka folder `ppic-workspace/inputs/`.
- Tunjukkan 5 file input: sales history, stok FG, stok RM, BOM, dan calendar.
- Jelaskan bahwa PPIC Planner tidak menebak data; dia hanya membaca file operasional yang tim siapkan.

### 3. Jalankan planner (45-60 detik)
- Dari root repo, jalankan command berikut:

```bash
npm --prefix ppic-tools run plan -- \
  --sales ppic-workspace/inputs/sales-history.csv \
  --fg-stock ppic-workspace/inputs/stock-fg.csv \
  --rm-stock ppic-workspace/inputs/stock-rm.csv \
  --bom ppic-workspace/inputs/bom.csv \
  --calendar ppic-workspace/inputs/calendar.csv \
  --date YYYY-MM-DD \
  --horizon daily
```

- Ganti `YYYY-MM-DD` dengan tanggal planning yang sedang didemo.

- Setelah selesai, tunjukkan bahwa CLI menulis 2 output:
  - `ppic-workspace/runs/<timestamp>/planning-result.json`
  - `ppic-workspace/outputs/ppic-plan-<date>.xlsx`

### 4. Buka hasil Excel dan ceritakan value-nya (60-90 detik)
- Mulai dari `Summary`: tunjukkan total forecast, total produksi, dan jumlah alert.
- Masuk ke `Forecast_Harian`: tunjukkan bahwa forecast per SKU ada alasannya, bukan angka asal.
- Masuk ke `Rencana_Produksi`: tunjukkan stok existing sudah diperhitungkan sehingga produksi tidak sekadar ikut forecast mentah.
- Masuk ke `Kebutuhan_Bahan` dan `Alert`: tunjukkan jika ada shortage, sistem langsung mengangkat risiko dan action.

Contoh narasi:

> "Jadi bukan cuma keluar angka produksi, tapi langsung kelihatan bahan mana yang kurang dan SKU mana yang perlu perhatian."

### 5. Tutup dengan pesan untuk boss (30-45 detik)
- Tekankan bahwa workflow ini tetap menghasilkan Excel yang familiar untuk tim.
- Bedanya: proses lebih cepat, ada JSON audit trail, dan logika lebih konsisten.
- Posisi AI di sini adalah membantu planning, bukan menggantikan approval manusia.

Contoh closing:

> "Kalau sebelumnya tim hitung manual dan rawan revisi berulang, sekarang kita bisa generate draft planning harian lebih cepat, cek shortage lebih dini, lalu keputusan akhir tetap di tangan PPIC dan owner operasional."

## Poin yang Sebaiknya Ditekankan

- Tidak mengubah kebiasaan akhir tim: output tetap Excel.
- Ada jejak audit lewat `planning-result.json`.
- Risiko shortage dan overproduction lebih cepat terlihat.
- Cocok sebagai langkah awal sebelum dashboard atau integrasi ERP.
