/**
 * Periksa semua varian template `ratio-mix` (Racik Rasa).
 *
 *     node scripts/check-ratio-levels.mjs
 *
 * Membundel config ASLI dan `src/engine/core/ratio.ts`, lalu menghitung ulang
 * jawabannya dengan cara LAIN (pembagian biasa, bukan fungsi engine-nya):
 *  1. 9 slot × 6 varian; takaran & rasio bilangan bulat positif, ≤ 21 takar.
 *  2. Kartu: tepat satu benar, tidak kembar, pengecohnya tidak senilai.
 *  3. Pengecoh khas selalu ikut: terbalik & bagian-per-seluruhnya (baca),
 *     "sama-sama ditambah" (rasa sama), teko yang sirup/airnya lebih banyak
 *     bukan jawabannya (bandingkan), penyebut ikut dikali (pecahan).
 *  4. Racikan yang harus dibetulkan memang keliru dan cukup ditambah SATU bahan.
 *  5. Racikan senilai persis sewarna; yang lebih manis beda warnanya.
 *  6. Narasi tanpa digit, ≤ 70 karakter.
 *
 * Kalau gagal: ubah soalnya — jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => path.resolve(f).replaceAll('\\', '/');
const out = await build({
  stdin: {
    contents:
      `export { default as config } from ${JSON.stringify(spec('src/games/sd3/racik-rasa.ts'))};\n` +
      `export * from ${JSON.stringify(spec('src/engine/core/ratio.ts'))};`,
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
const near = (a, b) => Math.abs(a - b) < 1e-9;
const sum = (m) => m.sirup + m.air + (m.susu ?? 0);
const share = (m) => m.sirup / sum(m);
const equal = (a, b) => near(share(a), share(b)) && near(a.air / sum(a), b.air / sum(b));

const KINDS = ['read', 'pour', 'pour', 'same', 'unit', 'pour', 'fraction', 'split', 'pour'];
if (M.config.levels.length !== KINDS.length) fail('config', `${M.config.levels.length} slot`);

function checkMix(w, m, max = 24) {
  for (const v of Object.values(m)) if (!Number.isInteger(v) || v < 1) fail(w, `takaran ${JSON.stringify(m)}`);
  if (sum(m) > max) fail(w, `${sum(m)} takar`);
}
function one(w, list, isRight, name) {
  if (new Set(list.map(name)).size !== list.length) fail(w, `kartu kembar ${list.map(name)}`);
  if (list.length !== 3) fail(w, `${list.length} kartu`);
  if (list.filter(isRight).length !== 1) fail(w, `${list.filter(isRight).length} kartu benar dari ${list.map(name)}`);
}

let variants = 0;
M.config.levels.forEach((slot, si) => {
  if (slot.length !== 6) fail(`slot ${si + 1}`, `${slot.length} varian`);
  if (new Set(slot.map((l) => JSON.stringify(l.data))).size !== slot.length) fail(`slot ${si + 1}`, 'varian kembar');
  slot.forEach((lvl, vi) => {
    variants += 1;
    const at = `${lvl.id} v${vi}`;
    if (lvl.id !== `l${si + 1}`) fail(at, 'id level salah');
    if (lvl.data.steps[0].task.kind !== KINDS[si]) fail(at, `jenis ${lvl.data.steps[0].task.kind}`);
    lvl.data.steps.forEach((st, k) => {
      const w = `${at} langkah ${k + 1}`;
      const t = st.task;
      for (const text of [k === 0 ? lvl.narration : st.say, t.question].filter((x, i) => i === 0 || x)) {
        if (!text) fail(w, 'tanpa kalimat');
        else if (/\d/.test(text)) fail(w, `narasi berangka "${text}"`);
        else if (text.length > 70) fail(w, `narasi ${text.length} karakter "${text}"`);
      }
      if (!M.DRINKS[st.drink]) fail(w, `minuman ${st.drink}`);
      if (t.kind === 'read') {
        checkMix(w, t.mix, 8);
        const v = t.from === 'sirup' ? t.mix.sirup / t.mix.air : t.mix.air / t.mix.sirup;
        one(w, t.choices, ([a, b]) => near(a / b, v), String);
        if (!t.choices.some(([a, b]) => near(b / a, v))) fail(w, 'tanpa pengecoh terbalik');
        if (!t.choices.some(([, b]) => b === sum(t.mix))) fail(w, 'tanpa pengecoh bagian-per-seluruhnya');
      } else if (t.kind === 'pour') {
        checkMix(w, t.recipe);
        const n = t.goal === 'gelas' ? t.glasses : 1;
        if (t.goal === 'gelas') {
          if (!(n >= 2 && n <= 4)) fail(w, `${n} gelas`);
          const right = Object.fromEntries(Object.entries(t.recipe).map(([p, v]) => [p, v * n]));
          checkMix(w, right, 18);
          if (M.taste(t, right) !== 'pas') fail(w, 'takaran tepat ditolak');
          if (M.taste(t, t.recipe) !== 'few') fail(w, 'satu gelas saja diterima');
          // Kesalahan khas: hanya sirup yang dikali.
          if (M.taste(t, { ...t.recipe, sirup: t.recipe.sirup * n }) === 'pas') fail(w, 'hanya sirup dikali diterima');
        }
        if (t.start) {
          checkMix(w, t.start);
          if (equal(t.start, t.recipe)) fail(w, 'racikan awal sudah benar');
          let fixes = 0;
          for (let add = 1; add <= 6; add += 1)
            for (const p of ['sirup', 'air']) if (equal({ ...t.start, [p]: t.start[p] + add }, t.recipe)) fixes += 1;
          if (fixes !== 1) fail(w, `${fixes} cara membetulkan dengan satu bahan`);
          const said = /terlalu manis/.test(k === 0 ? lvl.narration : st.say);
          if (said !== share(t.start) > share(t.recipe)) fail(w, 'kalimat manis/kurang manis terbalik');
        }
        const goal = M.goalMix(t);
        if (!equal(goal, t.recipe) || sum(goal) >= M.jugCap(t)) fail(w, 'tujuan petunjuk tidak pas / teko tak muat');
      } else if (t.kind === 'same') {
        for (const m of [t.sample, ...t.choices]) checkMix(w, m);
        one(w, t.choices, (m) => equal(m, t.sample), (m) => `${m.sirup}:${m.air}`);
        if (!t.choices.some((m) => !equal(m, t.sample) && m.sirup - t.sample.sirup === m.air - t.sample.air)) fail(w, 'tanpa pengecoh "sama-sama ditambah"');
        const right = t.choices.find((m) => equal(m, t.sample));
        if (M.mixColor(st.drink, right) !== M.mixColor(st.drink, t.sample)) fail(w, 'senilai tapi beda warna');
        for (const m of t.choices) if (m !== right && M.mixColor(st.drink, m) === M.mixColor(st.drink, t.sample)) fail(w, 'pengecoh sewarna contoh');
      } else if (t.kind === 'unit') {
        checkMix(w, t.mix);
        one(w, t.choices, (c) => c * t.mix.sirup === t.mix.air, String);
      } else if (t.kind === 'compare') {
        checkMix(w, t.a);
        checkMix(w, t.b);
        const d = share(t.a) - share(t.b);
        const ans = near(d, 0) ? 'sama' : d > 0 === (t.ask === 'manis') ? 'a' : 'b';
        if (M.compareAnswer(t) !== ans) fail(w, `jawaban ${M.compareAnswer(t)}, seharusnya ${ans}`);
        const more = t.ask === 'manis' ? t.a.sirup - t.b.sirup : t.a.air - t.b.air;
        if (ans !== 'sama' && more > 0 === (ans === 'a')) fail(w, 'terjawab hanya dengan melihat yang lebih banyak');
      } else if (t.kind === 'fraction') {
        const v = (t.part.n / t.part.d) * t.jugs;
        if (!(v < 1)) fail(w, `${v} liter tidak muat`);
        one(w, t.choices, (c) => near(c.n / c.d, v), (c) => `${c.n}/${c.d}`);
        if (!t.choices.some((c) => c.n === t.part.n * t.jugs && c.d === t.part.d * t.jugs)) fail(w, 'tanpa pengecoh penyebut ikut dikali');
      } else if (t.kind === 'split') {
        checkMix(w, t.recipe);
        const hits = [];
        for (let n = 1; n < t.total; n += 1) if (equal({ sirup: n, air: t.total - n }, t.recipe)) hits.push(n);
        if (hits.length !== 1 || hits[0] !== M.splitAnswer(t)) fail(w, `batas benar ${hits}`);
        if (hits[0] === Math.floor(t.total / 2)) fail(w, 'batas awal sudah benar');
        if (t.total > 21) fail(w, `${t.total} takar`);
      } else fail(w, `jenis tak dikenal ${t.kind}`);
    });
  });
});

if (problems) {
  console.error(`\n${problems} masalah di Racik Rasa.`);
  process.exit(1);
}
console.log(`Racik Rasa: ${variants} varian sah.`);
