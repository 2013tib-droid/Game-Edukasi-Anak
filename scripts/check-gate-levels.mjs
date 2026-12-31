/**
 * Periksa semua varian template `logic-gate` (Gerbang Logika).
 *
 *     node scripts/check-gate-levels.mjs
 *
 * Membundel config ASLI dan `src/engine/core/gate.ts`, lalu menghitung siapa
 * yang boleh masuk dengan CARA LAIN: aturannya diubah jadi ekspresi JavaScript,
 * bukan lewat `gateResults()`. Dituntut:
 *  1. Mesin & hitungan ulang sepakat untuk SEMUA cara mengisi aturan.
 *  2. Aturan yang dianggap lulus memang senilai dengan yang diminta untuk semua
 *     kemungkinan bawaan, bukan cuma untuk pengunjung yang lewat.
 *  3. Pengunjung memuat semua kombinasi syarat; tak ada yang kembar.
 *  4. Peluang menebak asal ≤ 12% per level.
 *  5. DAN yang tertukar ATAU selalu gagal.
 *  6. Papan l2–l4 tidak menyebut "dan"/"atau"/"bukan", dan tiap barang di
 *     aturan disebut di papannya.
 *  7. l6: ada pengunjung yang membuktikan aturannya keliru, dan ada yang tidak.
 *  8. Petunjuk (`nearest`) selalu menunjuk aturan yang benar.
 *  9. Narasi ≤ 70 karakter tanpa angka; 9 slot × 6 varian; tak ada soal kembar.
 *
 * Kalau gagal: ubah soalnya, jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => JSON.stringify(path.resolve(f).replaceAll('\\', '/'));
const out = await build({
  stdin: {
    contents: `export { default as config } from ${spec('src/games/sd3/gerbang-logika.ts')};\nexport * from ${spec('src/engine/core/gate.ts')};`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'neutral',
  alias: { '@': path.resolve('src') },
});
const M = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);

let problems = 0;
const fail = (where, msg) => {
  problems += 1;
  console.error(`✗ ${where}: ${msg}`);
};
function line(where, text) {
  if (/\d/.test(text)) fail(where, `narasi berangka "${text}"`);
  if (text.length > 70) fail(where, `narasi ${text.length} karakter "${text}"`);
}

/** "(a dan !b) atau c" → fungsi, lewat ekspresi JavaScript. */
const cache = new Map();
function truth(text) {
  if (!cache.has(text)) {
    const js = text
      .replace(/\bdan\b/g, '&&')
      .replace(/\batau\b/g, '||')
      .replace(/[a-z]+/g, (w) => `h(${JSON.stringify(w)})`);
    cache.set(text, new Function('h', `return ${js}`));
  }
  const fn = cache.get(text);
  return (bag) => fn((w) => bag.includes(w));
}
const thingsIn = (text) => [...new Set(text.match(/[a-z]+/g).filter((w) => w !== 'dan' && w !== 'atau'))];
const bags = (list) => list.reduce((acc, x) => acc.flatMap((s) => [s, [...s, x]]), [[]]);
/** Isian anak ditulis jadi kalimat aturan. */
const written = (p) => (p.length === 5 ? `(${p.slice(0, 3).join(' ')}) ${p.slice(3).join(' ')}` : p.join(' '));
const swap = { dan: 'atau', atau: 'dan' };
/** Kata di papan untuk tiap barang. */
const NAME = { tiket: /tiket/i, anggota: /anggota/i, gelang: /gelang/i, helm: /helm/i, senter: /senter/i, kamera: /kamera/i, tas: /tas besar/i, makanan: /makanan/i, payung: /payung basah/i };

let variants = 0;
let rules = 0;
const seen = new Set();
if (M.config.levels.length !== 9) fail('config', `${M.config.levels.length} slot, harusnya 9`);
M.config.levels.forEach((pool, si) => {
  if (pool.length !== 6) fail(`slot ${si + 1}`, `${pool.length} varian, harusnya 6`);
  pool.forEach((lvl, vi) => {
    variants += 1;
    const where = `${lvl.id} v${vi + 1}`;
    line(where, lvl.narration);
    const key = JSON.stringify(lvl.data.steps.map((s) => s.goal));
    if (seen.has(lvl.id + key)) fail(where, 'soal kembar');
    seen.add(lvl.id + key);
    let chance = 1;
    lvl.data.steps.forEach((step, k) => {
      const w = `${where} langkah ${k + 1}`;
      const board = k > 0 ? (step.say ?? '') : lvl.narration;
      if (k > 0 && !step.say) fail(w, 'langkah tanpa kalimat');
      line(w, board);
      for (const text of M.gateLines(step)) line(w, text);

      const goal = truth(step.goal);
      const bag = step.people.map((p) => (p === '-' ? [] : p.split(' ')));
      const want = bag.map((b) => goal(b));
      if (M.wanted(step).join() !== want.join()) fail(w, 'mesin & hitungan ulang beda');
      const used = thingsIn(step.goal);
      const combos = new Set(bag.map((b) => used.map((u) => b.includes(u)).join()));
      if (combos.size !== 2 ** used.length) fail(w, `cuma ${combos.size} kombinasi`);
      if (new Set(bag.map((b) => [...b].sort().join())).size !== bag.length) fail(w, 'pengunjung kembar');
      if (step.kind === 'table' && step.people.length !== 4) fail(w, 'tabel harus empat baris');

      if (step.kind !== 'build') {
        chance *= 0.5 ** step.people.length;
        return;
      }
      if (!step.show) {
        for (const u of used) if (!NAME[u].test(board)) fail(w, `papannya tidak menyebut ${u}`);
        if (['l2', 'l3', 'l4'].includes(lvl.id) && /\b(dan|atau|bukan)\b/i.test(board)) fail(w, `papannya membocorkan kartu: "${board}"`);
      }
      const universe = bags([...new Set([...used, ...step.slots.flat().filter((c) => !(c in swap)).map((c) => c.replace('!', ''))])]);
      let pass = 0;
      const all = M.allPicks(step);
      for (const p of all) {
        rules += 1;
        const mine = truth(written(p));
        const right = bag.every((b, i) => mine(b) === want[i]);
        if (M.passes(step, p) !== right) fail(w, `${written(p)}: mesin & hitungan ulang beda`);
        if (right) {
          pass += 1;
          if (!universe.every((b) => mine(b) === goal(b))) fail(w, `"${written(p)}" lolos padahal tidak senilai`);
        }
        if (!M.passes(step, M.nearest(step, p))) fail(w, `petunjuk untuk "${written(p)}" keliru`);
      }
      step.solution.forEach((c, i) => {
        if (!(c in swap)) return;
        const wrong = step.solution.map((x, j) => (j === i ? swap[x] : x));
        if (M.passes(step, wrong)) fail(w, `${c} boleh ditukar`);
      });
      chance *= pass / all.length;
      if (step.given) {
        const n = M.results(step, step.given).filter((r, i) => r !== want[i]).length;
        if (n === 0 || n === bag.length) fail(w, `${n} dari ${bag.length} orang jadi bukti`);
      }
    });
    if (chance > 0.12) fail(where, `peluang tebak ${(100 * chance).toFixed(0)}%`);
  });
});

if (problems) {
  console.error(`\n${problems} masalah di Gerbang Logika.`);
  process.exit(1);
}
console.log(`Gerbang Logika: ${variants} varian sah (${rules} aturan dicoba).`);
