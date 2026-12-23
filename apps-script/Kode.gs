/**
 * Penghubung Arsip Gelap Tracker.
 * Tempel di spreadsheet: Ekstensi > Apps Script. Lalu jalankan buatToken() sekali.
 */
var TAB = 'Episode';
var KOLOM = { judul: 3, video: 6, TikTok: 7, Instagram: 8, YouTube: 9, Facebook: 10, yt: 11, caption: 12, hashtag: 13, catatan: 14, linkVideo: 15, linkTikTok: 16, linkInstagram: 17, linkYouTube: 18, linkFacebook: 19 };
var TANGGAL = { TikTok: 1, Instagram: 1, YouTube: 1, Facebook: 1 };

/** Jalankan sekali. Token muncul di Log eksekusi; salin ke SCRIPT_TOKEN di Cloudflare. */
function buatToken() {
  var t = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('TOKEN', t);
  sheet_();
  console.log('SCRIPT_TOKEN: ' + t);
}
function sheet_() {
  var s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB);
  if (!s) throw new Error('Tab "' + TAB + '" tidak ada di spreadsheet.');
  return s;
}
function doPost(e) {
  var hasil;
  try {
    var d = JSON.parse(e.postData.contents), t = PropertiesService.getScriptProperties().getProperty('TOKEN');
    if (!t || d.token !== t) throw new Error('Token tidak cocok. Samakan SCRIPT_TOKEN di Cloudflare dengan token Apps Script.');
    if (d.aksi === 'daftar') hasil = { rows: daftar_() };
    else if (d.aksi === 'naskah') hasil = { naskah: String(sheet_().getRange(baris_(d.id), 20).getValue()) };
    else if (d.aksi === 'ubah') hasil = kunci_(function () { return ubah_(d.id, d.isi); });
    else if (d.aksi === 'baru') hasil = kunci_(function () { return baru_(d.isi); });
    else throw new Error('Perintah tidak dikenal.');
  } catch (err) { hasil = { error: err.message }; }
  return ContentService.createTextOutput(JSON.stringify(hasil)).setMimeType(ContentService.MimeType.JSON);
}
function kunci_(fn) {
  var k = LockService.getScriptLock(); k.waitLock(20000);
  try { var h = fn(); SpreadsheetApp.flush(); return h; } finally { k.releaseLock(); }
}
function daftar_() {
  var s = sheet_();
  return s.getRange(1, 1, Math.max(s.getLastRow(), 1), 19).getDisplayValues();
}
function baris_(id) {
  var s = sheet_(), v = s.getRange(1, 2, s.getLastRow(), 1).getDisplayValues();
  for (var i = 1; i < v.length; i++) if (id && v[i][0].trim() === id) return i + 1;
  throw new Error('Episode "' + id + '" tidak ditemukan di Sheets.');
}
function teks_(x) { x = String(x == null ? '' : x).trim(); return x ? "'" + x : ''; }
function nilai_(k, x) {
  if (!TANGGAL[k]) return teks_(x);
  x = String(x || '').trim();
  return /^\d{4}-\d\d-\d\d$/.test(x) ? x : teks_(x);
}
function ubah_(id, isi) {
  var s = sheet_(), r = baris_(id), k;
  for (k in isi) if (!KOLOM[k]) throw new Error('Kolom "' + k + '" tidak dikenal.');
  if ('judul' in isi && !String(isi.judul).trim()) throw new Error('Judul tidak boleh kosong.');
  for (k in isi) s.getRange(r, KOLOM[k]).setValue(nilai_(k, isi[k]));
  return { ok: true };
}
function baru_(d) {
  var s = sheet_(), id = String(d.id || '').trim(), judul = String(d.judul || '').trim();
  if (!judul) throw new Error('Judul harus diisi.');
  if (!/^[a-z0-9_]+$/.test(id)) throw new Error('ID hanya boleh berisi huruf kecil, angka, dan garis bawah.');
  var v = s.getRange(1, 1, s.getLastRow(), 2).getDisplayValues(), akhir = 1, no = 0;
  for (var i = 1; i < v.length; i++) {
    if (v[i][1].trim() === id) throw new Error('ID "' + id + '" sudah dipakai.');
    if (v[i][0] || v[i][1]) { akhir = i + 1; no = Math.max(no, parseInt(v[i][0], 10) || 0); }
  }
  var r = akhir + 1;
  if (r > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 100);
  s.getRange(r, 1, 1, 3).setValues([[no + 1, teks_(id), teks_(judul)]]);
  if (akhir > 1) s.getRange(akhir, 4).copyTo(s.getRange(r, 4), SpreadsheetApp.CopyPasteType.PASTE_FORMULA, false);
  s.getRange(r, 5, 1, 2).setValues([[Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd'), d.video === 'Siap' ? 'Siap' : 'Belum render']]);
  s.getRange(r, 11, 1, 3).setValues([[teks_(d.yt), teks_(d.caption), teks_(d.hashtag)]]);
  s.getRange(r, 20).setValue(teks_(d.naskah));
  return { ok: true, id: id };
}
