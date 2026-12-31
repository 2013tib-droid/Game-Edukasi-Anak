/**
 * Validate every level of the `catch-fall` template (Tangkap Buah).
 *
 *     node scripts/check-catch-levels.mjs
 *
 * Seluruh permainannya hidup di `src/engine/core/catchFall.ts` tanpa DOM, jadi
 * skrip ini MEMAINKAN tiap varian dengan pemain tiruan memakai fungsi yang
 * sama dengan layar, di lima ukuran layar. Dituntut:
 *  1. Pemain sempurna tamat dalam 20–60 detik.
 *  2. Pemain lambat (bereaksi 0,8 dtk, keranjang setengah kecepatan) tamat
 *     dalam 100 detik; anak yang TIDAK menyentuh apa pun pun akhirnya tamat
 *     (penyesuaian otomatis bekerja, tidak ada jalan buntu).
 *  3. Tiap buah terjangkau dari tempat menangkap buah sebelumnya.
 *  4. Pesanan >= 60% dari yang jatuh, tak ada pasangan mirip satu layar, dan
 *     buah yang tak tumbuh di pohon cuma datang dari awan.
 *  5. Keranjang >= 92 px & buah >= 54 px di HP 320×568.
 *  6. Paling banyak tiga buah melayang, dua buah yang tiba hampir bersamaan
 *     berjarak <= dua kolom, lama jatuh 2,2–3,2 dtk, buah pertama lepas pada
 *     ±1,2 dtk.
 *  7. Di HP tersendat (20 bingkai/dtk) buah tak menembus keranjang, dan mode
 *     gerak-dikurangi tetap tamat.
 *
 * Kalau gagal: ubah jadwal/spec slotnya — jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => path.resolve(f).replaceAll('\\', '/');
const out = await build({
  stdin: {
    contents:
      `export { default as config } from ${JSON.stringify(spec('src/games/sd1/tangkap-buah.ts'))};\n` +
      `export * from ${JSON.stringify(spec('src/engine/core/catchFall.ts'))};`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'neutral',
  alias: { '@': path.resolve('src') },
});
const m = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);

/** Besar PANGGUNG (bukan layar): tinggi layar − baris atas − kalimat − bayangan buah. */
const SCREENS = [
  { name: '320×568', w: 320, h: 390 },
  { name: '360×640', w: 360, h: 460 },
  { name: '740×360', w: 740, h: 220 },
  { name: '820×1180', w: 820, h: 980 },
  { name: '1180×820', w: 1180, h: 630 },
];
/** Kecepatan geser jari yang wajar untuk anak, lebar daerah main per detik. */
const REACH = 0.62;

let problems = 0;
const fail = (where, msg) => {
  problems += 1;
  console.error(`✗ ${where}: ${msg}`);
};

/** Buah (yang boleh ditangkap) yang tiba paling dulu. */
function nextFruit(s) {
  let best = null;
  for (const f of s.fruits) {
    if (f.phase !== 'rustle' && f.phase !== 'fall') continue;
    if (!m.isWanted(s.data, f.item)) continue;
    if (!best || f.due < best.due) best = f;
  }
  return best;
}

function play(data, layout, kind, dt = 1000 / 60, limit = 400_000) {
  const s = m.createCatch(data, layout, kind === 'tenang');
  const log = { spawns: [], misses: 0, boings: 0, maxAir: 0, rain: 0, seen: 0, s };
  const history = [];
  while (!s.done && s.now < limit) {
    let finger = null;
    let speed = 1;
    if (kind !== 'diam') {
      const f = nextFruit(s);
      if (kind === 'lambat') {
        history.push([s.now, f ? f.landX : null]);
        while (history.length > 1 && history[1][0] <= s.now - 800) history.shift();
        finger = s.now >= 800 ? history[0][1] : null;
        speed = 0.5;
      } else finger = f ? f.landX : null;
    }
    for (const e of m.stepCatch(s, dt, finger, speed)) {
      if (e.type === 'spawn') log.spawns.push(e);
      if (e.type === 'miss') log.misses += 1;
      if (e.type === 'boing') log.boings += 1;
      if (e.type === 'gold') log.rain += 1;
      if (e.type === 'butterfly') log.seen += 1;
    }
    log.maxAir = Math.max(log.maxAir, s.fruits.filter((f) => f.phase === 'rustle' || f.phase === 'fall').length);
  }
  log.sec = s.now / 1000;
  return log;
}

const range = { sempurna: [Infinity, 0], lambat: [Infinity, 0], diam: [Infinity, 0] };
const note = (k, v) => {
  range[k][0] = Math.min(range[k][0], v);
  range[k][1] = Math.max(range[k][1], v);
};

const small = m.layoutFor(320, 390);
if (small.basketPx < 92 || small.fruitPx < 54) fail('ukuran', `keranjang ${small.basketPx} px, buah ${small.fruitPx} px di HP 320×568`);

let checked = 0;
if (m.config.levels.length !== 1) fail('isi', `${m.config.levels.length} level (harus satu kali main)`);
for (const slot of m.config.levels) {
  slot.forEach((lv, k) => {
    const d = lv.data;
    const id = `${lv.id} varian ${k + 1}`;
    checked += 1;
    if (/\d/.test(lv.narration) || lv.narration.length > 70) fail(id, 'narasi berangka / terlalu panjang');
    // Keputusan pemilik 2026-12-31: sekali main, sedikit buah.
    if (d.target > 8) fail(id, `target ${d.target} buah (paling banyak 8)`);
    if (d.fallMs < 2200 || d.fallMs > 3200) fail(id, `lama jatuh ${d.fallMs} ms`);
    if (new Set(d.fruits).size !== d.fruits.length) fail(id, 'buah kembar');
    if (d.wanted) {
      if (d.wanted.some((w) => !d.fruits.includes(w))) fail(id, 'pesanan tak ada di daftar buah');
      if (d.fruits.length <= d.wanted.length) fail(id, 'pesanan tanpa buah lain');
      for (const [a, b] of m.LOOK_ALIKE) if (d.fruits.includes(a) && d.fruits.includes(b)) fail(id, `buah mirip satu layar: ${a} & ${b}`);
    }
    if (d.from === 'pohon') for (const f of d.fruits) if (m.NOT_ON_TREE.includes(f)) fail(id, `${f} tidak tumbuh di pohon`);
    const pool = m.poolItems(d);
    if (pool.length !== m.POOL || d.fruits.some((f) => !pool.includes(f))) fail(id, 'kolam elemen tak memuat semua buah');

    for (const scr of SCREENS) {
      const where = `${id} @${scr.name}`;
      const layout = m.layoutFor(scr.w, scr.h);

      const best = play(d, layout, 'sempurna');
      note('sempurna', best.sec);
      if (best.sec < 20 || best.sec > 60) fail(where, `pemain sempurna ${best.sec.toFixed(1)} dtk (harus 20–60)`);
      if (best.misses) fail(where, `pemain sempurna melewatkan ${best.misses} buah`);
      if (d.gold && best.rain !== 1) fail(where, `hujan buah ${best.rain}× (harus sekali)`);
      if (d.butterfly && !best.seen) fail(where, 'kupu-kupu tak pernah lewat');
      if (d.wanted && !best.spawns.some((e) => !e.wanted)) fail(where, 'tak ada buah selain pesanan');
      const first = best.spawns[0].start + m.RUSTLE_MS;
      if (Math.abs(first - m.FIRST_DROP_MS) > 60) fail(where, `buah pertama lepas pada ${first.toFixed(0)} ms`);

      const slow = play(d, layout, 'lambat');
      note('lambat', slow.sec);
      if (slow.sec > 100) fail(where, `pemain lambat ${slow.sec.toFixed(1)} dtk (harus ≤ 100)`);
      const idle = play(d, layout, 'diam');
      note('diam', idle.sec);
      if (!idle.s.done || idle.sec > 240) fail(where, `anak yang diam tak tamat (${idle.sec.toFixed(0)} dtk)`);
      const rough = play(d, layout, 'sempurna', 50);
      if (rough.misses || !rough.s.done) fail(where, `di 20 bingkai/dtk ada ${rough.misses} buah menembus keranjang`);
      const calm = play(d, layout, 'tenang');
      if (!calm.s.done || calm.misses || calm.sec > 80) fail(where, `gerak dikurangi: ${calm.sec.toFixed(0)} dtk, lolos ${calm.misses}`);

      for (const run of [best, slow, idle, rough, calm]) {
        if (run.maxAir > 3) fail(where, `${run.maxAir} buah melayang bersamaan`);
        const share = run.spawns.filter((e) => e.wanted).length / run.spawns.length;
        if (d.wanted && share < 0.6) fail(where, `pesanan cuma ${(share * 100).toFixed(0)}%`);
        let prev = null;
        let prevWanted = null;
        for (const e of run.spawns) {
          if (prev) {
            const gap = e.due - prev.due;
            if (gap <= 0) fail(where, 'urutan tiba terbalik');
            if (gap < m.CLOSE_MS && Math.abs(e.lane - prev.lane) > m.CLOSE_LANES) fail(where, `dua buah tiba ${gap.toFixed(0)} ms, ${Math.abs(e.lane - prev.lane)} kolom`);
          }
          if (e.wanted) {
            if (prevWanted) {
              const far = Math.abs(m.laneX(e.lane, layout.lanes) - m.laneX(prevWanted.lane, layout.lanes)) - m.catchHalf(layout);
              const sec = (e.due - prevWanted.due) / 1000;
              if (far > REACH * sec) fail(where, `buah tak terjangkau: ${far.toFixed(2)} lebar layar dalam ${sec.toFixed(2)} dtk`);
            }
            prevWanted = e;
          }
          prev = e;
        }
      }
    }
  });
}

const show = (k) => `${range[k][0].toFixed(0)}–${range[k][1].toFixed(0)} dtk`;
console.log(
  `${checked} varian × ${SCREENS.length} layar · sempurna ${show('sempurna')} · lambat ${show('lambat')} · diam ${show('diam')} · keranjang ${small.basketPx} px, buah ${small.fruitPx} px di 320×568`,
);
if (problems) {
  console.error(`${problems} masalah.`);
  process.exit(1);
}
