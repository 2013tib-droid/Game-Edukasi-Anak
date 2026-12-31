import type { GameConfig, GameLevel, LevelStamp } from '@/engine/core/types';
import {
  MAX_H,
  ROWS,
  answers,
  area,
  close,
  cubeLines,
  cubes,
  flipX,
  flipZ,
  matchFault,
  openFlaps,
  outline,
  pieces,
  samePlan,
  sameCells,
  sameViews,
  sides,
  skinOf,
  surface,
  transpose,
  viewCells,
  volume,
  wingVolume,
  type Box,
  type CubeStep,
  type CubeTask,
  type Flap,
  type Plan,
  type Wing,
} from '@/engine/core/cubes';

/**
 * "Kota Kubus" (SD Kelas 5 & 6, `sd3`, Matematika): menyusun kubus → tiga
 * tampak → volume → jaring-jaring → luas permukaan
 * (docs/rencana-game-sd-kelas-5-6.md bagian 4 no. 7). Rancangan 9 slot disetujui
 * pemilik 2026-12-31; dicocokkan dengan dokumen resmi:
 * - CP Fase C (Keputusan BSKAP 046/H/KR/2025): "Mengkonstruksi dan mengurai
 *   bangun ruang (kubus, balok, dan gabungannya) dan mengenali visualisasi
 *   spasial (bagian depan, atas, dan samping)" = l1–l4. Volume dengan satuan
 *   baku = Fase B; volume prisma, luas permukaan, dan jaring-jaring = Fase D,
 *   jadi l5–l9 PENGAYAAN;
 * - Singapura P4 (jaring-jaring), P5 (kubus satuan, volume). Inggris Year 5
 *   (tampak 2D, kubus satuan), Year 6 (jaring-jaring, volume balok). California
 *   5.MD.3–5, 6.G.4. Luas permukaan TIDAK ada di silabus Singapura.
 *
 * SLOT (urutan TETAP, tanpa `sessionLevels`: sulitnya bertahap)
 *   l1 kubus tersembunyi          l6 gedung gabungan
 *   l2 baca denah                 l7 lipat jadi kubus   (Tantangan)
 *   l3 tiga tampak                l8 cat gedung         (Tantangan)
 *   l4 gambar arsitek             l9 MISI: tampak → volume → cat
 *   l5 lantai demi lantai
 *
 * - Satuan (keputusan pemilik): "kubus" di l1–l4, meter kubik mulai l5, meter
 *   persegi untuk cat.
 * - Narasi TANPA digit; ukurannya dibaca anak di gambarnya.
 */

type Level = GameLevel<'cube-city'>;
type Step = CubeStep & { say: string };

const STAMP: Record<string, LevelStamp> = {
  l1: { emoji: '🏠', label: 'Rumah' },
  l2: { emoji: '🏫', label: 'Sekolah' },
  l3: { emoji: '🏥', label: 'Klinik' },
  l4: { emoji: '🏛️', label: 'Museum' },
  l5: { emoji: '🏢', label: 'Kantor' },
  l6: { emoji: '🏬', label: 'Toko' },
  l7: { emoji: '🏭', label: 'Pabrik' },
  l8: { emoji: '🏨', label: 'Hotel' },
  l9: { emoji: '🗼', label: 'Menara' },
};

function fail(msg: string): never {
  throw new Error(`Kota Kubus: ${msg}`);
}

function lvl(steps: Step[], challenge?: true): Level {
  for (const s of steps) {
    for (const text of [s.say, ...cubeLines(s.task)]) {
      if (/\d/.test(text)) fail(`narasi berangka "${text}"`);
      if (text.length > 70) fail(`narasi ${text.length} karakter "${text}"`);
    }
    const all = answers(s.task);
    if (all.some((n) => n < 1 || n > 200)) fail(`jawaban ${all}`);
  }
  const [first, ...rest] = steps;
  const { say, ...step } = first!;
  return { id: '', narration: say, data: { steps: [step, ...rest], ...(challenge ? { challenge } : {}) } };
}

function slot(id: string, ...variants: Level[]): Level[] {
  if (variants.length !== 6) fail(`${id} harus 6 varian, ada ${variants.length}`);
  return variants.map((v) => ({ ...v, id, stamp: STAMP[id] }));
}

/** Angka-angka yang harus berlainan supaya salahnya bisa dikenali. */
function apart(where: string, ...n: number[]) {
  if (new Set(n).size !== n.length) fail(`${where}: ada yang kembar di ${n}`);
}
const twin = (a: number[]) => a.join() === [...a].reverse().join();

function plan(p: Plan, max = MAX_H): Plan {
  if (p.some((row) => row.length !== p[0]!.length || row.some((h) => !Number.isInteger(h) || h < 0 || h > max))) fail(`denah ${JSON.stringify(p)}`);
  return p;
}

/* ---------- langkah ---------- */

/** Kubus yang tertutup dari depan, kanan, dan atas: tidak tampak di awal. */
const buried = (p: Plan) =>
  p.flatMap((row, r) => row.map((h, c) => Math.min(Math.max(0, h - 1), p[r + 1]?.[c] ?? 0, row[c + 1] ?? 0))).reduce((a, b) => a + b, 0);

function count(p: Plan, say: string): Step {
  if (buried(plan(p)) < 2) fail(`${JSON.stringify(p)} hampir semua kubusnya terlihat`);
  return { task: { kind: 'count', plan: p }, say };
}

function raise(p: Plan, say: string): Step {
  // Denah yang dibaca terbalik / tertukar baris-kolomnya harus jadi gedung lain.
  if ([flipX(plan(p)), flipZ(p), flipX(flipZ(p)), transpose(p)].some((q) => samePlan(p, q))) fail(`denah ${JSON.stringify(p)} setangkup`);
  return { task: { kind: 'raise', plan: p }, say };
}

function three(p: Plan): Level {
  plan(p, ROWS - 1);
  for (const side of ['depan', 'samping'] as const) {
    if (twin(outline(p, side))) fail(`tampak ${side} ${JSON.stringify(p)} setangkup`);
    const rows = side === 'depan' ? transpose(p) : p;
    if (!rows.some((l) => l.filter(Boolean).length > 1)) fail(`tampak ${side} ${JSON.stringify(p)} tanpa gedung tertutup`);
  }
  const top = viewCells(p, 'atas');
  if (sameCells(top, top.map((r) => [...r].reverse()))) fail(`tampak atas ${JSON.stringify(p)} setangkup`);
  return lvl([
    { task: { kind: 'view', plan: p, side: 'depan' }, say: 'Lihat gedung ini dari depan, lalu warnai yang tampak.' },
    { task: { kind: 'view', plan: p, side: 'samping' }, say: 'Sekarang warnai tampak sampingnya, dari kanan.' },
    { task: { kind: 'view', plan: p, side: 'atas' }, say: 'Terakhir, warnai tampak atasnya.' },
  ]);
}

function match(p: Plan, say: string): Step {
  // Mengikuti tampak depan saja harus ketahuan dari samping.
  const o = outline(plan(p), 'depan');
  if (matchFault(p, p.map((row) => row.map((h, c) => (h ? o[c]! : 0)))) === null) fail(`${JSON.stringify(p)} selesai dari satu tampak`);
  return { task: { kind: 'match', plan: p }, say };
}

function box(kind: 'fill' | 'box', b: Box): Step {
  const [p, l, t] = b;
  apart(`balok ${b}`, volume(b), p + l + t, p * l);
  apart(`balok ${b}`, p, l);
  if (volume(b) > 120) fail(`balok ${b} terlalu besar`);
  return kind === 'fill'
    ? { task: { kind, box: b }, say: 'Satu kubus isinya satu meter kubik. Isi sampai penuh!' }
    : { task: { kind, box: b }, say: 'Gedung ini sudah jadi. Berapa meter kubik volumenya?' };
}

function wing(kind: 'cut' | 'joint', a: number, b: number, tall: number, low: number, depth: number, flip?: true): Step {
  const w: Wing = { a, b, tall, low, depth, ...(flip ? { flip } : {}) };
  if (low >= tall) fail(`sayap ${low} setinggi menaranya`);
  const wide = (a + b) * depth;
  apart(`gedung ${JSON.stringify(w)}`, wingVolume(w), wide * low + a * depth * tall, wide * tall);
  for (const way of ['tegak', 'datar'] as const) {
    const [one, two] = pieces(w, way).map(volume);
    // Volume kembar membuat isian yang tertukar ikut benar.
    apart(`potongan ${way} ${JSON.stringify(w)}`, one!, two!);
  }
  if (wingVolume(w) > 120) fail(`gedung ${JSON.stringify(w)} terlalu besar`);
  return { task: { kind, wing: w }, say: kind === 'cut' ? 'Potong gedung ini jadi dua balok.' : 'Berapa meter kubik volume seluruh gedung ini?' };
}

function net(b: Box, flaps: Flap[], options: Flap[], say: string): Step {
  const good = options.filter((o) => close([...flaps, o], b).ok);
  if (!good.length || options.length - good.length < 3) fail(`jaring-jaring ${b}: ${good.length} dari ${options.length} pilihan benar`);
  for (const o of options) {
    const c = close([...flaps, o], b);
    if (!c.ok && !c.holes.length) fail(`jaring-jaring ${b}: pilihan ${JSON.stringify(o)} tidak bolong`);
  }
  return { task: { kind: 'net', flaps, options, box: b }, say };
}

/** Lima petak; pilihannya semua petak kosong di sekelilingnya. */
function cubeNet(...cells: [number, number][]): Step {
  const at = (x: number, y: number): Flap => ({ x, y, w: 1, h: 1 });
  const has = (list: Flap[], x: number, y: number) => list.some((f) => f.x === x && f.y === y);
  const flaps = cells.map(([x, y]) => at(x, y));
  const options: Flap[] = [];
  for (const [x, y] of cells)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
      if (!has(flaps, x + dx, y + dy) && !has(options, x + dx, y + dy)) options.push(at(x + dx, y + dy));
  return net([1, 1, 1], flaps, options, 'Tempel satu petak lagi supaya bisa dilipat jadi kubus.');
}

/** Jaring-jaring balok tanpa sisi ke-`drop`; tiap pilihan [x, y, lebar, tinggi]. */
function boxNet(b: Box, drop: 3 | 4 | 5, ...options: [number, number, number, number][]): Step {
  const flaps = openFlaps(b).filter((_, i) => i !== drop);
  return net(b, flaps, options.map(([x, y, w, h]) => ({ x, y, w, h })), 'Pilih sisi terakhir supaya jadi balok tertutup.');
}

function coat(kind: 'open' | 'coat', b: Box): Step {
  const s = sides(b);
  const half = s[0] + s[1] + s[2];
  apart(`cat ${b}`, skinOf(b), half, skinOf(b) - s[2], volume(b));
  apart(`cat ${b}`, ...s);
  return kind === 'open'
    ? { task: { kind, box: b }, say: 'Semua sisi balok ini mau dicat, juga yang bawah. Buka dulu!' }
    : { task: { kind, box: b }, say: 'Berapa meter persegi yang dicat di balok ini? Semua sisi, ya.' };
}

/** Misi: gambarnya harus punya tepat SATU gedung, karena langkah 2–3 menghitungnya. */
function tower(p: Plan): Level {
  if (sameViews(p).length !== 1) fail(`menara ${JSON.stringify(p)} punya lebih dari satu susunan`);
  const half = (['depan', 'samping', 'atas'] as const).map((s) => area(viewCells(p, s))).reduce((a, b) => a + b, 0);
  // Tanpa ceruk: luas catnya memang dua kali ketiga tampaknya.
  if (surface(p) !== 2 * half) fail(`menara ${JSON.stringify(p)} punya ceruk`);
  apart(`menara ${JSON.stringify(p)}`, surface(p), half, cubes(p), surface(p) - area(viewCells(p, 'atas')));
  const task: CubeTask = { kind: 'skin', plan: p };
  return lvl([
    match(p, 'Bangun menara kota dari tiga gambar arsiteknya.'),
    { task: { kind: 'count', plan: p, m3: true }, say: 'Berapa meter kubik volume menaramu?' },
    { task, say: 'Cat semua sisinya, juga yang bawah. Berapa meter persegi?' },
  ]);
}

/* ---------- level ---------- */

const hiddenPair = (a: Plan, b: Plan): Level =>
  lvl([count(a, 'Putar gedungnya, lalu tulis berapa kubusnya.'), count(b, 'Yang ini lebih ramai. Berapa kubusnya?')]);
const planPair = (a: Plan, b: Plan): Level =>
  lvl([raise(a, 'Angka di denah itu tinggi gedungnya. Ayo bangun!'), raise(b, 'Sekarang bangun denah yang lebih besar ini.')]);
const matchPair = (a: Plan, b: Plan): Level =>
  lvl([match(a, 'Bangun gedung yang cocok dengan ketiga gambar ini.'), match(b, 'Satu gedung lagi. Cocokkan ketiga gambarnya.')]);

const config: GameConfig<'cube-city'> = {
  id: 'kota-kubus',
  group: 'sd3',
  title: 'Kota Kubus',
  emoji: '🏙️',
  template: 'cube-city',
  hints: true,
  project: { title: 'Peta Kota' },
  levels: [
    slot(
      'l1',
      hiddenPair([[1, 3, 3], [0, 2, 2]], [[4, 3, 2], [3, 2, 1], [1, 1, 1]]),
      hiddenPair([[2, 2, 2], [2, 1, 2]], [[2, 3, 1], [4, 2, 2], [2, 3, 0]]),
      hiddenPair([[2, 3, 1], [1, 3, 0]], [[2, 2, 1], [2, 3, 4], [1, 1, 0]]),
      hiddenPair([[3, 2, 1], [2, 3, 0]], [[4, 4, 4], [2, 2, 1], [2, 0, 1]]),
      hiddenPair([[2, 3, 3], [1, 2, 0]], [[2, 1, 2], [3, 2, 1], [2, 4, 1]]),
      hiddenPair([[1, 3, 3], [1, 2, 0]], [[3, 3, 2], [2, 2, 2], [0, 2, 1]]),
    ),
    slot(
      'l2',
      planPair([[3, 2, 2], [1, 0, 0]], [[0, 1, 1], [2, 4, 1], [3, 0, 0]]),
      planPair([[0, 1, 0], [2, 3, 1]], [[3, 1, 1], [0, 3, 0], [1, 1, 0]]),
      planPair([[1, 1, 3], [1, 1, 0]], [[2, 1, 0], [0, 2, 4], [0, 2, 0]]),
      planPair([[1, 3, 1], [0, 1, 2]], [[1, 0, 0], [1, 4, 1], [0, 2, 3]]),
      planPair([[2, 1, 0], [2, 2, 1]], [[1, 0, 2], [1, 3, 2], [0, 0, 3]]),
      planPair([[1, 1, 2], [1, 0, 1]], [[1, 1, 0], [0, 3, 2], [0, 0, 3]]),
    ),
    slot(
      'l3',
      three([[3, 2, 0], [0, 3, 2], [0, 1, 0]]),
      three([[0, 2, 3], [0, 1, 2], [1, 2, 0]]),
      three([[0, 0, 2], [0, 0, 1], [3, 3, 2]]),
      three([[0, 1, 0], [1, 3, 2], [0, 2, 2]]),
      three([[2, 0, 1], [2, 2, 1], [3, 0, 0]]),
      three([[2, 0, 0], [1, 3, 0], [0, 3, 1]]),
    ),
    slot(
      'l4',
      matchPair([[1, 0], [3, 2]], [[1, 0, 0], [1, 2, 1], [0, 3, 3]]),
      matchPair([[3, 2], [1, 0]], [[0, 2, 3], [1, 2, 1], [2, 0, 0]]),
      matchPair([[1, 2], [3, 1]], [[1, 0, 0], [3, 3, 0], [0, 3, 1]]),
      matchPair([[2, 1], [1, 3]], [[0, 2, 0], [2, 1, 0], [1, 3, 1]]),
      matchPair([[0, 1], [1, 3]], [[1, 1, 3], [1, 1, 0], [2, 2, 0]]),
      matchPair([[1, 1], [0, 2]], [[0, 1, 3], [2, 3, 1], [1, 0, 0]]),
    ),
    slot(
      'l5',
      lvl([box('fill', [4, 3, 3]), box('box', [5, 4, 3])]),
      lvl([box('fill', [5, 2, 4]), box('box', [6, 3, 4])]),
      lvl([box('fill', [3, 4, 2]), box('box', [4, 5, 4])]),
      lvl([box('fill', [5, 3, 3]), box('box', [6, 4, 3])]),
      lvl([box('fill', [4, 2, 5]), box('box', [5, 3, 6])]),
      lvl([box('fill', [2, 4, 4]), box('box', [4, 6, 5])]),
    ),
    slot(
      'l6',
      lvl([wing('cut', 2, 3, 4, 2, 3), wing('joint', 3, 2, 5, 3, 4, true)]),
      lvl([wing('cut', 2, 2, 4, 1, 3, true), wing('joint', 2, 4, 5, 2, 3)]),
      lvl([wing('cut', 3, 2, 3, 1, 2), wing('joint', 2, 3, 6, 3, 4, true)]),
      lvl([wing('cut', 2, 3, 5, 2, 2, true), wing('joint', 3, 3, 4, 1, 5)]),
      lvl([wing('cut', 1, 3, 5, 2, 3), wing('joint', 2, 3, 4, 2, 5, true)]),
      lvl([wing('cut', 3, 2, 4, 2, 2, true), wing('joint', 2, 4, 4, 3, 4)]),
    ),
    slot(
      'l7',
      lvl([cubeNet([1, 1], [1, 0], [0, 1], [2, 1], [1, 2]), boxNet([3, 2, 1], 5, [4, 0, 3, 2], [-1, 2, 1, 2], [-1, -2, 1, 2], [-2, 0, 1, 2])], true),
      lvl([cubeNet([1, 0], [0, 0], [2, 0], [3, 0], [1, 1]), boxNet([3, 2, 1], 3, [4, -1, 3, 1], [-2, 2, 2, 1], [4, 2, 3, 1], [3, 2, 1, 3])], true),
      lvl([cubeNet([1, 1], [0, 0], [0, 1], [2, 1], [3, 1]), boxNet([2, 3, 1], 4, [2, 3, 1, 2], [-2, 0, 1, 3], [2, -1, 3, 1], [-2, -1, 2, 1])], true),
      lvl([cubeNet([1, 1], [0, 1], [2, 0], [2, 1], [2, 2]), boxNet([1, 2, 3], 5, [4, 0, 1, 2], [-3, 2, 3, 1], [-3, -1, 3, 1], [1, -3, 1, 3])], true),
      lvl([cubeNet([1, 1], [0, 0], [0, 1], [1, 2], [2, 2]), boxNet([1, 3, 2], 5, [-3, 0, 1, 3], [1, -3, 2, 3], [-1, 3, 1, 2], [1, 3, 3, 2])], true),
      lvl([cubeNet([1, 1], [1, 0], [0, 0], [2, 1], [3, 1]), boxNet([3, 1, 2], 5, [0, 3, 3, 1], [3, 1, 2, 3], [-2, -1, 2, 1], [-1, 1, 1, 2])], true),
    ),
    slot(
      'l8',
      lvl([coat('open', [4, 3, 2]), coat('coat', [5, 4, 3])], true),
      lvl([coat('open', [5, 2, 3]), coat('coat', [6, 3, 4])], true),
      lvl([coat('open', [3, 4, 2]), coat('coat', [4, 5, 2])], true),
      lvl([coat('open', [5, 3, 2]), coat('coat', [3, 5, 4])], true),
      lvl([coat('open', [2, 4, 3]), coat('coat', [6, 2, 5])], true),
      lvl([coat('open', [4, 2, 3]), coat('coat', [5, 2, 6])], true),
    ),
    slot(
      'l9',
      tower([[0, 1, 0], [0, 1, 0], [2, 4, 4]]),
      tower([[0, 0, 1], [1, 2, 4], [0, 1, 0]]),
      tower([[0, 0, 4], [2, 2, 3], [0, 0, 2]]),
      tower([[0, 2, 0], [1, 4, 0], [0, 2, 1]]),
      tower([[4, 1, 0], [2, 1, 1], [0, 1, 0]]),
      tower([[0, 4, 0], [1, 3, 1], [0, 0, 1]]),
    ),
  ],
};

export default config;
