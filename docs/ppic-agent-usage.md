# Panduan Pakai PPIC Planner

Panduan ini untuk menjalankan PPIC Planner harian dan membaca hasil workbook yang dibuat otomatis.

## File Input yang Dibutuhkan

Simpan file di `ppic-workspace/inputs/` dengan format CSV yang mengikuti template berikut:

- `sales-history.csv`: histori penjualan per tanggal/SKU/channel. Template: `sales-history.template.csv`
- `stock-fg.csv`: stok barang jadi per SKU. Template: `stock-fg.template.csv`
- `stock-rm.csv`: stok bahan baku saat ini. Template: `stock-rm.template.csv`
- `bom.csv`: bill of materials per SKU. Template: `bom.template.csv`
- `calendar.csv`: kalender event atau uplift demand. Template: `calendar.template.csv` *(opsional, tapi disarankan saat ada promo/libur/event)*

Kolom template saat ini:

- `sales-history`: `date,sku,product_name,channel,outlet,qty_sold`
- `stock-fg`: `sku,product_name,stock_qty,unit`
- `stock-rm`: `material_name,stock_qty,unit,last_updated`
- `bom`: `sku,product_name,material_name,qty_per_unit,unit,yield_factor`
- `calendar`: `date,event_name,event_type,demand_factor,notes`

## Kontrol Data Rahasia

- File operasional aktual di `Dokumen Referensi/`, `ppic-workspace/inputs/`, `ppic-workspace/runs/`, `ppic-workspace/outputs/`, dan `ppic-workspace/exports/` dianggap rahasia dan diabaikan oleh `.gitignore`.
- Yang aman disimpan di repository adalah template, dokumentasi, kode, dan test fixture dummy.
- Saat meminta analisis workbook referensi, default-kan output ke ringkasan struktur, kategori data, dan masalah format. Jangan menyalin baris transaksi/stok/penjualan mentah ke chat atau dokumen.
- Subcommand `read-excel` default hanya mengeluarkan metadata. Untuk debug lokal yang benar-benar perlu melihat baris, gunakan `--include-rows true` dan batasi dengan `--limit`.
- Token dashboard POS hanya disimpan di environment variable `SBK_POS_API_TOKEN`. Jangan menaruh token di command history, workbook, source code, atau chat.

## Forecast Plan Penjualan Per Store

Default agent mengikuti pola workbook rekap penjualan: rata-rata 4 penjualan terakhir pada hari yang sama, per store dan SKU.

```bash
npm --prefix ppic-tools run plan -- same-weekday-plan \
  --sales ppic-workspace/inputs/sales-history.csv \
  --date YYYY-MM-DD \
  --occurrences 4 \
  --factor 1
```

`--factor` hanya digunakan untuk penyesuaian terdokumentasi seperti promo atau hari libur. Hasilnya masih draft untuk review PPIC.

## MINI Dinamis

MINI dihitung dari kebutuhan bersih:

```text
kebutuhan bersih = permintaan + target stok akhir - stok tersedia
bowl = pembulatan ke atas(kebutuhan bersih / yield per bowl)
```

Yield default adalah 70 pcs per bowl, mengikuti pola master `Klasik Mini`. Minimum bowl dan kelipatan bowl dapat diatur per varian.

```bash
npm --prefix ppic-tools run plan -- mini-plan \
  --input '[{"sku":"MINI-BF","productName":"Mini Black Forest","demandQty":150,"availableStockQty":20,"targetEndingStockQty":10}]'
```

## Koneksi Dashboard POS

Konektor saat ini bersifat read-only. Untuk menguji koneksi tanpa mencetak baris data:

```bash
export SBK_POS_API_TOKEN='token-lokal'

npm --prefix ppic-tools run plan -- pos-check \
  --outlets 'KODE_OUTLET_1,KODE_OUTLET_2' \
  --categories 'MINI,MAXI'
```

Output hanya berisi status koneksi, jumlah record, jumlah outlet/kategori, dan daftar kolom. Data per toko tetap disembunyikan.

Jika token sudah disimpan di `.env`, buat snapshot lokal rahasia dengan:

```bash
npm --prefix ppic-tools run plan -- pos-snapshot \
  --output ppic-workspace/inputs/pos-snapshot.local.json
```

Snapshot mengambil outlet aktif serta kategori produksi MAXI, MINI, MBK6, MBK9, DC, dan Asih. File wajib menggunakan akhiran `.local.json` atau `.private.json`, diabaikan Git, dan diberi permission hanya untuk pengguna lokal.

Tahapan integrasi yang direkomendasikan:

1. Tarik data POS secara read-only.
2. Simpan snapshot lokal harian dalam folder rahasia.
3. Gabungkan dengan histori workbook lama.
4. Hitung plan penjualan hari yang sama.
5. Isi draft `Permintaan Kue`.
6. Review PPIC.
7. Perbarui master produk dan generate SPK.

## Command CLI

Jalankan dari root repository:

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

Catatan praktis:

- `--date` adalah tanggal planning yang ingin dibuat.
- Ganti `YYYY-MM-DD` dengan tanggal planning yang sedang dijalankan.
- `--horizon` saat ini harus `daily`.
- Jika tidak ada event khusus, file `calendar.csv` bisa dikosongkan mengikuti templatenya.

## Lokasi Output

Setelah command selesai, planner akan menulis:

- JSON audit trail: `ppic-workspace/runs/<timestamp>/planning-result.json`
- Excel final: `ppic-workspace/outputs/ppic-plan-<date>.xlsx`

Gunakan JSON untuk audit/trace hasil antar-run. Gunakan Excel untuk review operasional harian PPIC.

## Cara Membaca Sheet Excel

### `Summary`
- Ringkasan run: tanggal planning, waktu generate, horizon, jumlah SKU, total forecast, total rekomendasi produksi, jumlah bahan, total gap bahan, jumlah alert, dan jumlah asumsi.
- Mulai review dari sini untuk melihat apakah run terlihat masuk akal secara umum.

### `Forecast_Harian`
- Menampilkan forecast per SKU.
- Kolom utama: `Baseline Qty`, `Adjustment Factor`, `Forecast Qty`, dan `Reason`.
- Gunakan sheet ini untuk menjelaskan kenapa demand besok naik/turun.

### `Rencana_Produksi`
- Menampilkan hasil produksi yang direkomendasikan per SKU.
- Kolom penting: `Forecast Qty`, `Buffer %`, `Target Qty`, `Existing Stock Qty`, dan `Recommended Production Qty`.
- Fokus ke `Recommended Production Qty` untuk keputusan produksi harian.

### `Kebutuhan_Bahan`
- Menampilkan kebutuhan bahan hasil expand BOM terhadap rencana produksi.
- Kolom penting: `Required Qty`, `Stock Qty`, `Gap Qty`, dan `Status`.
- `Gap Qty` negatif berarti stok kurang dan perlu aksi pembelian/penyesuaian produksi.

### `Alert`
- Daftar risiko yang perlu perhatian cepat.
- Baca `Severity`, `Message`, dan `Action` untuk menentukan tindak lanjut.
- Cocok dipakai sebagai bahan diskusi PPIC ke produksi/purchasing/owner.

### `Asumsi`
- Daftar asumsi yang dipakai planner saat run dibuat.
- Wajib dicek agar tim tahu batasan hasil dan tidak menganggap output sebagai keputusan otomatis.
