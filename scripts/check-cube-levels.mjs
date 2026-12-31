/**
 * Periksa semua varian template `cube-city` (Kota Kubus).
 *
 *     node scripts/check-cube-levels.mjs
 *
 * Membundel config ASLI dan `src/engine/core/cubes.ts`, lalu menghitung ulang
 * jawabannya dengan cara LAIN (kubus satu per satu di ruang, dadu yang
 * digulingkan di atas jaring-jaring), bukan memakai fungsi engine-nya:
 *  1. 9 slot × 6 varian, urutan jenis tugas & label "Tantangan" tetap.
 *  2. Volume & luas permukaan = hitungan kubus satu per satu.
 *  3. Kubus l1 memang ada yang tersembunyi, tapi semuanya bisa dilihat dengan
 *     memutar gedung (tidak ada sumur tertutup).
 *  4. Tampak: bayangan kubusnya; versi terbaliknya gambar lain.
 *  5. Misi (l9): tepat satu gedung cocok, dan catnya dua kali ketiga tampak.
 *  6. Jaring-jaring: ada yang benar, minimal tiga yang salah, semua yang salah
 *     benar-benar bolong; kubusnya dicek dengan dadu yang digulingkan.
 *  7. Pengecoh khas dikenali namanya; narasi tanpa digit, ≤ 70 karakter.
 *
 * Kalau gagal: ubah soalnya — jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => JSON.stringify(path.resolve(f).replaceAll('\\', '/'));
const out = await build({
  stdin: {
    contents: `export { default as config } from ${spec('src/games/sd3/kota-kubus.ts')};\nexport * from ${spec('src/engine/core/cubes.ts')};`,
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
const J = JSON.stringify;

/* ---------- kubus satu per satu ---------- */

/** Himpunan kubus "x,y,z" (y = atas, z = ke depan). */
function solid(plan) {
  const s = new Set();
  plan.forEach((row, z) => row.forEach((h, x) => { for (let y = 0; y < h; y += 1) s.add(`${x},${y},${z}`); }));
  return s;
}
const block = (x0, y0, z0, [p, l, t], s = new Set()) => {
  for (let x = 0; x < p; x += 1) for (let y = 0; y < t; y += 1) for (let z = 0; z < l; z += 1) s.add(`${x0 + x},${y0 + y},${z0 + z}`);
  return s;
};
const SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
function skin(s) {
  let n = 0;
  for (const c of s) {
    const [x, y, z] = c.split(',').map(Number);
    for (const [a, b, d] of SIX) if (!s.has(`${x + a},${y + b},${z + d}`)) n += 1;
  }
  return n;
}
/** Bayangan sebagai daftar "kolom,baris dari bawah / dari belakang". */
function shadow(s, side, depth) {
  const out = new Set();
  for (const c of s) {
    const [x, y, z] = c.split(',').map(Number);
    out.add(side === 'depan' ? `${x},${y}` : side === 'samping' ? `${depth - 1 - z},${y}` : `${x},${z}`);
  }
  return [...out].sort().join(' ');
}
const painted = (cells, side) =>
  cells.flatMap((row, r) => row.flatMap((on, c) => (on ? [`${c},${side === 'atas' ? r : cells.length - 1 - r}`] : []))).sort().join(' ');

/* ---------- dadu yang digulingkan ---------- */

/** Gulingkan dadu ke tiap petak; yang benar: keenam muka menyentuh kertas sekali. */
function rolls(cells) {
  const has = new Set(cells.map(([x, y]) => `${x},${y}`));
  const start = cells[0];
  // [bawah, atas, kiri, kanan, belakang, depan]
  const seen = new Map([[`${start[0]},${start[1]}`, 0]]);
  const queue = [[...start, [0, 1, 2, 3, 4, 5]]];
  while (queue.length) {
    const [x, y, [d, u, l, r, b, f]] = queue.shift();
    const next = [
      [x + 1, y, [r, l, d, u, b, f]],
      [x - 1, y, [l, r, u, d, b, f]],
      [x, y + 1, [f, b, l, r, d, u]],
      [x, y - 1, [b, f, l, r, u, d]],
    ];
    for (const [nx, ny, die] of next) {
      const k = `${nx},${ny}`;
      if (!has.has(k) || seen.has(k)) continue;
      seen.set(k, die[0]);
      queue.push([nx, ny, die]);
    }
  }
  return seen.size === cells.length && new Set(seen.values()).size === 6;
}

const KINDS = [
  ['count', 'count'],
  ['raise', 'raise'],
  ['view', 'view', 'view'],
  ['match', 'match'],
  ['fill', 'box'],
  ['cut', 'joint'],
  ['net', 'net'],
  ['open', 'coat'],
  ['match', 'count', 'skin'],
];
const HARD = [6, 7]; // l7 & l8 berlabel "Tantangan"
const L = M.CUBE_LINES;

if (M.config.levels.length !== 9) fail('config', `${M.config.levels.length} slot`);
let variants = 0;
M.config.levels.forEach((slot, si) => {
  if (slot.length !== 6) fail(`slot ${si + 1}`, `${slot.length} varian`);
  const steps = slot.flatMap((l) => l.data.steps.filter((s) => s.task.kind !== 'view' || s.task.side === 'depan').map((s) => J(s.task)));
  if (new Set(steps).size !== steps.length) fail(`slot ${si + 1}`, 'ada soal kembar');
  slot.forEach((lvl, vi) => {
    variants += 1;
    const at = `${lvl.id} v${vi}`;
    if (lvl.id !== `l${si + 1}`) fail(at, 'id level salah');
    if (lvl.data.steps.map((s) => s.task.kind).join() !== KINDS[si].join()) fail(at, `langkah ${lvl.data.steps.map((s) => s.task.kind)}`);
    if (!!lvl.data.challenge !== HARD.includes(si)) fail(at, 'label Tantangan salah');
    if (si === 8 && new Set(lvl.data.steps.map((s) => J(s.task.plan))).size !== 1) fail(at, 'menaranya ganti di tengah misi');
    lvl.data.steps.forEach((st, k) => {
      const w = `${at} langkah ${k + 1}`;
      const t = st.task;
      const say = k === 0 ? lvl.narration : st.say;
      for (const text of [say, ...M.cubeLines(t)]) {
        if (!text) fail(w, 'tanpa kalimat');
        else if (/\d/.test(text)) fail(w, `narasi berangka "${text}"`);
        else if (text.length > 70) fail(w, `narasi ${text.length} karakter "${text}"`);
      }
      const known = (i, n, line) => {
        const got = L[M.numberFault(t, i, n)];
        if (got !== line) fail(w, `isian ${n} disebut "${got}", bukan "${line}"`);
        if (!M.cubeLines(t).includes(got)) fail(w, `"${got}" tidak ikut direkam`);
      };
      const right = (list) => {
        if (J(M.answers(t)) !== J(list)) fail(w, `jawaban ${M.answers(t)}, hitungan ulang ${list}`);
        if (list.some((n) => n < 1 || n > 200)) fail(w, `di luar batas: ${list}`);
      };

      if (t.plan) {
        const p = t.plan;
        const s = solid(p);
        const [d, wd] = [p.length, p[0].length];
        if (p.some((r) => r.length !== wd || r.some((h) => !Number.isInteger(h) || h < 0 || h > 4))) fail(w, 'denah tidak sah');
        const views = Object.fromEntries(['depan', 'samping', 'atas'].map((v) => [v, shadow(s, v, d)]));
        for (const v of ['depan', 'samping', 'atas']) if (painted(M.viewCells(p, v), v) !== views[v]) fail(w, `tampak ${v} salah`);

        if (t.kind === 'count') {
          right([s.size]);
          known(0, s.size - 1, L.hidden);
          known(0, s.size + 1, L.extra);
          // Atap tiap gedung harus kelihatan dari salah satu dari delapan arah.
          p.forEach((row, r) => row.forEach((h, c) => {
            if (!h) return;
            const seen = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].some(([dr, dc]) => {
              for (let i = 1; p[r + dr * i]?.[c + dc * i] !== undefined; i += 1) if (p[r + dr * i][c + dc * i] > h + 0.6 * i) return false;
              return true;
            });
            if (!seen) fail(w, `gedung di baris ${r} kolom ${c} tersembunyi dari segala arah`);
          }));
          if (!t.m3) {
            // Dari sudut awal (depan-kanan-atas) harus ada kubus yang tidak tampak sama sekali.
            const lost = [...s].filter((q) => {
              const [x, y, z] = q.split(',').map(Number);
              return s.has(`${x},${y + 1},${z}`) && s.has(`${x + 1},${y},${z}`) && s.has(`${x},${y},${z + 1}`);
            });
            if (lost.length < 2) fail(w, `cuma ${lost.length} kubus tersembunyi`);
          }
        }
        if (t.kind === 'raise') {
          const turned = [p.map((r) => [...r].reverse()), [...p].reverse(), [...p].reverse().map((r) => [...r].reverse())];
          for (const q of turned) if (J(q) === J(p) || M.raiseFault(p, q) !== 'turn') fail(w, 'denah terbalik tidak ketahuan');
          if (M.raiseFault(p, p) !== null) fail(w, 'gedung yang benar ditolak');
        }
        if (t.kind === 'view') {
          const cells = M.viewCells(p, t.side);
          const flip = cells.map((r) => [...r].reverse());
          if (J(flip) === J(cells) || M.viewFault(p, t.side, flip) !== 'mirror') fail(w, 'tampak terbalik tidak ketahuan');
          if (M.viewFault(p, t.side, cells) !== null) fail(w, 'tampak yang benar ditolak');
          if (Math.max(...p.flat()) >= cells.length && t.side !== 'atas') fail(w, 'kertasnya pas-pasan: tinggi gedungnya bocor');
        }
        if (t.kind === 'match') {
          const high = p[0].map((_, c) => Math.max(...p.map((r) => r[c])));
          if (M.matchFault(p, p.map((r) => r.map((h, c) => (h ? high[c] : 0)))) === null) fail(w, 'cukup melihat satu tampak');
          if (M.matchFault(p, p) !== null) fail(w, 'gedung contohnya ditolak');
          if (si === 8) {
            // Semua gedung 0–4 di petak yang sama, dibandingkan bayangannya.
            const spots = p.flatMap((r, i) => r.flatMap((h, j) => (h ? [[i, j]] : [])));
            let same = 0;
            for (let code = 0; code < 4 ** spots.length; code += 1) {
              const q = p.map((r) => r.map(() => 0));
              let rest = code;
              for (const [i, j] of spots) {
                q[i][j] = 1 + (rest % 4);
                rest = Math.floor(rest / 4);
              }
              if (q.every((r, i) => Math.max(...r) === Math.max(...p[i])) && q[0].every((_, c) => Math.max(...q.map((r) => r[c])) === high[c])) same += 1;
            }
            if (same !== 1) fail(w, `${same} menara cocok dengan gambarnya`);
          }
        }
        if (t.kind === 'skin') {
          const half = ['depan', 'samping', 'atas'].reduce((n, v) => n + views[v].split(' ').length, 0);
          right([skin(s)]);
          if (skin(s) !== 2 * half) fail(w, `cat ${skin(s)}, dua kali tampaknya ${2 * half}`);
          known(0, half, L.half);
          known(0, s.size, L.inside);
          known(0, skin(s) - views.atas.split(' ').length, L.bottom);
        }
      } else if (t.kind === 'fill' || t.kind === 'box') {
        const s = block(0, 0, 0, t.box);
        const [p, l, h] = t.box;
        right([s.size]);
        if (s.size > 120 || p === l) fail(w, `balok ${t.box}`);
        known(0, p + l + h, L.added);
        known(0, p * l, L.floor);
      } else if (t.kind === 'cut' || t.kind === 'joint') {
        const g = t.wing;
        const s = block(g.a, 0, 0, [g.b, g.depth, g.low], block(0, 0, 0, [g.a, g.depth, g.tall]));
        if (!(g.low < g.tall) || s.size > 120) fail(w, `gedung ${J(g)}`);
        for (const way of ['tegak', 'datar']) {
          const parts = M.pieces(g, way).map((b) => block(0, 0, 0, b).size);
          if (parts[0] + parts[1] !== s.size || parts[0] === parts[1]) fail(w, `potongan ${way} ${parts}`);
          if (t.kind === 'cut' && J(M.answers(t, way)) !== J([...parts, s.size])) fail(w, `jawaban ${way} ${M.answers(t, way)}`);
        }
        if (t.kind === 'joint') {
          right([s.size]);
          const wide = (g.a + g.b) * g.depth;
          known(0, wide * g.low + g.a * g.depth * g.tall, L.twice);
          known(0, wide * g.tall, L.whole);
        } else {
          known(0, 1, L.piece);
          known(2, 1, L.total);
        }
      } else if (t.kind === 'net') {
        const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        const all = [...t.flaps, ...t.options];
        for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) if (hit(all[i], all[j])) fail(w, `sisi ${i} dan ${j} bertumpuk di kertas`);
        if (t.flaps.length !== 5) fail(w, `${t.flaps.length} sisi`);
        const [p, l, h] = t.box;
        const paper = t.flaps.reduce((n, f) => n + f.w * f.h, 0);
        const need = skin(block(0, 0, 0, t.box)) - paper;
        let good = 0;
        for (const o of t.options) {
          const c = M.close([...t.flaps, o], t.box);
          if (c.ok) {
            good += 1;
            if (o.w * o.h !== need) fail(w, `sisi ${J(o)} luasnya bukan ${need}`);
            // Menempel di dua sisi sekaligus: tidak jelas mana yang dilipat.
            const edge = t.flaps.filter((f) => ((f.x === o.x + o.w || o.x === f.x + f.w) && f.y < o.y + o.h && o.y < f.y + f.h) || ((f.y === o.y + o.h || o.y === f.y + f.h) && f.x < o.x + o.w && o.x < f.x + f.w));
            if (edge.length !== 1) fail(w, `sisi ${J(o)} menempel di ${edge.length} sisi`);
          } else if (!c.holes.length) fail(w, `pilihan ${J(o)} salah tapi tidak bolong`);
          if (p === 1 && l === 1 && h === 1 && rolls([...t.flaps, o].map((f) => [f.x, f.y])) !== c.ok) fail(w, `dadu tidak setuju soal ${J(o)}`);
        }
        if (!good || t.options.length - good < 3) fail(w, `${good} benar dari ${t.options.length} pilihan`);
      } else if (t.kind === 'open' || t.kind === 'coat') {
        const s = block(0, 0, 0, t.box);
        const [p, l, h] = t.box;
        const each = [p * h, l * h, p * l];
        const total = skin(s);
        right(t.kind === 'open' ? [...each, total] : [total]);
        if (new Set(each).size !== 3) fail(w, 'dua warna sama luasnya');
        const last = t.kind === 'open' ? 3 : 0;
        known(last, total / 2, L.half);
        known(last, s.size, L.inside);
        known(last, total - each[2], L.bottom);
        if (t.kind === 'open') {
          known(0, each[0] + 1, L.face);
          if (!M.close(M.openFlaps(t.box), t.box).ok) fail(w, 'baloknya tidak bisa ditutup lagi');
        }
      } else fail(w, `jenis tak dikenal ${t.kind}`);
    });
  });
});

if (problems) {
  console.error(`\n${problems} masalah di Kota Kubus.`);
  process.exit(1);
}
console.log(`Kota Kubus: ${variants} varian sah.`);
