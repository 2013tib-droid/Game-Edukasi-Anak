/**
 * Periksa semua varian template `robot-depot` (Robot Gudang).
 *
 *     node scripts/check-depot-levels.mjs
 *
 * Membundel config ASLI dan `src/engine/core/depot.ts`, lalu menghitung hasil
 * yang diminta dengan CARA LAIN (langsung dari isi peti, bukan `wanted()`), dan
 * mencoba SEMUA cara mengisi baris kosong. Dituntut:
 *  1. Program contoh menaruh tiap peti, mengisi tiap truk, dan menunjukkan
 *     angka yang benar di ketiga kiriman.
 *  2. Tiap program lain yang dianggap lulus memang hasilnya benar, dan yang
 *     dianggap gagal memang ada yang salah.
 *  3. Peluang menebak asal ≤ 12%.
 *  4. Selain l5 & l6: ada program LENGKAP yang lulus kiriman pertama tapi gagal
 *     di kiriman lain. Tanpa itu, soalnya tinggal mencocokkan kartu.
 *  5. l5: tepat satu peti salah tempat di kiriman pertama.
 *  6. Petunjuk (`nearest`) selalu menunjuk program yang benar.
 *  7. Narasi & kalimat mesin ≤ 70 karakter tanpa angka; 9 slot × 6 varian;
 *     tak ada soal kembar; kartu tak kembar.
 *
 * Kalau gagal: ubah soalnya, jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => JSON.stringify(path.resolve(f).replaceAll('\\', '/'));
const out = await build({
  stdin: {
    contents: `export { default as config } from ${spec('src/games/sd3/robot-gudang.ts')};\nexport * from ${spec('src/engine/core/depot.ts')};`,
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

/** Sifat peti dibaca ulang dari tulisannya: huruf, huruf besar, tanda seru, berat. */
function has(token, cond) {
  const v = cond.split(':')[1];
  if (cond === 'lain') return true;
  if (v === 'besar') return /^[A-Z]/.test(token);
  if (v === 'kecil') return /^[a-z]/.test(token);
  if (v === 'pecah') return token.includes('!');
  return token[0].toLowerCase() === v[0];
}

/** Benarkah hasil akhir di gudang? Dihitung dari tulisan petinya. */
function correct(goal, batch, frame) {
  const tokens = batch.split(' ');
  const loads = [];
  let n = 0;
  let kg = 0;
  for (const [i, t] of tokens.entries()) {
    const to = goal.sort.find((r) => has(t, r.when)).to;
    if (frame.spots[i].at !== to) return false;
    if (goal.stamp && !frame.stamped[i]) return false;
    if (goal.load && to === 'truk') {
      n += 1;
      kg += Number(t.split(':')[1] ?? 0);
      if ((goal.load.by === 'kg' ? kg : n) >= goal.load.n) {
        loads.push(n);
        n = 0;
        kg = 0;
      }
    }
  }
  if (goal.load && loads.join() !== frame.gone.join()) return false;
  return !goal.tally || frame.count === tokens.filter((t) => has(t, goal.tally)).length;
}

let variants = 0;
let programs = 0;
const seen = new Set();
if (M.config.levels.length !== 9) fail('config', `${M.config.levels.length} slot, harusnya 9`);
M.config.levels.forEach((pool, si) => {
  if (pool.length !== 6) fail(`slot ${si + 1}`, `${pool.length} varian, harusnya 6`);
  pool.forEach((lvl, vi) => {
    variants += 1;
    const where = `${lvl.id} v${vi + 1}`;
    line(where, lvl.narration);
    const key = JSON.stringify(lvl.data);
    if (seen.has(key)) fail(where, 'soal kembar');
    seen.add(key);
    lvl.data.steps.forEach((step, k) => {
      const w = `${where} langkah ${k + 1}`;
      if (k > 0) line(w, step.say ?? '');
      for (const text of M.depotLines(step)) line(w, text);
      if (step.batches.length !== 3) fail(w, 'harus tiga kiriman');
      for (const s of step.slots) {
        const texts = s.options.map(M.cardText);
        if (new Set(texts).size !== texts.length) fail(w, `kartu kembar ${texts}`);
      }
      const crates = step.batches.map(M.parseCrates);
      let pass = 0;
      let trap = 0;
      const all = M.allPicks(step);
      for (const p of all) {
        programs += 1;
        const runs = crates.map((c) => M.runDepot(step, p, c));
        runs.forEach((r, b) => {
          const last = r.frames[r.frames.length - 1] ?? M.startFrame(crates[b]);
          const right = correct(step.goal, step.batches[b], last);
          // Mengambil dari ban kosong / tangan kosong = program macet, walau petinya sudah beres.
          const stuck = r.fault === 'kosong' || r.fault === 'tangan';
          if (!stuck && right !== (r.fault === null)) fail(w, `${p} kiriman ${b + 1}: mesin bilang ${r.fault}, hitungan ulang ${right}`);
        });
        const ok = runs.every((r) => r.fault === null);
        if (ok) pass += 1;
        const full = step.slots.every((s, i) => s.optional || p[i] !== null);
        if (!ok && full && runs[0].fault === null) trap += 1;
        if (!M.passes(step, M.nearest(step, p))) fail(w, `petunjuk untuk ${p} menunjuk program yang salah`);
      }
      if (!M.passes(step, step.solution)) fail(w, 'program contoh gagal');
      if (pass / all.length > 0.12) fail(w, `peluang tebak ${((100 * pass) / all.length).toFixed(0)}%`);
      if (!['l5', 'l6'].includes(lvl.id) && !trap) fail(w, 'tak ada program yang cuma cocok untuk kiriman pertama');
      if (step.guess) {
        const r = M.runDepot(step, step.given, crates[0]);
        if (r.bad.length !== 1 || r.fault !== 'salah') fail(w, `${r.bad.length} peti salah tempat, harusnya satu`);
      }
    });
  });
});

if (problems) {
  console.error(`\n${problems} masalah di Robot Gudang.`);
  process.exit(1);
}
console.log(`Robot Gudang: ${variants} varian sah (${programs} program dicoba).`);
