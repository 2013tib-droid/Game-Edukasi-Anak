/**
 * Periksa semua varian template `rhythm-twin` (Irama Kembar).
 *
 *     node scripts/check-rhythm-levels.mjs
 *
 * Membundel config ASLI dan `src/engine/core/rhythm.ts`, lalu menghitung ulang
 * jawabannya dengan MENCACAH satu per satu (bukan memakai gcd/kpk engine):
 *  1. 10 slot × 6 varian, jenis langkahnya sesuai rancangan, tanpa varian kembar.
 *  2. Jawaban engine = hasil cacahan; satu-satunya bilangan yang diterima.
 *  3. Jawabannya tidak tertulis di soal; perkalian kedua bilangan tidak selalu benar.
 *  4. Bilangan di kalimat / kartu = bilangan di datanya.
 *  5. Isi kantong & tanggal cocok dengan langkah sebelumnya.
 *  6. Pohon faktor selesai dalam 2–3 pecahan dengan tombol yang tersedia.
 *  7. Istilah KPK / FPB tidak muncul sebelum levelnya; cerita tak menyebut caranya.
 *  8. "Tantangan" hanya di l9 dan langkah terakhir l10.
 *  9. Narasi tanpa digit, ≤ 75 karakter.
 *
 * Kalau gagal: ubah soalnya — jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => JSON.stringify(path.resolve(f).replaceAll('\\', '/'));
const out = await build({
  stdin: {
    contents: `export { default as config } from ${spec('src/games/sd3/irama-kembar.ts')};\nexport * from ${spec('src/engine/core/rhythm.ts')};\nexport { terbilang } from ${spec('src/games/numbers.ts')};`,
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

/** Bilangan pertama yang habis dibagi semuanya. */
const firstMeet = (nums) => {
  for (let n = 1; ; n += 1) if (nums.every((x) => n % x === 0)) return n;
};
/** Bilangan terbesar yang membagi habis semuanya. */
const widest = (nums) => {
  for (let n = Math.min(...nums); ; n -= 1) if (nums.every((x) => x % n === 0)) return n;
};
const WORDS = new Map();
for (let n = 1; n <= 99; n += 1) WORDS.set(M.terbilang(n), n);
const N = [...WORDS.keys()].sort((a, b) => b.length - a.length).join('|');
/** Semua bilangan yang disebut di sebuah kalimat, berurutan. */
const numbersIn = (s) => [...s.toLowerCase().matchAll(new RegExp(`\\b(${N})\\b`, 'g'))].map((m) => WORDS.get(m[1]));

const T2 = ['type', 'type'];
const KINDS = [
  ['mark', 'mark'],
  ['meet', 'meet'],
  ['chase', 'type'],
  ['type', 'calc'],
  ['cut', 'cut'],
  ['cuts', 'type'],
  ['type', 'calc', 'calc'],
  T2,
  ['tree', 'tree', 'type', 'type'],
  ['cuts', 'type', 'meet'],
];

if (M.config.levels.length !== KINDS.length) fail('config', `${M.config.levels.length} slot`);
let variants = 0;
M.config.levels.forEach((slot, si) => {
  if (slot.length !== 6) fail(`slot ${si + 1}`, `${slot.length} varian`);
  if (new Set(slot.map((l) => JSON.stringify(l.data))).size !== slot.length) fail(`slot ${si + 1}`, 'varian kembar');
  let plainProduct = 0;
  slot.forEach((lvl, vi) => {
    variants += 1;
    const at = `${lvl.id} v${vi}`;
    const steps = lvl.data.steps;
    if (lvl.id !== `l${si + 1}`) fail(at, 'id level salah');
    if (steps.map((s) => s.task.kind).join() !== KINDS[si].join()) fail(at, `langkah ${steps.map((s) => s.task.kind)}`);
    steps.forEach((st, k) => {
      const w = `${at} langkah ${k + 1}`;
      const t = st.task;
      const say = k === 0 ? lvl.narration : st.say;
      for (const text of [say, ...M.rhythmLines(t)]) {
        if (!text) fail(w, 'tanpa kalimat');
        else if (/\d/.test(text)) fail(w, `narasi berangka "${text}"`);
        else if (text.length > 75) fail(w, `narasi ${text.length} karakter "${text}"`);
        if (/KPK/.test(text ?? '') && si < 2) fail(w, 'KPK disebut sebelum l3');
        if (/FPB/.test(text ?? '') && si < 5 && !(si === 2 && text === M.RHYTHM_LINES.isFpb)) fail(w, 'FPB disebut sebelum l6');
      }
      if (!!st.hard !== (si === 8 || (si === 9 && k === 2))) fail(w, 'label Tantangan salah');
      const said = numbersIn(say);

      if (t.kind === 'mark') {
        if (said.join() !== String(t.every)) fail(w, `"${say}" menyebut ${said}, bukan ${t.every}`);
        const hits = Array.from({ length: t.beats }, (_, i) => i + 1).filter((b) => b % t.every === 0);
        if (t.beats !== 24 || hits.length < 3 || hits.length > 8) fail(w, `${hits.length} ketukan`);
      } else if (t.kind === 'meet') {
        const goal = firstMeet(t.every);
        if (M.goalOf(t) !== goal) fail(w, `engine ${M.goalOf(t)}, cacahan ${goal}`);
        if (goal > t.beats) fail(w, 'pertemuannya di luar papan');
        if (t.every.length !== t.tools.length) fail(w, 'alat musiknya kurang');
        if (t.every.includes(goal)) fail(w, `${goal} sudah tertulis di soal`);
        if (si === 1 && said.join() !== t.every.join()) fail(w, `"${say}" menyebut ${said}`);
        for (let b = 1; b <= t.beats; b += 1) {
          const n = t.every.filter((e) => b % e === 0).length;
          const want = b === goal ? null : n === t.every.length ? 'later' : n ? 'one' : 'none';
          if (M.meetFault(t.every, b) !== want) fail(w, `ketukan ${b} dinilai ${M.meetFault(t.every, b)}`);
        }
        if (firstMeet(t.every) === t.every.reduce((a, b) => a * b)) plainProduct += 1;
      } else if (t.kind === 'chase') {
        const goal = firstMeet(t.nums);
        if (goal > 60 || t.nums.some((n) => goal / n > M.CHASE_MAX)) fail(w, `KPK ${goal} tak terjangkau`);
        if (t.nums.includes(goal)) fail(w, 'KPK sudah tertulis di soal');
        if (goal === t.nums[0] * t.nums[1]) fail(w, 'langsung dikali pun benar');
      } else if (t.kind === 'cut') {
        if (said.join() !== String(t.length)) fail(w, `"${say}" menyebut ${said}`);
        const fits = Array.from({ length: t.length }, (_, i) => i + 1).filter((n) => Number.isInteger(t.length / n));
        if (M.factorsOf(t.length).join() !== fits.join()) fail(w, 'faktornya beda dari cacahan');
        if (fits.length < 4 || t.length > 24) fail(w, `pita ${t.length}`);
      } else if (t.kind === 'cuts') {
        const goal = widest(t.lengths);
        if (goal < 3 || t.lengths.includes(goal)) fail(w, `FPB ${goal} terlalu mudah`);
        for (let n = 1; n <= Math.min(...t.lengths); n += 1) {
          const fits = t.lengths.every((l) => l % n === 0);
          const want = n === goal ? null : fits ? 'larger' : 'rest';
          if (M.shareFault(t.lengths, n) !== want) fail(w, `potongan ${n} dinilai ${M.shareFault(t.lengths, n)}`);
        }
      } else if (t.kind === 'type') {
        const goal = t.op === 'kpk' ? firstMeet(t.nums) : widest(t.nums);
        if (M.goalOf(t) !== goal) fail(w, `engine ${M.goalOf(t)}, cacahan ${goal}`);
        for (let n = 1; n <= 999; n += 1) if ((M.typeFault(t, n) === null) !== (n === goal)) fail(w, `${n} dinilai salah`);
        if (goal > (si === 8 ? 72 : 60) || Math.max(...t.nums) > 60) fail(w, `bilangan terlalu besar: ${t.nums} → ${goal}`);
        if (goal === 1 || t.nums.includes(goal)) fail(w, `jawaban ${goal} terlalu mudah`);
        if (t.op === 'kpk' && goal === t.nums[0] * t.nums[1]) plainProduct += 1;
        if (t.tags) t.tags.forEach((g, i) => Number(/\d+/.exec(g.text)?.[0]) === t.nums[i] || fail(w, `kartu "${g.text}" bukan ${t.nums[i]}`));
        if (!t.tags && !t.factors && said.join() !== t.nums.join()) fail(w, `"${say}" menyebut ${said}`);
        if (si === 3 && said.join() !== t.nums.join()) fail(w, `"${say}" menyebut ${said}`);
        if (!!t.choose !== (si === 7)) fail(w, 'pilihan KPK/FPB salah tempat');
        if (t.choose && (/KPK|FPB|kelipatan|faktor/i.test(say) || !t.named)) fail(w, 'ceritanya membocorkan caranya');
      } else if (t.kind === 'calc') {
        const prev = steps[0].task;
        const base = prev.op === 'kpk' ? firstMeet(prev.nums) : widest(prev.nums);
        if (t.b !== base) fail(w, `memakai ${t.b}, langkah pertama ${base}`);
        if (t.op === 'bagi' && (t.a !== prev.nums[k - 1] || M.goalOf(t) * t.b !== t.a)) fail(w, `isi kantong ${M.goalOf(t)}`);
        if (t.op === 'tanggal' && (said[0] !== t.a || M.goalOf(t) !== t.a + base || M.goalOf(t) > 28)) fail(w, `tanggal ${M.goalOf(t)}`);
      } else if (t.kind === 'tree') {
        if (said.join() !== String(t.n)) fail(w, `"${say}" menyebut ${said}`);
        let ways = 0;
        const walk = (rest, depth) => {
          for (const d of M.SPLITTERS) {
            if (![2, 3, 5, 7].includes(d) || rest % d || rest === d) continue;
            const left = rest / d;
            if ([2, 3, 5, 7].includes(left)) {
              ways += 1;
              if (depth < 2 || depth > 3) fail(w, `selesai dalam ${depth} pecahan`);
            } else walk(left, depth + 1);
          }
        };
        walk(t.n, 1);
        if (!ways) fail(w, 'tidak bisa diselesaikan');
        if (steps[2 + 0].task.nums[k] !== t.n) fail(w, 'pohonnya bukan bilangan soal');
      } else fail(w, `jenis tak dikenal ${t.kind}`);
    });
    if (si === 7 && new Set(steps.map((s) => s.task.op)).size !== 2) fail(at, 'harus satu KPK dan satu FPB');
  });
  // "Langsung dikalikan" adalah kesalahan paling khas: jangan sering kebetulan benar.
  if (plainProduct > 4) fail(`slot ${si + 1}`, `${plainProduct} soal benar walau langsung dikalikan`);
});
const first = M.config.levels[7].map((s) => s.data.steps[0].task.op);
if (first.filter((o) => o === 'kpk').length !== 3) fail('slot 8', 'cerita pertamanya terlalu sering jenis yang sama');

if (problems) {
  console.error(`\n${problems} masalah di Irama Kembar.`);
  process.exit(1);
}
console.log(`Irama Kembar: ${variants} varian sah.`);
