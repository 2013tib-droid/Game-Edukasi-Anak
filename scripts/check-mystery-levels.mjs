/**
 * Periksa semua level template `mystery-box` (Kotak Misteri).
 *
 *     node scripts/check-mystery-levels.mjs
 *
 * Membundel config ASLI dan aturan `src/engine/core/mystery.ts`, lalu
 * menghitung ULANG tiap soal dengan cara lain (mencoba semua isi 1–1.000),
 * jadi salah rumus di engine pun ketahuan. Dituntut:
 *  1. Tepat SATU isi kotak 1–1.000 yang membuat timbangan seimbang.
 *  2. `ops`: SEMUA urutan tindakan yang benar berujung di kotak sendirian tanpa
 *     mengubah jawabannya; selalu ada kartu pengecoh; tindakan yang "miring"
 *     memang membuat berat kedua sisi berbeda.
 *  3. `pair`: tiap balok kiri punya tepat satu pasangan di kanan.
 *  4. Empat kartu isi, tak kembar, cuma satu yang benar.
 *  5. Cerita: dua kalimat pengecoh yang jawabannya berbeda.
 *  6. Misi: tiap isi kotak satu angka (kode brankas).
 *  7. Bilangan ≤ 1.000 (Fase C), piring ≤ 5 benda, tulisan kartu ≤ 7 karakter.
 *  8. Narasi ≤ 70 karakter tanpa angka; 9 slot × 6 varian, tak ada soal kembar.
 *
 * Kalau gagal: ubah soalnya, jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => JSON.stringify(path.resolve(f).replaceAll('\\', '/'));
const out = await build({
  stdin: {
    contents: `export { default as config } from ${spec('src/games/sd3/kotak-misteri.ts')};\nexport * from ${spec('src/engine/core/mystery.ts')};`,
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

/** Berat satu sisi, dihitung sendiri (bukan lewat fungsi engine). */
function weigh(side, v, tag) {
  let boxes = side.boxes * v;
  if (tag && side.boxes) boxes = tag.op === 'sub' ? v - tag.n : v / tag.n;
  return side.weights.reduce((a, x) => a + x.v, boxes);
}
function answersOf(state) {
  const ok = [];
  for (let v = 1; v <= 1000; v += 1) {
    if (Math.abs(weigh(state.left, v, state.tag) - weigh(state.right, v)) < 1e-9) ok.push(v);
  }
  return ok;
}
function checkLine(where, text) {
  if (/\d/.test(text)) fail(where, `narasi berangka "${text}"`);
  if (text.length > 70) fail(where, `narasi ${text.length} karakter "${text}"`);
}

function walk(step, state, used, w) {
  const a = answersOf(state);
  if (a.length !== 1 || a[0] !== step.answer) fail(w, `sesudah ${used.length} tindakan jawabannya jadi ${a.slice(0, 3)}`);
  if (M.readyToFill(step, state)) return 1;
  let ends = 0;
  step.ops.forEach((op, i) => {
    if (used.includes(i)) return;
    const r = M.applyOp(state, op);
    if (r.kind === 'ok') ends += walk(step, r.next, [...used, i], w);
    if (r.kind === 'tilt') {
      const has = (s) => (op.kind === 'takeBox' ? s.boxes > 0 : M.totalOf(s.weights) >= op.n);
      const lost = op.kind === 'takeBox' ? step.answer : op.n;
      const l = weigh(state.left, step.answer) - (has(state.left) ? lost : 0);
      const rr = weigh(state.right, step.answer) - (has(state.right) ? lost : 0);
      if (l === rr) fail(w, `"${M.opText(op)}" disebut miring padahal seimbang`);
      if ((l > rr ? 'kiri' : 'kanan') !== r.heavier) fail(w, `"${M.opText(op)}" miring ke sisi yang salah`);
    }
  });
  if (!ends) fail(w, 'buntu');
  return ends;
}

let variants = 0;
const seen = new Set();
if (M.config.levels.length !== 9) fail('config', `${M.config.levels.length} slot, harusnya 9`);
M.config.levels.forEach((slot, si) => {
  const pool = Array.isArray(slot) ? slot : [slot];
  if (pool.length !== 6) fail(`slot ${si + 1}`, `${pool.length} varian, harusnya 6`);
  pool.forEach((lvl, vi) => {
    variants += 1;
    const where = `${lvl.id} v${vi + 1}`;
    checkLine(where, lvl.narration);
    const key = JSON.stringify(lvl.data);
    if (seen.has(key)) fail(where, 'soal kembar');
    seen.add(key);
    const { steps, vault } = lvl.data;
    if (vault && vault.length !== steps.length) fail(where, 'angka brankas tak sebanyak langkahnya');
    steps.forEach((step, k) => {
      const w = `${where} langkah ${k + 1}`;
      if (step.say) checkLine(w, step.say);
      const start = M.startOf(step);
      const nums = [...step.left.weights, ...step.right.weights].map((x) => x.v);
      for (const v of [...nums, ...(step.fill ?? []), step.answer]) if (!Number.isInteger(v) || v < 1 || v > 1000) fail(w, `bilangan ${v}`);
      for (const s of [step.left, step.right]) if (s.boxes + s.weights.length > 5) fail(w, 'piring > 5 benda');
      if (vault && step.answer > 9) fail(w, `kode ${step.answer} bukan satu angka`);
      if (step.mode === 'pair') {
        const a = answersOf(start);
        if (a.length !== 1 || a[0] !== step.answer) fail(w, `jawabannya ${a}`);
        for (const x of step.left.weights) {
          if (step.right.weights.filter((y) => y.v === x.v).length !== 1) fail(w, `balok ${x.v} tak punya tepat satu pasangan`);
        }
        return;
      }
      walk(step, start, [], w);
      if (step.fill.length !== 4 || new Set(step.fill).size !== 4) fail(w, `kartu isi ${step.fill}`);
      if (step.fill.filter((v) => v === step.answer).length !== 1) fail(w, 'jawabannya tak ada di kartu');
      if (step.mode === 'ops') {
        const texts = step.ops.map(M.opText);
        if (new Set(texts).size !== 4) fail(w, `kartu tindakan ${texts}`);
        for (const t of texts) if (t.length > 7) fail(w, `kartu "${t}" terlalu panjang`);
        const good = M.goodOps(step, start).length;
        if (good < 1 || good > 2) fail(w, `${good} kartu tindakan benar di awal`);
      }
      if (step.story) {
        if (step.story.wrong.length !== 2) fail(w, 'butuh dua kalimat pengecoh');
        const texts = [start, ...step.story.wrong].map((e) => JSON.stringify(M.equationTokens(e, step.symbol)));
        if (new Set(texts).size !== 3) fail(w, 'kalimat kembar');
        for (const e of step.story.wrong) if (answersOf(e).includes(step.answer)) fail(w, 'kalimat pengecoh ternyata benar');
      }
    });
  });
});

if (problems) {
  console.error(`\n${problems} masalah di Kotak Misteri.`);
  process.exit(1);
}
console.log(`Kotak Misteri: ${variants} varian sah.`);
