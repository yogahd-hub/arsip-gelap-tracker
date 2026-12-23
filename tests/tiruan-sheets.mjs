// Menjalankan apps-script/Kode.gs dengan spreadsheet tiruan, untuk uji lokal.
import fs from 'node:fs'; import http from 'node:http'; import vm from 'node:vm';
export function buat(data, token = 'token-uji') {
  const g = data.map(r => [...r]), sel = v => { v = v === '' || v == null ? '' : String(v); return v.startsWith("'") ? v.slice(1) : v; };
  const range = (r, c, n = 1, m = 1) => ({
    r, c, ambil: () => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => String(g[r - 1 + i]?.[c - 1 + j] ?? ''))),
    getDisplayValues() { return this.ambil(); }, getValue() { return this.ambil()[0][0]; },
    setValues(v) { v.forEach((b, i) => b.forEach((x, j) => { (g[r - 1 + i] ??= Array(20).fill(''))[c - 1 + j] = sel(x); })); }, setValue(x) { this.setValues([[x]]); },
    copyTo(t) { t.setValue('RUMUS'); }
  });
  const sheet = { getRange: range, getLastRow: () => g.length, getMaxRows: () => 1000, insertRowsAfter() {} };
  const ctx = vm.createContext({ console, JSON,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => n === 'Episode' ? sheet : null }), flush() {}, CopyPasteType: { PASTE_FORMULA: 1 } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => token, setProperty() {} }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => t }) },
    Utilities: { formatDate: () => '2026-12-23' } });
  vm.runInContext(fs.readFileSync(new URL('../apps-script/Kode.gs', import.meta.url), 'utf8'), ctx);
  const server = http.createServer((q, s) => { let b = ''; q.on('data', x => b += x).on('end', () => { s.setHeader('content-type', 'application/json'); s.end(ctx.doPost({ postData: { contents: b } })); }); });
  return { g, server };
}
