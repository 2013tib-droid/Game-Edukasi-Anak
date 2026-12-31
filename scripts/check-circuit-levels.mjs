/**
 * Validate every level of the `wire-lab` template (Bengkel Listrik).
 *
 *     node scripts/check-circuit-levels.mjs
 *
 * Membundel config ASLI dan `src/engine/core/circuit.ts` (fungsi yang persis
 * dipakai layar).
 *  1. Simulasi arus cocok dengan fisika yang diajarkan: seri meredup, paralel
 *     tetap, baterai menambah terang, satu putus di seri = semua padam.
 *  2. Tiap soal sah (`taskProblems`): jawaban contoh diterima, tak ada kabel
 *     yang mubazir, tiap kerusakan berpengaruh, terminal cukup berjauhan.
 *  3. Dari 40 rakitan acak per soal, petunjuk P2 (`nextMove`) selalu menuntun
 *     sampai benar — anak tak pernah terjebak.
 *  4. Rakitan seri tak pernah diterima sebagai paralel dan sebaliknya.
 *  5. 9 slot × 6 varian, id tetap, varian tak kembar, narasi ≤ 70 karakter
 *     tanpa angka, dan tiap slot `tebak` melatih lebih dari satu jawaban.
 *
 * Kalau gagal: betulkan soalnya — jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => path.resolve(f).replaceAll('\\', '/');
const out = await build({
  stdin: {
    contents:
      `export { default as config } from ${JSON.stringify(spec('src/games/sd3/bengkel-listrik.ts'))};\n` +
      `export * from ${JSON.stringify(spec('src/engine/core/circuit.ts'))};`,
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
let M;
try {
  M = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
} catch (e) {
  // Tanpa ini Node mencetak seluruh bundelnya (jutaan karakter).
  console.error(`✗ config gagal dimuat: ${e.message}`);
  process.exit(1);
}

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

/* ---------- fisika ---------- */
{
  const net = (branches, cells = 1) => M.netOf({ main: [], branches }, cells);
  const glow = (c) => Object.values(M.simulate(c).glow);
  const near = (what, got, want) => {
    if (got.length !== want.length || got.some((g, i) => Math.abs(g - want[i]) > 0.06)) fail('fisika', `${what}: ${got.map((g) => g.toFixed(2))} ≠ ${want}`);
  };
  near('satu lampu', glow(net([['lampu']])), [1]);
  near('dua sel', glow(net([['lampu']], 2)), [2]);
  near('dua lampu seri', glow(net([['lampu', 'lampu']])), [0.5, 0.5]);
  near('dua lampu seri + dua sel', glow(net([['lampu', 'lampu']], 2)), [1, 1]);
  near('dua lampu paralel', glow(net([['lampu'], ['lampu']])), [1, 1]);
  near('tiga lampu paralel', glow(net([['lampu'], ['lampu'], ['lampu']])), [1, 1, 1]);
  const s = net([['lampu', 'lampu']]);
  const p = net([['lampu'], ['lampu']]);
  if (!M.isSeries(s) || M.isParallel(s)) fail('fisika', 'seri salah dikenali');
  if (!M.isParallel(p) || M.isSeries(p)) fail('fisika', 'paralel salah dikenali');
  if (M.sameBehaviour(s, p)) fail('fisika', 'seri dianggap sama dengan paralel');
  const short = { ...s, wires: [...s.wires, ['B.a', 'B.b']] };
  if (!M.simulate(short).short) fail('fisika', 'korsleting tak terdeteksi');
  for (const c of [s, p, net([['lampu'], ['lampu'], ['lampu']], 3)]) if (M.simulate(c).short) fail('fisika', 'korsleting palsu');
}

/* ---------- level ---------- */
const line = (where, text) => {
  if (!text) return fail(where, 'kalimat kosong');
  if (/\d/.test(text)) fail(where, `narasi berangka "${text}"`);
  if (text.length > 70) fail(where, `narasi ${text.length} karakter "${text}"`);
};
for (const text of Object.values(M.WIRE_LINES)) line('WIRE_LINES', text);

let variants = 0;
let tasks = 0;
let hinted = 0;
if (M.config.levels.length !== 9) fail('config', `${M.config.levels.length} slot, seharusnya 9`);
M.config.levels.forEach((slot, at) => {
  if (!Array.isArray(slot) || slot.length !== 6) return fail(`slot ${at + 1}`, 'harus 6 varian');
  if (new Set(slot.map((lv) => JSON.stringify(lv.data))).size !== 6) fail(`slot ${at + 1}`, 'varian kembar');
  const answers = new Set();
  slot.forEach((lv, v) => {
    variants += 1;
    const where = `l${at + 1}#${v + 1}`;
    if (lv.id !== `l${at + 1}`) fail(where, `id ${lv.id}`);
    line(where, lv.narration);
    lv.data.steps.forEach((st, k) => {
      tasks += 1;
      if (k) line(where, st.say);
      const t = st.task;
      for (const p of M.taskProblems(t)) fail(`${where} langkah ${k + 1} (${t.kind})`, p);
      if (t.kind === 'tebak') answers.add(M.changeOf(t.before, t.after, t.lamp));
      if (t.kind !== 'rakit') return;
      const fixed = t.fixed ?? [];
      const ends = M.terminalsOf(t.parts).map((x) => x.id);
      const rand = rng(at * 100 + v * 10 + k);
      for (let run = 0; run < 40; run += 1) {
        let ws = [];
        const n = Math.floor(rand() * 6);
        for (let i = 0; i < n; i += 1) {
          const a = ends[Math.floor(rand() * ends.length)];
          const b = ends[Math.floor(rand() * ends.length)];
          if (a !== b && ![...fixed, ...ws].some((w) => M.sameWire(w, [a, b]))) ws.push([a, b]);
        }
        const c = { parts: t.parts, wires: [...fixed, ...ws] };
        const verdict = M.judge(t.goal, c);
        const closed = M.closeAll(c);
        if (verdict === 'ok' && t.goal.type === 'seri' && M.isParallel(closed)) fail(where, 'paralel diterima sebagai seri');
        if (verdict === 'ok' && t.goal.type === 'paralel' && M.isSeries(closed)) fail(where, 'seri diterima sebagai paralel');
        let guard = 0;
        let ok = verdict === 'ok';
        while (!ok && guard < 20) {
          guard += 1;
          const m = M.nextMove(ws, fixed, t.solution);
          if (!m) break;
          ws = m.drop !== undefined ? ws.filter((_, i) => i !== m.drop) : [...ws, m.add];
          ok = M.judge(t.goal, { parts: t.parts, wires: [...fixed, ...ws] }) === 'ok';
        }
        if (!ok) fail(where, `petunjuk buntu dari rakitan acak ${run}`);
        hinted += 1;
      }
    });
  });
  if (at === 4 && answers.size < 3) fail('l5', 'jawaban terang/sama/redup tidak semuanya dilatih');
});

if (problems) {
  console.error(`\n${problems} masalah.`);
  process.exit(1);
}
console.log(`Bengkel Listrik: ${variants} varian (${tasks} percobaan) sah, ${hinted} rakitan acak tertuntun sampai benar.`);
