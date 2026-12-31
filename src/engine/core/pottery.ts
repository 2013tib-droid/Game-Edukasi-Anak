import type { PaintColor } from '@/engine/core/paint';

/**
 * BENGKEL GERABAH (`pottery`, SD Kelas 3 & 4 · Seni Rupa, 2026-12-31) — SATU
 * sumber untuk bentuk pot, aturan tekanan jari, bentuk contoh, motif, dan
 * kalimatnya. Murni tanpa DOM: dipakai template, config, pemeriksa CI
 * (`scripts/check-pottery-levels.mjs`), dan `scripts/extract-narration.mjs`.
 *
 * Satu pot = 32 cincin (jari-jari dari dasar ke bibir) + tinggi. Satuannya
 * bebas: lebar terbesar 100, tinggi terbesar 116.
 */

export const RINGS = 32;
export const R_MIN = 9;
export const R_MAX = 50;
/** Tiga tingkat tinggi di langkah bebas. */
export const HEIGHTS = [60, 85, 110] as const;
export const H_MAX = 116;

/** Tekukan terbesar antar tiga cincin bertetangga — di atas ini terbaca "bergerigi". */
export const MAX_BEND = 2;
/** Mirip contoh mulai angka ini. */
export const MATCH = 0.9;
/** Pita glasir satu sentuhan: ± sekian cincin. */
export const PAINT_SPAN = 2;
export const MAX_BANDS = 3;

const SIGMA = 2.5;
const REACH = 4.5;
const PULL = 0.08;
const SMOOTH = 0.12;

/* ---------- bentuk ---------- */

/** Titik kendali: [tinggi 0..1, jari-jari]. */
export type Profile = readonly (readonly [number, number])[];

const clampR = (v: number) => Math.max(R_MIN, Math.min(R_MAX, v));

/** Kubik Hermite ke 32 cincin; kemiringan nol di puncak & lembah (tanpa lonjakan). */
export function profile(p: Profile): number[] {
  const last = p.length - 1;
  return Array.from({ length: RINGS }, (_, i) => {
    const t = i / (RINGS - 1);
    let k = 0;
    while (k < last - 1 && t > p[k + 1]![0]) k += 1;
    const [ta, ra] = p[k]!;
    const [tb, rb] = p[k + 1]!;
    const h = tb - ta;
    const u = (t - ta) / h;
    const s = (rb - ra) / h;
    let m1 = s;
    let m2 = s;
    if (k > 0) {
      const [tz, rz] = p[k - 1]!;
      m1 = (ra - rz) * (rb - ra) <= 0 ? 0 : (rb - rz) / (tb - tz);
    }
    if (k < last - 1) {
      const [tc, rc] = p[k + 2]!;
      m2 = (rb - ra) * (rc - rb) <= 0 ? 0 : (rc - ra) / (tc - ta);
    }
    const u2 = u * u;
    const u3 = u2 * u;
    return clampR((2 * u3 - 3 * u2 + 1) * ra + (u3 - 2 * u2 + u) * h * m1 + (3 * u2 - 2 * u3) * rb + (u3 - u2) * h * m2);
  });
}

export type PotShapeId =
  | 'mangkuk'
  | 'gelas'
  | 'piring-dalam'
  | 'pot-bunga'
  | 'cobek'
  | 'vas'
  | 'gentong'
  | 'guci'
  | 'tempayan'
  | 'botol';

export interface PotShape {
  name: string;
  h: number;
  p: Profile;
}

/**
 * Bentuk contoh. Hanya benda yang BULAT DIPUTAR — kendi bercerat atau cangkir
 * bergagang tak bisa dibuat di roda. Mengubahnya = jalankan pemeriksa CI-nya.
 */
export const POT_SHAPES: Record<PotShapeId, PotShape> = {
  mangkuk: { name: 'mangkuk', h: 50, p: [[0, 17], [0.12, 19], [0.45, 37], [0.8, 46], [1, 48]] },
  gelas: { name: 'gelas', h: 82, p: [[0, 21], [0.1, 22], [0.55, 25], [1, 31]] },
  'piring-dalam': { name: 'piring dalam', h: 34, p: [[0, 22], [0.2, 26], [0.6, 42], [1, 50]] },
  'pot-bunga': { name: 'pot bunga', h: 78, p: [[0, 23], [0.4, 30], [0.74, 37], [0.88, 43], [1, 44]] },
  cobek: { name: 'cobek', h: 34, p: [[0, 33], [0.3, 40], [0.7, 46], [1, 46]] },
  vas: { name: 'vas', h: 112, p: [[0, 20], [0.32, 37], [0.72, 15], [0.85, 15], [1, 25]] },
  gentong: { name: 'gentong', h: 100, p: [[0, 26], [0.5, 47], [0.85, 35], [1, 37]] },
  guci: { name: 'guci', h: 108, p: [[0, 18], [0.55, 42], [0.84, 21], [0.92, 20], [1, 25]] },
  tempayan: { name: 'tempayan', h: 78, p: [[0, 24], [0.5, 49], [0.82, 40], [1, 45]] },
  botol: { name: 'botol', h: H_MAX, p: [[0, 25], [0.35, 33], [0.62, 14], [0.88, 11], [1, 14]] },
};

export type LumpId = 'contoh' | 'pendek-lebar' | 'tinggi-ramping' | 'bulat' | 'mengecil-atas' | 'mengecil-bawah';

/** Gumpalan awal. `contoh` dipakai semua level bercontoh (tingginya ikut contohnya). */
export const LUMPS: Record<LumpId, { h: number; p: Profile }> = {
  contoh: { h: 85, p: [[0, 30], [0.5, 33], [0.85, 29], [1, 22]] },
  'pendek-lebar': { h: 60, p: [[0, 36], [0.5, 41], [0.85, 37], [1, 30]] },
  'tinggi-ramping': { h: 110, p: [[0, 22], [0.5, 25], [0.85, 22], [1, 17]] },
  bulat: { h: 85, p: [[0, 24], [0.5, 40], [1, 24]] },
  'mengecil-atas': { h: 85, p: [[0, 40], [0.5, 34], [1, 18]] },
  'mengecil-bawah': { h: 85, p: [[0, 20], [0.5, 31], [1, 38]] },
};

export interface MotifBand {
  ring: number;
  motif: MotifId;
}

export interface Pot {
  r: number[];
  h: number;
  /** Glasir per cincin; null = tanah liat polos. */
  color: (PaintColor | null)[];
  bands: MotifBand[];
  fired: boolean;
}

export function newPot(p: Profile, h: number): Pot {
  return { r: profile(p), h, color: Array.from({ length: RINGS }, () => null), bands: [], fired: false };
}

export function clonePot(p: Pot): Pot {
  return { r: [...p.r], h: p.h, color: [...p.color], bands: p.bands.map((b) => ({ ...b })), fired: p.fired };
}

/* ---------- jari di tanah liat ---------- */

export function maxBend(r: readonly number[]): number {
  let m = 0;
  for (let i = 1; i < r.length - 1; i += 1) m = Math.max(m, Math.abs(r[i - 1]! - 2 * r[i]! + r[i + 1]!));
  return m;
}

/**
 * Ratakan HANYA cincin yang menekuk terlalu tajam. Dua jalan pintas sudah
 * dicoba dan gagal: tanpa ini tekanan acak menghasilkan tepi bergerigi, dan
 * menghaluskan seluruh pot tiap frame membuat leher vas meleleh saat anak cuma
 * menahan dasarnya. Rata-rata tetangga tak pernah bisa keluar dari batas.
 */
export function settle(r: number[]): number[] {
  for (let pass = 0; pass < 60; pass += 1) {
    const o = [...r];
    let sharp = false;
    for (let i = 1; i < r.length - 1; i += 1) {
      const d = (o[i - 1]! + o[i + 1]!) / 2 - o[i]!;
      if (Math.abs(d) * 2 > MAX_BEND) {
        sharp = true;
        r[i] = o[i]! + d * 0.6;
      }
    }
    if (!sharp) break;
  }
  return r;
}

const weight = (i: number, ring: number) => {
  const d = Math.abs(i - ring);
  return d > REACH ? 0 : Math.exp((-d * d) / (2 * SIGMA * SIGMA));
};

/** Tujuan jari: satu jari-jari untuk semua cincin di sekitarnya, atau satu per cincin. */
export type Target = number | readonly number[];

/** Dinding di sekitar `ring` mendatangi `target`. `dt` detik. Mengembalikan array baru. */
export function press(r: readonly number[], ring: number, target: Target, dt: number): number[] {
  const frames = Math.min(Math.max(dt, 0), 0.05) * 60;
  const pull = 1 - (1 - PULL) ** frames;
  const soft = 1 - (1 - SMOOTH) ** frames;
  const goal = (i: number) => clampR(typeof target === 'number' ? target : target[i]!);
  const q = r.map((v, i) => v + (goal(i) - v) * pull * weight(i, ring));
  const out = q.map((v, i) => {
    const w = weight(i, ring);
    if (!w) return v;
    const a = q[Math.max(0, i - 1)]!;
    const b = q[Math.min(RINGS - 1, i + 1)]!;
    return clampR(v + ((a + b) / 2 - v) * soft * w);
  });
  return settle(out);
}

/** Satu sentuhan jari: sisinya dan cara membacanya dikunci saat jari turun. */
export interface Grip {
  side: 1 | -1;
  /** null = mulai di dinding/di luar (target = jarak jari); selain itu bentuk saat disentuh. */
  from: number[] | null;
  x0: number;
}

/** Jarak dari dinding yang masih dianggap memegang dinding. */
const WALL = 12;

/** `x` = jarak bertanda dari sumbu, `ring` = tinggi jari. */
export function gripAt(r: readonly number[], x: number, ring: number): Grip {
  const inside = r[Math.round(ring)]! - Math.abs(x) > WALL;
  return { side: x < 0 ? -1 : 1, from: inside ? [...r] : null, x0: x };
}

/**
 * Jari-jari tujuan. Anak pasti menyentuh TENGAH pot; kalau jarak dari sumbu
 * dipakai mentah, perutnya langsung tergencet. Jadi di dalam badan yang
 * dihitung GESERAN jarinya: menjauhi sumbu = membesar, mendekat = mengecil.
 * Tujuannya PER CINCIN (bentuk saat disentuh + geseran) — satu angka untuk
 * semua cincin meratakan badan yang miring walau jarinya diam.
 */
export function gripTarget(g: Grip, x: number): Target {
  if (!g.from) return Math.max(0, x * g.side);
  const move = (x - g.x0) * g.side;
  return g.from.map((v) => v + move);
}

/** 1 = sama persis. */
export function similarity(a: readonly number[], b: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < RINGS; i += 1) sum += Math.abs(a[i]! - b[i]!);
  return 1 - sum / RINGS / (R_MAX - R_MIN);
}

/* ---------- motif ---------- */

export type MotifId = 'garis' | 'titik' | 'gelombang' | 'tumpal' | 'daun';
export const MOTIFS: readonly MotifId[] = ['garis', 'titik', 'gelombang', 'tumpal', 'daun'];

/**
 * Goresan satu keping motif di kotak 0..1 (u ke samping, v ke atas). Titiknya
 * rapat karena tiap titik dilengkungkan mengikuti badan pot.
 */
export interface MotifStroke {
  pts: [number, number][];
  /** true = bidang terisi; angka = tebal garis (bagian dari tinggi keping). */
  fill?: true;
  width?: number;
}

const seg = (a: [number, number], b: [number, number], n = 5): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);

/** Helai daun runcing dari pangkal ke ujung. */
const leaf = (from: [number, number], to: [number, number], fat: number): [number, number][] => {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const at = (t: number, side: 1 | -1): [number, number] => {
    const w = side * fat * Math.sin(Math.PI * t ** 0.8);
    return [from[0] + dx * t - dy * w, from[1] + dy * t + dx * w];
  };
  const up = Array.from({ length: 9 }, (_, i) => at(i / 8, 1));
  const down = Array.from({ length: 7 }, (_, i) => at((7 - i) / 8, -1));
  return [...up, ...down];
};

export const MOTIF_ART: Record<MotifId, MotifStroke[]> = {
  garis: [
    { pts: seg([0, 0.92], [1, 0.92]), width: 0.1 },
    { pts: seg([0, 0.08], [1, 0.08]), width: 0.1 },
    { pts: seg([0.1, 0.26], [0.4, 0.74]), width: 0.13 },
    { pts: seg([0.6, 0.26], [0.9, 0.74]), width: 0.13 },
  ],
  titik: [
    {
      pts: Array.from({ length: 14 }, (_, i) => [
        0.5 + 0.29 * Math.cos((i / 14) * Math.PI * 2),
        0.5 + 0.29 * Math.sin((i / 14) * Math.PI * 2),
      ]),
      fill: true,
    },
  ],
  gelombang: [0.3, 0.7].map((v) => ({
    pts: Array.from({ length: 13 }, (_, i) => [i / 12, v + 0.16 * Math.sin((i / 12) * Math.PI * 2)] as [number, number]),
    width: 0.13,
  })),
  tumpal: [
    { pts: [...seg([0.04, 0.12], [0.96, 0.12]), ...seg([0.96, 0.12], [0.5, 0.92]), ...seg([0.5, 0.92], [0.04, 0.12])], fill: true },
  ],
  daun: [
    { pts: seg([0.5, 0.05], [0.5, 0.42]), width: 0.09 },
    { pts: leaf([0.5, 0.4], [0.5, 0.98], 0.3), fill: true },
    { pts: leaf([0.5, 0.2], [0.04, 0.66], 0.26), fill: true },
    { pts: leaf([0.5, 0.2], [0.96, 0.66], 0.26), fill: true },
  ],
};

/** Tinggi satu pita motif — tiga pita tetap muat di cobek yang pendek. */
export const bandHeight = (h: number) => Math.min(17, h * 0.3);

/**
 * Tambah pita motif. Paling banyak tiga; ketukan yang menimpa pita lama atau
 * ketukan keempat MENGGANTI pita terdekat — tak pernah menolak anak.
 */
export function addBand(bands: readonly MotifBand[], ring: number, motif: MotifId, h: number): MotifBand[] {
  const overlap = (bandHeight(h) / h) * (RINGS - 1) * 0.7;
  let near = -1;
  bands.forEach((b, i) => {
    if (near < 0 || Math.abs(b.ring - ring) < Math.abs(bands[near]!.ring - ring)) near = i;
  });
  const replace = near >= 0 && (bands.length >= MAX_BANDS || Math.abs(bands[near]!.ring - ring) < overlap);
  return [...bands.filter((_, i) => !(replace && i === near)), { ring, motif }];
}

/** Warnai pita di sekitar `ring`. Mengubah array di tempat. */
export function paintRing(color: (PaintColor | null)[], ring: number, c: PaintColor): void {
  const at = Math.round(ring);
  for (let i = Math.max(0, at - PAINT_SPAN); i <= Math.min(RINGS - 1, at + PAINT_SPAN); i += 1) color[i] = c;
}

/* ---------- data level ---------- */

export type PotteryStep =
  | { kind: 'bentuk'; mode: 'bebas'; lump: LumpId; say?: string }
  | { kind: 'bentuk'; mode: 'contoh'; shape: PotShapeId; say?: string }
  | { kind: 'warna'; say?: string }
  | { kind: 'motif'; say?: string }
  | { kind: 'bakar'; say?: string }
  | { kind: 'rak'; say?: string };

export interface PotteryData {
  steps: PotteryStep[];
  /** Tempat pot ini di rak sesi (0..6). 0 mengosongkan rak lebih dulu. */
  shelf: number;
  /** Lima warna glasir level ini. */
  colors: PaintColor[];
  /** Hewan pemesan (id item registry) — hanya level bercontoh. */
  customer?: string;
  /** Kalimat selipan sesudah karya jadi. */
  fact?: string;
}

/** Glasir yang boleh dipakai. Tanpa ungu, tanpa oranye (terbaca sama dengan kuning). */
export const GLAZES: readonly PaintColor[] = ['merah', 'kuning', 'biru', 'hijau', 'putih', 'cokelat', 'biru-muda'];

export const POTTERY_LINES = {
  /** "✓ Sudah" ditekan saat bentuknya masih jauh dari contoh. */
  near: 'Sedikit lagi, ikuti garisnya ya!',
};

/** Pot contoh pengisi rak kalau karya sesi hilang (halaman dimuat ulang). */
export function samplePot(slot: number): Pot {
  const ids: PotShapeId[] = ['gentong', 'mangkuk', 'vas', 'pot-bunga', 'guci', 'tempayan', 'botol'];
  const s = POT_SHAPES[ids[slot % ids.length]!];
  const pot = newPot(s.p, s.h);
  const c = GLAZES[(slot * 2) % GLAZES.length]!;
  paintRing(pot.color, 8, c);
  paintRing(pot.color, 12, c);
  if (slot % 2) pot.bands = [{ ring: 20, motif: MOTIFS[slot % MOTIFS.length]! }];
  pot.fired = true;
  return pot;
}
