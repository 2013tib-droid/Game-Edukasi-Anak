/**
 * Periksa semua varian template `cipher-desk` (Sandi Rahasia).
 *
 *     node scripts/check-cipher-levels.mjs
 *
 * Membundel config ASLI dan `src/engine/core/cipher.ts`, lalu menghitung ulang
 * jawabannya dengan cara LAIN (bagi dua berulang, tabel huruf yang diputar,
 * membaca angka dari narasinya), bukan memakai fungsi engine-nya:
 *  1. 9 slot × 6 varian, urutan langkah tetap, label Tantangan di l7 & l8.
 *  2. Lampu: angkanya muat, tidak sama dengan banyaknya lampu, dan (kecuali
 *     soal pertama l2 & kunci brankas) berbeda kalau dibaca terbalik.
 *  3. Kunci yang diucapkan = kunci yang dipakai; l4 tidak lewat Z, l5 langkah
 *     kedua wajib lewat Z.
 *  4. Kartu: sepuluh, tidak kembar, memuat jawaban dan huruf dari arah terbalik.
 *  5. Tepat satu kunci yang benar; putaran lain tidak menghasilkan kata lain
 *     dari game ini maupun kata yang tidak pantas.
 *  6. l7: A jelas tersering dan pesannya tidak diawali A.
 *  7. Narasi tanpa digit, ≤ 70 karakter, dan tidak menyebut kata jawabannya.
 *
 * Kalau gagal: ubah soalnya — jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => JSON.stringify(path.resolve(f).replaceAll('\\', '/'));
const out = await build({
  stdin: {
    contents: `export { default as config } from ${spec('src/games/sd3/sandi-rahasia.ts')};\nexport * from ${spec('src/engine/core/cipher.ts')};\nexport { terbilang } from ${spec('src/games/numbers.ts')};`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'neutral',
  alias: { '@': path.resolve('src') },
  define: { 'import.meta.env.BASE_URL': '"/"' },
});
const M = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);

let problems = 0;
const fail = (where, msg) => {
  problems += 1;
  console.error(`✗ ${where}: ${msg}`);
};

/* ---------- hitungan sendiri ---------- */
const bin = (n, len) => {
  let s = '';
  for (let v = n; v > 0; v = (v - (v % 2)) / 2) s = String(v % 2) + s;
  return s.padStart(len, '0');
};
const AZ = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
const table = (k) => new Map(AZ.map((c, i) => [c, [...AZ.slice(k), ...AZ.slice(0, k)][i]]));
const enc = (text, keys) => [...text].map((c, i) => table(keys[i % keys.length]).get(c) ?? c).join('');
const dec = (text, keys) => enc(text, keys.map((k) => 26 - k));

// Kata yang tidak pantas, sengaja ditulis tergeser tiga supaya tidak terbaca.
const RUDE = ['DQMLQJ', 'EDEL', 'EDQJVDW', 'WDL', 'EHJR', 'JREORN', 'WRORO', 'VHWDQ', 'PDWL', 'EXQXK', 'SHUHN', 'NRQWRO', 'PHPHN', 'MDQFRN', 'VLDO'].map((w) => dec(w, [3]));
if (RUDE[3] !== 'TAI') fail('alat', 'daftar kata tidak terbaca');

const tasks = M.config.levels.flatMap((s) => s.flatMap((l) => l.data.steps.map((x) => x.task)));
const known = new Set(tasks.flatMap((t) => (t.plain ?? t.word ?? '').split(' ')).filter((w) => w.length > 2));

/** Putar sandinya ke semua kunci: hanya kunci yang benar yang boleh berarti. */
function lone(where, code, keys, plain) {
  let hits = 0;
  for (let d = 0; d < 26; d += 1) {
    const text = dec(code, keys.map((k) => (k + d) % 26));
    if (text === plain) hits += 1;
    else for (const w of text.split(' ')) if (known.has(w)) fail(where, `putaran +${d} juga berarti "${w}"`);
    const flat = text.replaceAll(' ', '');
    for (const w of RUDE) if (flat.includes(w)) fail(where, `putaran +${d} memunculkan kata yang tidak pantas`);
  }
  if (hits !== 1) fail(where, `${hits} kunci membuka "${plain}"`);
}

const KINDS = [['count', 'count'], ['light', 'light'], ['spell'], ['write', 'write'], ['read', 'read'], ['crib', 'read'], ['often', 'often'], ['write', 'read'], ['count', 'read', 'light']];
const HARD = [6, 7]; // l7 & l8 berlabel "Tantangan"
const VALUE = new Map(Array.from({ length: 32 }, (_, n) => [M.terbilang(n), n]));

if (M.config.levels.length !== 9) fail('config', `${M.config.levels.length} slot`);
let variants = 0;
M.config.levels.forEach((slot, si) => {
  if (slot.length !== 6) fail(`slot ${si + 1}`, `${slot.length} varian`);
  if (new Set(slot.map((l) => JSON.stringify(l.data))).size !== slot.length) fail(`slot ${si + 1}`, 'varian kembar');
  slot.forEach((lvl, vi) => {
    variants += 1;
    const at = `${lvl.id} v${vi}`;
    if (lvl.id !== `l${si + 1}`) fail(at, 'id level salah');
    if (lvl.data.steps.map((s) => s.task.kind).join() !== KINDS[si].join()) fail(at, `langkah ${lvl.data.steps.map((s) => s.task.kind)}`);
    if (!!lvl.data.challenge !== HARD.includes(si)) fail(at, 'label Tantangan salah');
    lvl.data.steps.forEach((st, k) => {
      const w = `${at} langkah ${k + 1}`;
      const t = st.task;
      const say = k === 0 ? lvl.narration : st.say;
      for (const text of [say, ...M.cipherLines(t)]) {
        if (!text) fail(w, 'tanpa kalimat');
        else if (/\d/.test(text)) fail(w, `narasi berangka "${text}"`);
        else if (text.length > 70) fail(w, `narasi ${text.length} karakter "${text}"`);
      }
      const spoken = say.toUpperCase().split(/[^A-Z]+/);
      for (const p of (t.plain ?? t.word ?? '').split(' ')) if (p && spoken.includes(p)) fail(w, `narasi menyebut "${p}"`);

      if (t.kind === 'count' || t.kind === 'light') {
        const len = si === 0 ? 4 : 5;
        const row = bin(t.n, len);
        if (t.lamps !== len || row.length !== len) fail(w, `${t.n} di ${t.lamps} lampu`);
        if (M.toLamps(t.n, len).map((b) => (b ? '1' : '0')).join('') !== row) fail(w, `lampu ${t.n} bukan ${row}`);
        if (M.weights(len).reduce((sum, v, i) => sum + (row[i] === '1' ? v : 0), 0) !== t.n) fail(w, 'nilai lampunya tidak berjumlah segitu');
        if ([...row].filter((c) => c === '1').length === t.n) fail(w, `${t.n} = banyaknya lampu`);
        const back = parseInt([...row].reverse().join(''), 2);
        const loose = (si === 1 && k === 0) || (si === 8 && k === 0);
        if (back === t.n && !loose) fail(w, `${t.n} sama saja dibaca terbalik`);
        if (!!t.bare !== (si === 8)) fail(w, 'nilai lampu tersembunyi di tempat yang salah');
        if (t.kind === 'count') {
          for (const [typed, want] of [[row, 'digits'], [String([...row].filter((c) => c === '1').length), 'lamps']]) if (M.countFault(t, typed) !== want) fail(w, `"${typed}" dinilai ${M.countFault(t, typed)}`);
        }
        const m = /jumlahnya (.+)\.$/.exec(say);
        if (si === 1 && VALUE.get(m?.[1]) !== t.n) fail(w, `"${say}" bukan ${t.n}`);
        if (t.word && VALUE.get(t.word.toLowerCase()) !== t.n) fail(w, `"${t.word}" bukan ${t.n}`);
      } else if (t.kind === 'spell') {
        if (t.word.length !== 4) fail(w, `"${t.word}" bukan empat huruf`);
        for (const c of t.word) if (M.numberOf(c) !== AZ.indexOf(c) + 1 || bin(AZ.indexOf(c) + 1, 5).length !== 5) fail(w, `huruf ${c}`);
      } else if (t.kind === 'write' || t.kind === 'read') {
        const code = enc(t.plain, t.keys);
        const [from, right] = t.kind === 'write' ? [t.plain, code] : [code, t.plain];
        if (M.given(t) !== from || M.answer(t) !== right) fail(w, `"${from}" → "${right}", engine "${M.given(t)}" → "${M.answer(t)}"`);
        const wrong = t.kind === 'write' ? dec(from, t.keys) : enc(from, t.keys);
        if (wrong === right || M.backwards(t) !== wrong) fail(w, 'arah terbalik tidak dikenali');
        if (t.cards.length !== 10 || new Set(t.cards).size !== 10 || [...t.cards].sort().join() !== t.cards.join()) fail(w, `kartu ${t.cards}`);
        for (const c of right) if (!t.cards.includes(c)) fail(w, `kartu ${c} tidak ada`);
        const trap = [...new Set(wrong)].filter((c) => t.cards.includes(c)).length;
        if (trap < 3) fail(w, `cuma ${trap} kartu arah terbalik`);
        const over = [...t.plain].some((c, i) => AZ.indexOf(c) + t.keys[i % t.keys.length] > 25);
        if (si === 3 && over) fail(w, 'lewat Z di l4');
        if (si === 4 && over !== (k === 1)) fail(w, 'lewat Z di langkah yang salah');
        const m = /[Kk]uncinya (.+)\.$/.exec(say);
        if ((si === 3 || si === 4) && VALUE.get(m?.[1]) !== t.keys[0]) fail(w, `"${say}" bukan kunci ${t.keys[0]}`);
        if (si === 7 ? [...t.keys].sort().join() !== '1,2,3' : t.keys.length !== 1) fail(w, `kunci ${t.keys}`);
        const prev = lvl.data.steps[k - 1]?.task;
        if (si === 5 && !(t.found && prev.key === t.keys[0])) fail(w, 'kuncinya bukan yang tadi ditemukan');
        if (si === 8 && prev.n !== t.keys[0]) fail(w, 'kuncinya bukan yang di lampu');
        lone(w, code, t.keys, t.plain);
      } else if (t.kind === 'crib' || t.kind === 'often') {
        const code = enc(t.plain, [t.key]);
        if (M.shiftText(t.plain, t.key) !== code) fail(w, 'sandinya salah');
        lone(w, code, [t.key], t.plain);
        if (t.kind === 'crib') {
          if (M.keyFault(t, 26 - t.key) !== 'keyBack' || M.keyFault(t, t.key + 1) !== 'keyNear') fail(w, 'salah khas tidak dikenali');
        } else {
          const n = Object.entries([...code].reduce((o, c) => (c === ' ' ? o : { ...o, [c]: (o[c] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
          if (n[0][0] !== table(t.key).get('A') || n[0][1] < n[1][1] + 2) fail(w, `tersering ${n[0]} lalu ${n[1]}`);
          if (t.plain[0] === 'A') fail(w, 'diawali A');
          if (M.keyFault(t, AZ.indexOf(code[0])) !== 'oftenFirst') fail(w, 'jebakan huruf pertama tidak dikenali');
        }
      } else fail(w, `jenis tak dikenal ${t.kind}`);
    });
    if (si === 8 && lvl.data.steps[1].task.plain !== lvl.data.steps[2].task.word) fail(at, 'pesan brankas berbeda');
  });
});

if (problems) {
  console.error(`\n${problems} masalah di Sandi Rahasia.`);
  process.exit(1);
}
console.log(`Sandi Rahasia: ${variants} varian sah.`);
