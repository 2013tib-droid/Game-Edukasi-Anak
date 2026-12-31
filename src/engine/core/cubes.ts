/**
 * Satu-satunya sumber logika template `cube-city` (Kota Kubus, `sd3`): denah,
 * tiga tampak, volume, jaring-jaring, dan luas permukaan. Dipakai template,
 * builder `games/sd3/kota-kubus.ts`, `scripts/check-cube-levels.mjs` (CI), dan
 * skrip narasi.
 *
 * Arah: `plan[r][c]` = tinggi kotak di baris r (0 = paling belakang, baris
 * terakhir = DEPAN) dan kolom c (0 = kiri). Tampak samping selalu dari KANAN,
 * jadi kolom pertamanya = baris paling depan. Kubus tidak pernah melayang.
 */

export type Plan = number[][];
/** Panjang (kiri–kanan) × lebar (depan–belakang) × tinggi, dalam meter. */
export type Box = [p: number, l: number, t: number];
/** Gedung L: menara selebar `a` setinggi `tall`, sayap selebar `b` setinggi `low`. */
export interface Wing {
  a: number;
  b: number;
  tall: number;
  low: number;
  depth: number;
  /** Menaranya di kanan. */
  flip?: true;
}
/** Satu sisi jaring-jaring di kertas berpetak (y ke bawah). */
export interface Flap {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Side = 'depan' | 'samping' | 'atas';

export type CubeTask =
  /** Tulis banyak kubusnya. `m3` = satuannya sudah meter kubik. */
  | { kind: 'count'; plan: Plan; m3?: true }
  /** Bangun dari denah berangka. */
  | { kind: 'raise'; plan: Plan }
  /** Warnai satu tampak. */
  | { kind: 'view'; plan: Plan; side: Side }
  /** Bangun dari tiga tampak; semua susunan yang cocok diterima. */
  | { kind: 'match'; plan: Plan }
  /** Isi balok kosong (baris → lantai), lalu tulis volumenya. */
  | { kind: 'fill'; box: Box }
  /** Balok jadi, cuma ukurannya yang tertulis. */
  | { kind: 'box'; box: Box }
  /** Potong gedung L jadi dua balok, tulis volume tiap potongan lalu jumlahnya. */
  | { kind: 'cut'; wing: Wing }
  /** Gedung L tanpa bantuan potongan. */
  | { kind: 'joint'; wing: Wing }
  /** Tempel satu sisi lagi. `flaps[0]` = alasnya; `box` = balok yang harus jadi. */
  | { kind: 'net'; flaps: Flap[]; options: Flap[]; box: Box }
  /** Buka balok jadi enam sisi: luas satu sisi tiap warna, lalu semuanya. */
  | { kind: 'open'; box: Box }
  /** Luas permukaan balok, hanya ukurannya yang tertulis. */
  | { kind: 'coat'; box: Box }
  /** Luas permukaan gedung kubus, dengan ketiga tampaknya. */
  | { kind: 'skin'; plan: Plan };

export interface CubeStep {
  task: CubeTask;
  /** Kalimat langkah ke-2 dst. (langkah pertama = `level.narration`). */
  say?: string;
}

export interface CubeCityData {
  steps: CubeStep[];
  /** Level pengayaan yang bertanda "Tantangan". */
  challenge?: true;
}

/* ---------- batas ---------- */

/** Gedung tertinggi yang bisa dibangun anak. */
export const MAX_H = 4;
/** Tinggi kertas tampak depan & samping (satu petak lebih dari gedung l3). */
export const ROWS = 4;

/* ---------- gedung kubus ---------- */

const sum = (a: readonly number[]) => a.reduce((n, v) => n + v, 0);
export const cubes = (p: Plan): number => sum(p.map(sum));
export const emptyLike = (p: Plan): Plan => p.map((row) => row.map(() => 0));
export const samePlan = (a: Plan, b: Plan): boolean => JSON.stringify(a) === JSON.stringify(b);
export const flipX = (p: Plan): Plan => p.map((row) => [...row].reverse());
export const flipZ = (p: Plan): Plan => [...p].reverse();
export const transpose = (p: Plan): Plan => p[0]!.map((_, c) => p.map((row) => row[c]!));

/** Kolom-kolom kubus yang berbaris searah pandangan, satu daftar per kolom tampak. */
function lanes(p: Plan, side: 'depan' | 'samping'): number[][] {
  return side === 'depan' ? transpose(p) : [...p].reverse();
}
/** Tinggi tiap kolom di tampak depan / samping kanan. */
export const outline = (p: Plan, side: 'depan' | 'samping'): number[] => lanes(p, side).map((l) => Math.max(...l));

/** Tampak sebagai petak berwarna, baris 0 = paling atas di kertas. */
export function viewCells(p: Plan, side: Side, rows = ROWS): boolean[][] {
  if (side === 'atas') return p.map((row) => row.map((h) => h > 0));
  const o = outline(p, side);
  return Array.from({ length: rows }, (_, i) => o.map((h) => h >= rows - i));
}
export const area = (cells: boolean[][]): number => sum(cells.map((r) => r.filter(Boolean).length));
export const sameCells = (a: boolean[][], b: boolean[][]): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Sisi yang kena udara, termasuk bagian bawah gedung. */
export function surface(p: Plan): number {
  let n = 0;
  p.forEach((row, r) =>
    row.forEach((h, c) => {
      if (!h) return;
      n += 2;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) n += Math.max(0, h - (p[r + dr]?.[c + dc] ?? 0));
    }),
  );
  return n;
}

/* ---------- balok ---------- */

export const volume = ([p, l, t]: Box): number => p * l * t;
/** Luas satu sisi: depan, samping, atas. */
export const sides = ([p, l, t]: Box): [number, number, number] => [p * t, l * t, p * l];
export const skinOf = (b: Box): number => 2 * sum(sides(b));

export type CutWay = 'tegak' | 'datar';
/** Dua balok hasil potongan: [menara / bagian atas, sayap / bagian bawah]. */
export function pieces(w: Wing, way: CutWay): [Box, Box] {
  return way === 'tegak'
    ? [[w.a, w.depth, w.tall], [w.b, w.depth, w.low]]
    : [[w.a, w.depth, w.tall - w.low], [w.a + w.b, w.depth, w.low]];
}
export const wingVolume = (w: Wing): number => sum(pieces(w, 'tegak').map(volume));

/* ---------- jaring-jaring ---------- */

export type V3 = [x: number, y: number, z: number];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: V3, ka: number, b: V3, kb: number): V3 => add([a[0] * ka, a[1] * ka, a[2] * ka], b, kb);

/** Letak sebuah sisi di ruang: pojok kiri-atas, arah x & y kertas, arah dalam. */
export interface Pose {
  o: V3;
  u: V3;
  v: V3;
  n: V3;
}

const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > 0;

/**
 * Lipat jaring-jaring dengan `flaps[0]` sebagai alas (di y = 0). `angle` 0 =
 * masih rata, π/2 = tertutup. Sisi yang tidak tersambung = null.
 */
export function fold(flaps: Flap[], angle: number): (Pose | null)[] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const out: (Pose | null)[] = flaps.map(() => null);
  const base = flaps[0]!;
  out[0] = { o: [base.x, 0, base.y], u: [1, 0, 0], v: [0, 0, 1], n: [0, 1, 0] };
  const queue = [0];
  while (queue.length) {
    const i = queue.shift()!;
    const a = flaps[i]!;
    const P = out[i]!;
    flaps.forEach((b, j) => {
      if (out[j]) return;
      const row = overlap(a.y, a.y + a.h, b.y, b.y + b.h);
      const col = overlap(a.x, a.x + a.w, b.x, b.x + b.w);
      const along = add(P.o, P.v, b.y - a.y);
      const across = add(P.o, P.u, b.x - a.x);
      let q: Pose | null = null;
      if (row && b.x === a.x + a.w) {
        q = { o: add(along, P.u, a.w), u: mix(P.u, c, P.n, s), v: P.v, n: mix(P.n, c, P.u, -s) };
      } else if (row && b.x + b.w === a.x) {
        const u = mix(P.u, c, P.n, -s);
        q = { o: add(along, u, -b.w), u, v: P.v, n: mix(P.n, c, P.u, s) };
      } else if (col && b.y === a.y + a.h) {
        q = { o: add(across, P.v, a.h), u: P.u, v: mix(P.v, c, P.n, s), n: mix(P.n, c, P.v, -s) };
      } else if (col && b.y + b.h === a.y) {
        const v = mix(P.v, c, P.n, -s);
        q = { o: add(across, v, -b.h), u: P.u, v, n: mix(P.n, c, P.v, s) };
      }
      if (q) {
        out[j] = q;
        queue.push(j);
      }
    });
  }
  return out;
}

/** Tengah tiap petak satuan sebuah sisi yang sudah dilipat. */
export function cellsOf(f: Flap, p: Pose): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < f.w; i += 1) for (let j = 0; j < f.h; j += 1) out.push(add(add(p.o, p.u, i + 0.5), p.v, j + 0.5));
  return out;
}
const key = (v: V3) => v.map((n) => Math.round(n * 2)).join(',');

/** Semua petak permukaan balok yang berdiri di atas `flaps[0]`. */
export function shell(flaps: Flap[], [p, l, t]: Box): { at: V3; n: V3 }[] {
  const { x, y } = flaps[0]!;
  const out: { at: V3; n: V3 }[] = [];
  for (let i = 0; i < p; i += 1)
    for (let j = 0; j < l; j += 1) for (const top of [0, 1]) out.push({ at: [x + i + 0.5, top * t, y + j + 0.5], n: [0, top * 2 - 1, 0] });
  for (let k = 0; k < t; k += 1) {
    for (let i = 0; i < p; i += 1) for (const far of [0, 1]) out.push({ at: [x + i + 0.5, k + 0.5, y + far * l], n: [0, 0, far * 2 - 1] });
    for (let j = 0; j < l; j += 1) for (const far of [0, 1]) out.push({ at: [x + far * p, k + 0.5, y + j + 0.5], n: [far * 2 - 1, 0, 0] });
  }
  return out;
}

export interface Closed {
  ok: boolean;
  /** Dua sisi jatuh di tempat yang sama. */
  stacked: boolean;
  /** Petak permukaan yang tidak tertutup. */
  holes: { at: V3; n: V3 }[];
}
export function close(flaps: Flap[], box: Box): Closed {
  const poses = fold(flaps, Math.PI / 2);
  const seen = new Map<string, number>();
  poses.forEach((p, i) => p && cellsOf(flaps[i]!, p).forEach((v) => seen.set(key(v), (seen.get(key(v)) ?? 0) + 1)));
  const want = shell(flaps, box);
  const holes = want.filter((w) => !seen.has(key(w.at)));
  const stacked = [...seen.values()].some((n) => n > 1);
  return { ok: poses.every(Boolean) && !stacked && holes.length === 0 && seen.size === want.length, stacked, holes };
}

/** Pasangan sisi yang berhadapan sesudah dilipat; -1 = pasangannya belum ada. */
export function opposite(flaps: Flap[]): number[] {
  const n = fold(flaps, Math.PI / 2).map((p) => p!.n);
  return n.map((a, i) => n.findIndex((b, j) => j !== i && a.every((v, k) => Math.round(v + b[k]!) === 0)));
}

/** Jaring-jaring balok yang dipakai l8: alas, kiri, kanan, belakang, depan, atas. */
export function openFlaps([p, l, t]: Box): Flap[] {
  return [
    { x: 0, y: 0, w: p, h: l },
    { x: -t, y: 0, w: t, h: l },
    { x: p, y: 0, w: t, h: l },
    { x: 0, y: -t, w: p, h: t },
    { x: 0, y: l, w: p, h: t },
    { x: p + t, y: 0, w: p, h: l },
  ];
}
/** Warna tiap sisi `openFlaps` = nomor urut di `sides()` (depan, samping, atas). */
export const OPEN_PAIR = [2, 1, 1, 0, 0, 2] as const;

/* ---------- jawaban angka ---------- */

/** Isi tiap kotak angka, berurutan. Kotak terakhir selalu jawaban soalnya. */
export function answers(t: CubeTask, way: CutWay = 'tegak'): number[] {
  switch (t.kind) {
    case 'count':
      return [cubes(t.plan)];
    case 'fill':
    case 'box':
      return [volume(t.box)];
    case 'cut': {
      const v = pieces(t.wing, way).map(volume);
      return [...v, sum(v)];
    }
    case 'joint':
      return [wingVolume(t.wing)];
    case 'open':
      return [...sides(t.box), skinOf(t.box)];
    case 'coat':
      return [skinOf(t.box)];
    case 'skin':
      return [surface(t.plan)];
    default:
      return [];
  }
}

/* ---------- salahnya di mana ---------- */

/**
 * Kalimat umpan balik. Tulisan di layar = persis yang diucapkan, dan selalu
 * BENAR untuk jawaban yang memicunya (bukan tebakan).
 */
export const CUBE_LINES = {
  hidden: 'Ada kubus yang belum terhitung. Coba putar gedungnya.',
  extra: 'Kebanyakan. Satu kubus dihitung satu kali saja.',
  turn: 'Gedungnya menghadap ke arah lain. Lihat tulisan depan.',
  raise: 'Tingginya belum sama dengan denah.',
  mirror: 'Kiri dan kanannya terbalik. Coba lihat lagi.',
  tallest: 'Yang di belakang tertutup. Cukup warnai yang paling tinggi.',
  view: 'Belum sama. Putar gedungnya ke sisi itu.',
  depan: 'Tampak depannya belum cocok.',
  samping: 'Tampak sampingnya belum cocok.',
  atas: 'Tampak atasnya belum cocok.',
  added: 'Itu baru dijumlahkan. Volume itu isi seluruh gedung.',
  floor: 'Itu baru satu lantai.',
  volume: 'Volumenya belum pas. Hitung isi satu lantai dulu.',
  piece: 'Volume potongan ini belum pas. Hitung lagi.',
  total: 'Potongannya sudah benar. Jumlahkan sekali lagi.',
  twice: 'Ada bagian yang terhitung dua kali.',
  whole: 'Gedungnya tidak penuh. Ada bagian yang kosong.',
  joint: 'Belum pas. Coba bayangkan gedungnya dipotong dua.',
  stack: 'Dua sisinya bertumpuk, jadi ada yang bolong.',
  gap: 'Belum tertutup rapat. Masih ada yang bolong.',
  face: 'Luas sisi ini belum pas. Hitung petaknya.',
  half: 'Tiap sisi punya kembaran di seberangnya.',
  bottom: 'Sisi bawahnya belum ikut dicat.',
  inside: 'Itu volumenya. Yang dicat cuma bagian luarnya.',
  paint: 'Belum pas. Ada enam sisi yang dicat.',
} as const;
export type CubeFault = keyof typeof CUBE_LINES;

/** Kalimat di tengah langkah (sesudah kotaknya penuh / terpotong / terbuka). */
export const CUBE_ASK = {
  fill: 'Sekarang tulis volumenya.',
  cut: 'Tulis volume tiap potongan, lalu jumlahnya.',
  open: 'Tulis luas satu sisi tiap warna, lalu luas semuanya.',
} as const;

const coatFault = (n: number, half: number, top: number, vol: number): CubeFault =>
  n === half ? 'half' : n === vol ? 'inside' : n === 2 * half - top ? 'bottom' : 'paint';

/** Nama kesalahan untuk isian ke-`i` yang salah berisi `n`. */
export function numberFault(t: CubeTask, i: number, n: number): CubeFault {
  switch (t.kind) {
    case 'count':
      return n < cubes(t.plan) ? 'hidden' : 'extra';
    case 'fill':
    case 'box':
      return n === sum(t.box) ? 'added' : n === t.box[0] * t.box[1] ? 'floor' : 'volume';
    case 'cut':
      return i === 2 ? 'total' : 'piece';
    case 'joint': {
      const w = t.wing;
      const wide = (w.a + w.b) * w.depth;
      return n === wide * w.low + w.a * w.depth * w.tall ? 'twice' : n === wide * w.tall ? 'whole' : 'joint';
    }
    case 'open':
    case 'coat': {
      if (t.kind === 'open' && i < 3) return 'face';
      const s = sides(t.box);
      return coatFault(n, sum(s), s[2], volume(t.box));
    }
    case 'skin': {
      const s = (['depan', 'samping', 'atas'] as const).map((v) => area(viewCells(t.plan, v)));
      return coatFault(n, sum(s), s[2]!, cubes(t.plan));
    }
    default:
      return 'volume';
  }
}

/** null = gedungnya persis seperti denah. */
export function raiseFault(plan: Plan, built: Plan): CubeFault | null {
  if (samePlan(plan, built)) return null;
  const turned = [flipX(plan), flipZ(plan), flipX(flipZ(plan)), transpose(plan)];
  return turned.some((p) => samePlan(p, built)) ? 'turn' : 'raise';
}
/** Kotak pertama yang tingginya belum benar. */
export function firstWrong(plan: Plan, built: Plan): [number, number] | null {
  for (let r = plan.length - 1; r >= 0; r -= 1) for (let c = 0; c < plan[r]!.length; c += 1) if (plan[r]![c] !== built[r]![c]) return [r, c];
  return null;
}

export function matchFault(plan: Plan, built: Plan): Side | null {
  return (['depan', 'samping', 'atas'] as const).find((s) => !sameCells(viewCells(plan, s), viewCells(built, s))) ?? null;
}

export function viewFault(plan: Plan, side: Side, painted: boolean[][]): CubeFault | null {
  const want = viewCells(plan, side);
  if (sameCells(want, painted)) return null;
  if (sameCells(want.map((r) => [...r].reverse()), painted)) return 'mirror';
  if (side === 'atas') return 'view';
  // Tinggi gedung yang sebaris dijumlahkan, padahal yang di belakang tertutup.
  const o = outline(plan, side);
  const over = lanes(plan, side).some((l, c) => {
    const high = painted.filter((r) => r[c]).length;
    return high > o[c]! && high === Math.min(ROWS, sum(l));
  });
  return over ? 'tallest' : 'view';
}

/** Kalimat umpan balik & lanjutan yang mungkin terdengar di sebuah langkah. */
export function cubeLines(t: CubeTask): string[] {
  const L = CUBE_LINES;
  const coat = [L.half, L.bottom, L.inside, L.paint];
  switch (t.kind) {
    case 'count':
      return [L.hidden, L.extra];
    case 'raise':
      return [L.turn, L.raise];
    case 'view':
      return t.side === 'atas' ? [L.mirror, L.view] : [L.mirror, L.tallest, L.view];
    case 'match':
      return [L.depan, L.samping, L.atas];
    case 'fill':
      return [CUBE_ASK.fill, L.added, L.floor, L.volume];
    case 'box':
      return [L.added, L.floor, L.volume];
    case 'cut':
      return [CUBE_ASK.cut, L.piece, L.total];
    case 'joint':
      return [L.twice, L.whole, L.joint];
    case 'net':
      return [L.stack, L.gap];
    case 'open':
      return [CUBE_ASK.open, L.face, ...coat];
    case 'coat':
    case 'skin':
      return coat;
  }
}

/** Gedung lain dengan tiga tampak yang sama (dipakai builder & CI). */
export function sameViews(plan: Plan, limit = 2): Plan[] {
  const cells: [number, number][] = [];
  plan.forEach((row, r) => row.forEach((h, c) => h > 0 && cells.push([r, c])));
  const front = outline(plan, 'depan');
  const side = [...outline(plan, 'samping')].reverse();
  const out: Plan[] = [];
  const now = emptyLike(plan);
  const walk = (i: number) => {
    if (out.length >= limit) return;
    if (i === cells.length) {
      if (matchFault(plan, now) === null) out.push(now.map((r) => [...r]));
      return;
    }
    const [r, c] = cells[i]!;
    for (let h = 1; h <= Math.min(front[c]!, side[r]!); h += 1) {
      now[r]![c] = h;
      walk(i + 1);
    }
    now[r]![c] = 0;
  };
  walk(0);
  return out;
}
