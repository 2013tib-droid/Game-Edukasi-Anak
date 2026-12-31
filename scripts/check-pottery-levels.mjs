/**
 * Validate every level of the `pottery` template (Bengkel Gerabah).
 *
 *     node scripts/check-pottery-levels.mjs
 *
 * Membundel config ASLI dan aturan tanah liat di `src/engine/core/pottery.ts`
 * (fungsi yang persis dipakai layar). Acaknya berbenih tetap.
 *  1. Bentuk contoh & gumpalan di dalam batas, tekukannya ≤ MAX_BEND (lebih
 *     dari itu `settle()` tak akan pernah mengizinkannya dibuat).
 *  2. Gumpalan belum mirip contohnya (≤ 0,87), jadi garisnya tak langsung
 *     berkilau sebelum anak berbuat apa pun.
 *  3. Jari yang menyusuri garis (goyang ±4 satuan) mencapai MATCH ≤ 25 detik.
 *  4. 500 tekanan acak: nol NaN, nol di luar batas, tak pernah bergerigi.
 *  5. Dasar vas ditahan 10 detik tidak menggeser lehernya.
 *  6. Jari diam di tengah badan tidak mengubah bentuk.
 *  7. Langkah urut, rak hanya di slot terakhir, lima glasir sah & unik,
 *     5 varian per slot, narasi ≤ 70 karakter tanpa angka.
 *
 * Kalau gagal: ubah bentuknya — jangan longgarkan pemeriksaan ini. Ukuran
 * tombol tidak diperiksa di sini (Node tak bisa mengukur layar).
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => path.resolve(f).replaceAll('\\', '/');
const out = await build({
  stdin: {
    contents:
      `export { default as config } from ${JSON.stringify(spec('src/games/sd2/bengkel-gerabah.ts'))};\n` +
      `export * from ${JSON.stringify(spec('src/engine/core/pottery.ts'))};`,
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
const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const FRAME = 1 / 60;
const LAST = M.RINGS - 1;
const inRange = (r) => r.length === M.RINGS && r.every((v) => v >= M.R_MIN && v <= M.R_MAX);

/* ---------- bentuk ---------- */
for (const [id, l] of Object.entries(M.LUMPS)) {
  const r = M.profile(l.p);
  if (!inRange(r)) fail(`gumpalan ${id}`, 'di luar batas');
  if (M.maxBend(r) > M.MAX_BEND) fail(`gumpalan ${id}`, `tekukan ${M.maxBend(r).toFixed(2)}`);
}
const lump = M.profile(M.LUMPS.contoh.p);
let slowest = 0;
for (const [id, s] of Object.entries(M.POT_SHAPES)) {
  const goal = M.profile(s.p);
  if (!inRange(goal)) fail(id, 'di luar batas');
  if (s.h < 30 || s.h > M.H_MAX) fail(id, `tinggi ${s.h}`);
  if (M.maxBend(goal) > M.MAX_BEND) fail(id, `tekukan ${M.maxBend(goal).toFixed(2)} > ${M.MAX_BEND}`);
  const start = M.similarity(lump, goal);
  if (start > 0.87) fail(id, `gumpalan sudah mirip ${start.toFixed(2)}`);
  for (const pass of [4, 8]) {
    for (let seed = 1; seed <= 20; seed += 1) {
      const rand = rng(seed);
      let r = [...lump];
      let off = 0;
      let next = 0;
      let hit = null;
      for (let f = 0; f < 25 * 60; f += 1) {
        const t = f * FRAME;
        const p = (t / pass) % 2;
        const ring = (p < 1 ? p : 2 - p) * LAST;
        if (t >= next) {
          off = (rand() * 2 - 1) * 4;
          next = t + 0.35;
        }
        r = M.press(r, ring, goal[Math.round(ring)] + off, FRAME);
        if (M.similarity(r, goal) >= M.MATCH) {
          hit = t;
          break;
        }
      }
      if (hit === null) fail(id, `jari menyusuri garis (${pass} dtk, benih ${seed}) tak mencapai ${M.MATCH} dalam 25 detik`);
      else slowest = Math.max(slowest, hit);
    }
  }
}

/* ---------- jari ---------- */
{
  const rand = rng(7);
  let r = [...lump];
  let worst = 0;
  for (let k = 0; k < 500; k += 1) {
    const ring = rand() * LAST;
    const target = rand() * 90 - 10;
    const n = 5 + Math.floor(rand() * 60);
    for (let j = 0; j < n; j += 1) r = M.press(r, ring, target, FRAME * (0.5 + rand() * 4));
    if (!inRange(r)) fail(`tekanan acak ${k}`, 'NaN / di luar batas');
    worst = Math.max(worst, M.maxBend(r));
  }
  if (worst > M.MAX_BEND + 1e-6) fail('tekanan acak', `bergerigi (tekukan ${worst.toFixed(2)})`);
}
{
  const vas = M.profile(M.POT_SHAPES.vas.p);
  let r = [...vas];
  for (let j = 0; j < 600; j += 1) r = M.press(r, 2, vas[2], FRAME);
  const moved = Math.max(...r.slice(20).map((v, i) => Math.abs(v - vas[i + 20])));
  if (moved > 0.01) fail('vas', `leher bergeser ${moved.toFixed(2)} saat dasarnya ditahan`);
}
for (const [id, s] of Object.entries(M.POT_SHAPES)) {
  const shape = M.profile(s.p);
  // Di leher sempit pun jari yang diam di sumbu tak boleh meremas pot.
  for (const ring of [4, 12, 16, 24]) {
    if (shape[ring] <= 13) continue; // selebar jari: memang memegang dindingnya
    const g = M.gripAt(shape, 0, ring);
    let r = [...shape];
    for (let j = 0; j < 120; j += 1) r = M.press(r, ring, M.gripTarget(g, 0), FRAME);
    const moved = Math.max(...r.map((v, i) => Math.abs(v - shape[i])));
    if (moved > 1) fail(id, `jari diam di sumbu (cincin ${ring}) mengubah bentuk ${moved.toFixed(1)}`);
  }
}

/* ---------- level ---------- */
const ORDER = ['bentuk', 'warna', 'motif', 'bakar', 'rak'];
const line = (where, text) => {
  if (!text) return fail(where, 'kalimat kosong');
  if (/\d/.test(text)) fail(where, `narasi berangka "${text}"`);
  if (text.length > 70) fail(where, `narasi ${text.length} karakter "${text}"`);
};
let variants = 0;
M.config.levels.forEach((slot, at) => {
  if (!Array.isArray(slot) || slot.length !== 5) return fail(`slot ${at + 1}`, 'harus 5 varian');
  const lumps = new Set();
  slot.forEach((lv, v) => {
    variants += 1;
    const where = `${lv.id}#${v + 1}`;
    const d = lv.data;
    line(where, lv.narration);
    line(where, lv.cheer);
    if (d.fact) line(where, d.fact);
    if (d.shelf !== at) fail(where, `shelf ${d.shelf}, seharusnya ${at}`);
    if (d.colors.length !== 5 || new Set(d.colors).size !== 5) fail(where, 'glasir harus lima & unik');
    for (const c of d.colors) if (!M.GLAZES.includes(c) || /ungu|oranye/.test(c)) fail(where, `glasir ${c}`);
    const kinds = d.steps.map((s) => s.kind);
    if (kinds[0] !== 'bentuk') fail(where, 'langkah pertama bukan bentuk');
    kinds.forEach((k, i) => {
      if (i && ORDER.indexOf(k) <= ORDER.indexOf(kinds[i - 1])) fail(where, `urutan langkah ${kinds.join(' → ')}`);
      if (i) line(where, d.steps[i].say);
    });
    if (kinds.includes('rak') !== (at === M.config.levels.length - 1)) fail(where, 'rak hanya di slot terakhir');
    const first = d.steps[0];
    lumps.add(first.shape ?? first.lump);
    if (first.mode === 'contoh') {
      if (!lv.narration.includes(M.POT_SHAPES[first.shape].name)) fail(where, 'narasi tak menyebut bendanya');
      if (!d.customer) fail(where, 'level bercontoh tanpa pemesan');
    } else if (d.customer) fail(where, 'level bebas punya pemesan');
  });
  if (lumps.size !== 5) fail(`slot ${at + 1}`, 'varian kembar');
});

if (problems) {
  console.error(`\n${problems} masalah.`);
  process.exit(1);
}
console.log(`Bengkel Gerabah: ${variants} varian sah, bentuk contoh terlama ditiru ${slowest.toFixed(1)} detik.`);
