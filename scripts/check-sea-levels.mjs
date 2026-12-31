/**
 * Periksa semua varian template `sea-chart` (Kapal Penjelajah).
 *
 *     node scripts/check-sea-levels.mjs
 *
 * Membundel config ASLI dan `src/engine/core/sea.ts`, lalu menghitung ulang
 * jawabannya dengan cara LAIN (menjelajah peta petak demi petak, membaca angka
 * dari narasinya), bukan memakai fungsi engine-nya:
 *  1. 9 slot × 6 varian; semua titik di dalam peta, tidak ada benda di tujuan.
 *  2. Titik bersoal tidak pernah tetap benar kalau tertukar / tandanya hilang.
 *  3. Geser: narasinya, dibaca ulang jadi langkah, memang sampai di tujuan.
 *  4. Cermin: jarak ke garisnya sama, dan garis yang lain memberi titik lain.
 *  5. Karang: siku-siku yang satu lolos, yang lain kandas; soal dua titik belok
 *     tidak bisa diselesaikan dengan satu.
 *  6. Kait selalu melewati nol; jarak punya pengecoh "tanpa tanda".
 *  7. Narasi tanpa digit, ≤ 70 karakter.
 *
 * Kalau gagal: ubah soalnya — jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => JSON.stringify(path.resolve(f).replaceAll('\\', '/'));
const out = await build({
  stdin: {
    contents: `export { default as config } from ${spec('src/games/sd3/kapal-penjelajah.ts')};\nexport * from ${spec('src/engine/core/sea.ts')};\nexport { terbilang } from ${spec('src/games/numbers.ts')};`,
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
const eq = (a, b) => a[0] === b[0] && a[1] === b[1];
const LIMIT = { petak: [1, 6], satu: [0, 6], empat: [-4, 4] };
const inMap = (g, p) => p.every((v) => Number.isInteger(v) && v >= LIMIT[g][0] && v <= LIMIT[g][1]);

/** Bilangan dari kata-katanya: "negatif empat puluh" → −40. */
const WORDS = new Map();
for (let n = 0; n <= 60; n += 1) {
  WORDS.set(M.terbilang(n), n);
  if (n) WORDS.set(`negatif ${M.terbilang(n)}`, -n);
}
const N = [...WORDS.keys()].sort((a, b) => b.length - a.length).join('|');
const val = (w) => WORDS.get(w);

/**
 * Berlayar menurut aturan permainan dengan penjelajahan melebar: keadaan =
 * (letak, arah), biaya = banyaknya belokan. Hasilnya belokan paling sedikit.
 */
function fewestTurns(t) {
  const blocked = (p) => !inMap('empat', p) || t.reefs.some((r) => eq(r, p));
  const best = new Map();
  let front = [[1, 0], [-1, 0], [0, 1], [0, -1]].map((d) => [t.start, d]);
  for (let turns = 0; turns < 6; turns += 1) {
    const next = [];
    for (const [from, d] of front) {
      let p = [from[0] + d[0], from[1] + d[1]];
      while (!blocked(p)) {
        if (eq(p, t.goal)) return turns;
        const key = `${p}|${d}`;
        if (!best.has(key)) {
          best.set(key, turns);
          next.push([p, [d[1], d[0]]], [p, [-d[1], -d[0]]]);
        }
        p = [p[0] + d[0], p[1] + d[1]];
      }
    }
    front = next;
  }
  return Infinity;
}

const KINDS = [
  ['place', 'place'],
  ['write', 'write'],
  ['place', 'place', 'write'],
  ['dive', 'dive'],
  ['order', 'gap'],
  ['place', 'place', 'write'],
  ['place', 'write'],
  ['route', 'route'],
  ['place', 'route', 'dive'],
];
const GRID = ['petak', 'petak', 'satu', null, null, 'empat', 'empat', null, 'empat'];
const HARD = [5, 6, 7]; // l6–l8 berlabel "Tantangan"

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
      for (const text of [say, ...M.seaLines(t)]) {
        if (!text) fail(w, 'tanpa kalimat');
        else if (/\d/.test(text)) fail(w, `narasi berangka "${text}"`);
        else if (text.length > 70) fail(w, `narasi ${text.length} karakter "${text}"`);
      }
      if (t.kind === 'place' || t.kind === 'write') {
        if (t.grid !== GRID[si]) fail(w, `peta ${t.grid}`);
        const g = t.target;
        if (!inMap(t.grid, g)) fail(w, `tujuan ${g} di luar peta`);
        if (eq(g, [g[1], g[0]])) fail(w, `${g} tetap benar walau tertukar`);
        const visible = t.kind === 'write' && !t.shift && !t.mirror;
        for (const m of t.marks) {
          if (!inMap(t.grid, m.at)) fail(w, `${m.id} di luar peta`);
          if (eq(m.at, g) !== visible) fail(w, `${m.id} di ${m.at}, tujuan ${g}`);
        }
        if (t.kind === 'place' && eq(t.start, g)) fail(w, 'kapal sudah di tujuan');
        // Kalimat yang menyebut titik harus menyebut titik yang benar.
        const petak = new RegExp(`petak ([A-F]) (${N})\\.`).exec(say);
        if (petak && !eq([petak[1].charCodeAt(0) - 64, val(petak[2])], g)) fail(w, `"${say}" bukan ${g}`);
        const point = new RegExp(`mendatar (${N}), tegak (${N})\\.`).exec(say);
        if (point && !eq([val(point[1]), val(point[2])], g)) fail(w, `"${say}" bukan ${g}`);
        if (!t.mirror && t.kind === 'place' && !petak && !point && !say.includes('kartu')) fail(w, 'tujuannya tidak disebut');
        if (t.shift) {
          const m = new RegExp(`(${N}) petak ke (kanan|kiri), (${N}) petak ke (atas|bawah)`).exec(say);
          const p = m && [t.shift.from[0] + val(m[1]) * (m[2] === 'kanan' ? 1 : -1), t.shift.from[1] + val(m[3]) * (m[4] === 'atas' ? 1 : -1)];
          if (!p || !eq(p, g)) fail(w, `"${say}" sampai di ${p}, bukan ${g}`);
        }
        if (t.mirror) {
          const f = t.mirror.from;
          const i = t.mirror.axis === 'tegak' ? 0 : 1;
          if (f[i] === 0 || f[i] + g[i] !== 0 || f[1 - i] !== g[1 - i]) fail(w, `${g} bukan kembaran ${f}`);
          if (eq(g, i ? [-f[0], f[1]] : [f[0], -f[1]])) fail(w, 'garis yang salah pun benar');
          if (!say.includes(i ? 'garis mendatar' : 'garis tegak')) fail(w, `"${say}" menyebut garis lain`);
          if (!eq(t.marks[0].at, f)) fail(w, 'pelampungnya tidak di titik asal');
        }
        // Tiap kesalahan khas dikenali, dan titik yang benar tidak pernah disalahkan namanya.
        const swapped = [g[1], g[0]];
        if (!t.mirror && !t.shift && inMap(t.grid, swapped) && !/^swap/.test(M.pointFault(t, swapped)) ) fail(w, 'tertukar tidak dikenali');
      } else if (t.kind === 'route') {
        for (const p of [t.start, t.goal, ...t.reefs]) if (!inMap('empat', p)) fail(w, `${p} di luar peta`);
        if (new Set([t.start, t.goal, ...t.reefs].map(String)).size !== t.reefs.length + 2) fail(w, 'karang bertumpuk');
        const n = fewestTurns(t);
        if (n !== t.turns) fail(w, `butuh ${n} titik belok, bukan ${t.turns}`);
        const sols = M.solutions(t);
        if (!sols.length) fail(w, 'tidak ada jawaban');
        for (const s of sols) if (M.sail(t, s).fault) fail(w, `jawaban ${s} kandas`);
        if (t.turns === 1) {
          if (sols.length !== 1) fail(w, `${sols.length} jawaban`);
          const [good] = sols[0];
          const other = eq(good, [t.start[0], t.goal[1]]) ? [t.goal[0], t.start[1]] : [t.start[0], t.goal[1]];
          if (M.sail(t, [other]).fault !== 'reef') fail(w, 'siku-siku yang satunya tidak kena karang');
        }
      } else if (t.kind === 'dive') {
        const m = new RegExp(t.by ? `^Kait ada di (${N}) meter\\. (Turunkan|Naikkan) (${N}) meter\\.$` : `^Bawa kapal selam ke (${N}) meter\\.$`).exec(say);
        const goal = !m ? NaN : t.by ? val(m[1]) + val(m[3]) * (m[2] === 'Naikkan' ? 1 : -1) : val(m[1]);
        if (goal !== t.target) fail(w, `"${say}" berarti ${goal}, bukan ${t.target}`);
        for (const v of [t.start, t.target]) if (v % 10 !== 0 || v > 30 || v < -60) fail(w, `${v} meter di luar skala`);
        if (t.by && !(t.start > 0 !== t.target > 0 && t.target !== 0)) fail(w, 'tidak melewati nol');
        if (!!t.chest !== (si === 8)) fail(w, 'peti salah tempat');
      } else if (t.kind === 'order') {
        const deep = [...t.levels].sort((a, b) => a - b);
        const noSign = [...t.levels].sort((a, b) => Math.abs(a) - Math.abs(b));
        if (new Set(t.levels).size !== 3 || deep.join() === noSign.join()) fail(w, `urutan ${t.levels} benar tanpa melihat tanda`);
        if (t.levels.some((v) => v > 30 || v < -60)) fail(w, 'di luar skala');
        if (Math.min(...deep.slice(1).map((v, i) => v - deep[i])) < 10) fail(w, 'dua kedalaman terlalu rapat');
      } else if (t.kind === 'gap') {
        let steps = 0;
        for (let v = t.bottom; v < t.top; v += 1) steps += 1;
        if (t.choices.filter((c) => c === steps).length !== 1) fail(w, `kartu ${t.choices}, jaraknya ${steps}`);
        if (new Set(t.choices).size !== 3) fail(w, 'kartu kembar');
        if (!t.choices.includes(Math.abs(Math.abs(t.top) - Math.abs(t.bottom)))) fail(w, 'tanpa pengecoh "tanpa tanda"');
      } else fail(w, `jenis tak dikenal ${t.kind}`);
    });
  });
});

if (problems) {
  console.error(`\n${problems} masalah di Kapal Penjelajah.`);
  process.exit(1);
}
console.log(`Kapal Penjelajah: ${variants} varian sah.`);
