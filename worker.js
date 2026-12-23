// Penghubung antara halaman (public/) dan Apps Script di Google Sheets.
// Secret di Cloudflare: SCRIPT_URL, SCRIPT_TOKEN, SANDI
const UMUR = 60 * 60 * 24 * 30; // login berlaku 30 hari
const enc = new TextEncoder();
const json = (d, status = 200, h = {}) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

async function hmac(env, teks) {
  // sandi ikut jadi kunci: mengganti sandi membuat semua login lama tidak berlaku
  const k = await crypto.subtle.importKey('raw', enc.encode(env.SCRIPT_TOKEN + '|' + env.SANDI), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(teks)));
}
function sama(a, b) { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; }
async function sudahLogin(req, env) {
  const m = /(?:^|;\s*)sesi=(\d+)\.([0-9a-f]{64})/.exec(req.headers.get('cookie') || '');
  return !!m && +m[1] > Date.now() / 1000 && sama(m[2], await hmac(env, 'sesi' + m[1]));
}
async function sheets(env, isi) {
  let r, t;
  try {
    r = await fetch(env.SCRIPT_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...isi, token: env.SCRIPT_TOKEN }), signal: AbortSignal.timeout(30000) });
    t = await r.text();
  } catch { return json({ error: 'Google Sheets tidak menjawab. Coba lagi sebentar lagi.' }, 504); }
  let d; try { d = JSON.parse(t); } catch { return json({ error: 'Penghubung Google Sheets belum benar. Cek SCRIPT_URL dan izin akses "Siapa saja" di Apps Script.' }, 502); }
  return json(d, d.error ? 400 : 200);
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!u.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    const { ASSETS } = env, kunci = ['SCRIPT_URL', 'SCRIPT_TOKEN', 'SANDI'];
    env = { ASSETS, ...Object.fromEntries(kunci.map(k => [k, String(env[k] ?? '').trim()])) }; // buang spasi yang ikut tersalin
    const kurang = kunci.filter(k => !env[k]);
    if (kurang.length) return json({ error: 'Belum terbaca di Cloudflare: ' + kurang.join(', ') + '. Isi di Settings > Variables and Secrets milik Worker ini, lalu tekan Deploy.' }, 500);
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(env.SCRIPT_URL) && !/^http:\/\/127\.0\.0\.1:/.test(env.SCRIPT_URL)) return json({ error: 'SCRIPT_URL salah. Harus diawali https://script.google.com/ dan berakhiran /exec.' }, 500);
    if (env.SANDI.length < 8) return json({ error: 'SANDI di Cloudflare terlalu pendek. Minimal 8 karakter.' }, 500);
    const rute = req.method + ' ' + u.pathname;
    // tolak perintah tulis yang dikirim dari situs lain
    if (req.method === 'POST' && req.headers.get('origin') !== u.origin) return json({ error: 'Permintaan ditolak.' }, 403);
    let b = {};
    if (req.method === 'POST') { try { b = await req.json(); } catch { return json({ error: 'Data tidak terbaca.' }, 400); } }

    if (rute === 'POST /api/login') {
      if (!sama(await hmac(env, 'x' + String(b.sandi ?? '')), await hmac(env, 'x' + env.SANDI))) {
        await new Promise(r => setTimeout(r, 1500));
        return json({ error: 'Sandi salah.' }, 401);
      }
      const habis = Math.floor(Date.now() / 1000) + UMUR;
      return json({ ok: true }, 200, { 'set-cookie': `sesi=${habis}.${await hmac(env, 'sesi' + habis)}; Path=/; Max-Age=${UMUR}; HttpOnly; Secure; SameSite=Strict` });
    }
    if (!(await sudahLogin(req, env))) return json({ error: 'Silakan masuk dulu.' }, 401);
    if (rute === 'POST /api/logout') return json({ ok: true }, 200, { 'set-cookie': 'sesi=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict' });
    if (rute === 'GET /api/episode') return sheets(env, { aksi: 'daftar' });
    if (rute === 'GET /api/naskah') return sheets(env, { aksi: 'naskah', id: u.searchParams.get('id') || '' });
    if (rute === 'POST /api/ubah') return sheets(env, { aksi: 'ubah', id: b.id, isi: b.isi });
    if (rute === 'POST /api/baru') return sheets(env, { aksi: 'baru', isi: b.isi });
    return json({ error: 'Alamat tidak dikenal.' }, 404);
  }
};
