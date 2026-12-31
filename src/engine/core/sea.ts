/**
 * Satu-satunya sumber logika template `sea-chart` (Kapal Penjelajah, `sd3`):
 * peta laut berpetak, titik koordinat, cermin, titik belok, dan kedalaman.
 * Dipakai template, builder `games/sd3/kapal-penjelajah.ts`,
 * `scripts/check-sea-levels.mjs` (CI), dan skrip narasi.
 *
 * Inti permainannya: posisi kapal BARU tertulis di buku log sesudah jangkar
 * dibuang. Jangan menampilkan koordinat selagi kapal ditarik: soalnya jadi
 * tinggal menyamakan dua tulisan.
 *
 * Titik selalu [mendatar, tegak]. BUKAN arah mata angin (itu Kurir Kompas).
 */

export type Pt = [number, number];

/** `petak` = A–F × 1–6 · `satu` = 0–6 (angka positif) · `empat` = −4 … 4. */
export type SeaGrid = 'petak' | 'satu' | 'empat';
export const RANGE: Record<SeaGrid, [number, number]> = { petak: [1, 6], satu: [0, 6], empat: [-4, 4] };

/** Garis cermin: `tegak` = garis x = 0 (kiri ↔ kanan), `datar` = garis y = 0. */
export type Mirror = 'tegak' | 'datar';

export type MarkId = 'pulau' | 'mercusuar' | 'pelampung' | 'peti';
export interface SeaMark {
  id: MarkId;
  at: Pt;
}

export interface Twin {
  axis: Mirror;
  from: Pt;
  /** Yang muncul di titik kembarannya sesudah benar. */
  shows: 'pelampung' | 'kunci';
}

export type SeaTask =
  /** Tarik kapal ke `target`. `mirror`: kembaran `from` di seberang garis. */
  | { kind: 'place'; grid: SeaGrid; start: Pt; target: Pt; marks: SeaMark[]; mirror?: Twin }
  /**
   * Tulis letak `target`. Polos = benda yang terlihat di peta; `shift` = sesudah
   * bergeser dari `from`; `mirror` = kembaran `from`.
   */
  | { kind: 'write'; grid: SeaGrid; target: Pt; marks: SeaMark[]; shift?: { from: Pt; by: Pt }; mirror?: Twin }
  /** Tulis titik belok; kapal hanya berlayar mendatar atau tegak. */
  | { kind: 'route'; start: Pt; goal: Pt; reefs: Pt[]; turns: 1 | 2 }
  /** Kapal selam (langsung ke `target`) atau kait derek (`by` = naik/turun). */
  | { kind: 'dive'; tool: 'selam' | 'kait'; start: number; target: number; by?: number; chest?: true }
  /** Urutkan dari yang paling dalam. */
  | { kind: 'order'; levels: number[] }
  /** Jarak dua benda, satu di atas dan satu di bawah permukaan laut. */
  | { kind: 'gap'; top: number; bottom: number; choices: number[] };

export interface SeaStep {
  task: SeaTask;
  /** Kalimat langkah ke-2 dst. (langkah pertama = `level.narration`). */
  say?: string;
}

export interface SeaChartData {
  steps: SeaStep[];
  /** Level pengayaan: tanda "Tantangan" di layar. */
  challenge?: true;
}

/* ---------- kedalaman (meter) ---------- */

export const TOP = 30;
export const FLOOR = -60;
export const STEP_M = 10;

/* ---------- tulisan ---------- */

export const num = (n: number): string => (n < 0 ? `−${-n}` : String(n));
export const letter = (x: number): string => String.fromCharCode(64 + x);
/** Satu isian di papan tulis: huruf untuk kolom petak, selain itu bilangan. */
export const keyText = (grid: SeaGrid, axis: 0 | 1, v: number): string => (grid === 'petak' && axis === 0 ? letter(v) : num(v));
export const ptText = (grid: SeaGrid, [x, y]: Pt): string => (grid === 'petak' ? `${letter(x)}${y}` : `(${num(x)}, ${num(y)})`);
export const valuesOf = (grid: SeaGrid): number[] => {
  const [a, b] = RANGE[grid];
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
};

/* ---------- hitungan ---------- */

export const same = (a: Pt, b: Pt): boolean => a[0] === b[0] && a[1] === b[1];
export const inside = (grid: SeaGrid, p: Pt): boolean => p.every((v) => v >= RANGE[grid][0] && v <= RANGE[grid][1]);
export const mirrorPt = (axis: Mirror, [x, y]: Pt): Pt => (axis === 'tegak' ? [x === 0 ? 0 : -x, y] : [x, y === 0 ? 0 : -y]);

export type RouteFault = 'reef' | 'crook';
/**
 * Layarkan kapal lewat titik-titik belok. `path` = titik yang benar-benar
 * disinggahi, berhenti tepat di karang atau sebelum ruas yang miring.
 */
export function sail(t: Extract<SeaTask, { kind: 'route' }>, turns: Pt[]): { path: Pt[]; fault: RouteFault | null } {
  const path: Pt[] = [t.start];
  let at = t.start;
  for (const next of [...turns, t.goal]) {
    if (same(next, at)) continue;
    if (next[0] !== at[0] && next[1] !== at[1]) return { path, fault: 'crook' };
    const d: Pt = [Math.sign(next[0] - at[0]), Math.sign(next[1] - at[1])];
    let p = at;
    while (!same(p, next)) {
      p = [p[0] + d[0], p[1] + d[1]];
      if (t.reefs.some((r) => same(r, p))) return { path: [...path, p], fault: 'reef' };
    }
    path.push(next);
    at = next;
  }
  return { path, fault: null };
}

/** Semua cara menulis `turns` titik belok yang sampai. */
export function solutions(t: Extract<SeaTask, { kind: 'route' }>, turns: 1 | 2 = t.turns): Pt[][] {
  const vals = valuesOf('empat');
  const all: Pt[] = vals.flatMap((x) => vals.map((y): Pt => [x, y]));
  if (turns === 1) return all.filter((p) => !sail(t, [p]).fault).map((p) => [p]);
  // Titik pertama harus segaris dengan kapal, jadi tidak perlu 81 × 81.
  return all
    .filter((a) => a[0] === t.start[0] || a[1] === t.start[1])
    .flatMap((a) => all.filter((b) => !sail(t, [a, b]).fault).map((b) => [a, b]));
}

/* ---------- salahnya di mana ---------- */

export type PointFault = 'swapPetak' | 'swap' | 'sign' | 'count' | 'axis' | 'dist' | 'place' | 'write';

/** Kesalahan khas yang paling cocok dengan titik `p`; hanya dipanggil kalau `p` salah. */
export function pointFault(t: Extract<SeaTask, { kind: 'place' | 'write' }>, p: Pt): PointFault {
  const g = t.target;
  if (t.mirror) {
    if (same(p, mirrorPt(t.mirror.axis === 'tegak' ? 'datar' : 'tegak', t.mirror.from))) return 'axis';
    const [keep, flip] = t.mirror.axis === 'tegak' ? [1, 0] : [0, 1];
    if (p[keep!] === g[keep!] && Math.sign(p[flip!]!) === Math.sign(g[flip!]!)) return 'dist';
    return t.kind;
  }
  if (t.kind === 'write' && t.shift) {
    const short = (i: 0 | 1) => g[i] - Math.sign(t.shift!.by[i]);
    const off = ([0, 1] as const).map((i) => (p[i] === g[i] ? 0 : p[i] === short(i) ? 1 : 2));
    if (Math.max(...off) === 1) return 'count';
  }
  if (p[0] === g[1] && p[1] === g[0]) return t.grid === 'petak' ? 'swapPetak' : 'swap';
  if (Math.abs(p[0]) === Math.abs(g[0]) && Math.abs(p[1]) === Math.abs(g[1])) return 'sign';
  return t.kind;
}

export type DiveFault = 'back' | 'deep' | 'high';
export function diveFault(t: Extract<SeaTask, { kind: 'dive' }>, at: number): DiveFault {
  if (Math.sign(at - t.start) !== Math.sign(t.target - t.start)) return 'back';
  return at < t.target ? 'deep' : 'high';
}

export const gapAnswer = (t: Extract<SeaTask, { kind: 'gap' }>): number => t.top - t.bottom;
export const deepFirst = (levels: readonly number[]): number[] => [...levels].sort((a, b) => a - b);

/**
 * Kalimat umpan balik. Tulisan di layar = persis yang diucapkan; letak kapal
 * yang sebenarnya ditulis dengan angka di buku log, bukan di kalimatnya.
 */
export const SEA_LINES = {
  place: 'Belum di sana. Lihat letak kapalmu di buku log.',
  write: 'Belum cocok. Titik yang kamu tulis ada di bendera.',
  swapPetak: 'Terbalik. Hurufnya mendatar, angkanya tegak.',
  swap: 'Terbalik. Angka pertama mendatar, yang kedua tegak.',
  sign: 'Lihat tandanya. Negatif ada di kiri atau di bawah nol.',
  count: 'Hampir! Petak awal jangan ikut dihitung.',
  axis: 'Itu seberang garis yang satunya.',
  dist: 'Jaraknya ke garis harus sama.',
  back: 'Arahnya terbalik.',
  deep: 'Terlalu dalam.',
  high: 'Terlalu tinggi.',
  order: 'Masih ada yang lebih dalam dari itu.',
  reef: 'Kena karang! Coba titik belok yang lain.',
  crook: 'Kapalnya cuma bisa lurus, mendatar atau tegak.',
} as const;

/** Kalimat umpan balik yang mungkin terdengar di sebuah langkah. */
export function seaLines(t: SeaTask): string[] {
  const L = SEA_LINES;
  switch (t.kind) {
    case 'place':
    case 'write': {
      if (t.mirror) return [L[t.kind], L.axis, L.dist];
      const out: string[] = [L[t.kind], t.grid === 'petak' ? L.swapPetak : L.swap];
      if (t.grid === 'empat') out.push(L.sign);
      if (t.kind === 'write' && t.shift) out.push(L.count);
      return out;
    }
    case 'route':
      return [L.reef, L.crook];
    case 'dive':
      return [L.back, L.deep, L.high];
    case 'order':
      return [L.order];
    case 'gap':
      return [];
  }
}
