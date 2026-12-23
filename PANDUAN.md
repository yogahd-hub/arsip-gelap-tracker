# Panduan pasang Arsip Gelap Tracker

Alur: halaman web (Cloudflare) → Apps Script → spreadsheet "Arsip Gelap - Tracker Upload".
Aplikasi ini tidak membutuhkan Claude setelah terpasang.

## 1. Penghubung di Google Sheets (akun pemilik spreadsheet)
1. Buka spreadsheet, pilih **Ekstensi > Apps Script**.
2. Hapus isi editor, tempel seluruh isi `apps-script/Kode.gs`, lalu simpan.
3. Pilih fungsi **buatToken**, tekan **Jalankan**, dan setujui izinnya.
4. Di **Log eksekusi** muncul `SCRIPT_TOKEN: ...`. Simpan sementara. Jangan bagikan ke siapa pun.
5. Tekan **Terapkan > Deployment baru > Aplikasi web**. Jalankan sebagai: **Saya**. Yang memiliki akses: **Siapa saja**. Tekan **Terapkan**.
6. Salin **URL aplikasi web** (berakhiran `/exec`).

"Siapa saja" diperlukan supaya Cloudflare bisa menghubungi script. Tanpa token, permintaan tetap ditolak.

## 2. Cloudflare (akun arsipgelap@gmail.com)
1. Buka **Workers & Pages > Create**, pilih impor repository GitHub, lalu pilih repo `arsip-gelap-tracker`.
2. Nama Worker: `arsip-gelap-tracker`. Build command: kosongkan. Deploy command: `npx wrangler deploy`.
3. Setelah deploy selesai, buka **Settings > Variables and Secrets** dan tambahkan tiga **Secret**:
   - `SCRIPT_URL`: URL aplikasi web dari langkah 1
   - `SCRIPT_TOKEN`: token dari langkah 1
   - `SANDI`: sandi untuk masuk aplikasi, buat sendiri, minimal 8 karakter dan jangan mudah ditebak
4. Buka alamat `https://arsip-gelap-tracker.<subdomain>.workers.dev`, lalu masuk dengan sandi tadi.

## Mengubah sesuatu
- Ganti sandi: ubah `SANDI` di Cloudflare. Semua perangkat harus masuk ulang.
- Mengubah `Kode.gs`: tempel ulang, lalu **Terapkan > Kelola deployment > Edit > Versi baru**. URL-nya tetap sama.
- Mengubah tampilan: edit `public/index.html` di GitHub. Cloudflare memasang ulang otomatis.
- Jangan ganti nama tab `Episode` atau urutan kolomnya. Mengurutkan baris boleh.

## Uji lokal
`npm install`, lalu `npm test`.
