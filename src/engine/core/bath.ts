import { seeded } from '@/engine/core/collage';
import type { SceneId } from '@/engine/core/types';

/**
 * MANDI BUSA (`bubble-bath`) — SATU sumber aturan: tahap, ambang bersih, ukuran
 * kuas, titik periksa, letak wajah tiap subjek, noda lumpur, dan kalimat tetap.
 * Dipakai template `BubbleBath.tsx`, pelukisnya `ui/bathPainter.ts`, config
 * `games/tk/mandi-busa.ts`, pemeriksa CI `check-bath-levels.mjs`, dan
 * `extract-narration.mjs`.
 *
 * Game ini REFRESHING, bukan soal (keputusan pemilik): tidak ada salah, waktu,
 * skor, maupun petunjuk bertingkat. Jangan menambah pertanyaan di sini.
 */

/** Tahap mandi, dan urutannya memang harus begini. */
export type BathStage = 'gosok' | 'siram' | 'handuk' | 'hias';
export const BATH_ORDER: readonly BathStage[] = ['gosok', 'siram', 'handuk', 'hias'];

export type BathAnimal =
  | 'elephant'
  | 'duck'
  | 'panda'
  | 'bear'
  | 'cow'
  | 'horse'
  | 'monkey'
  | 'rabbit'
  | 'lion'
  | 'penguin'
  | 'goat'
  | 'tiger';
export type BathVehicle = 'car' | 'bus' | 'truck' | 'tractor' | 'jeep';
export type BathWho = BathAnimal | BathVehicle;

export type DecorId = 'pita' | 'topi' | 'kalung' | 'kacamata' | 'bunga' | 'mahkota';

type Pt = readonly [number, number];

/**
 * Letak bagian wajah, dalam pecahan gambar (0..1 lebar, 0..1 tinggi), diukur
 * dari seninya. Dipakai supaya lumpur & busa tak pernah menutup mata dan mulut
 * (hewannya tetap terlihat senang), dan supaya hiasan yang DIKETUK langsung
 * mendarat di tempat yang pantas. Ganti seni = ukur ulang barisnya.
 */
export interface BathFace {
  eyes: readonly [Pt, Pt];
  mouth: Pt;
  /** Puncak kepala. */
  top: Pt;
  /** Lebar kepala, pecahan lebar gambar. */
  headW: number;
  /** Tengah leher/dada: tempat kalung. */
  neck: Pt;
}

export interface BathBody {
  /** Ukuran asli gambarnya (piksel) — cuma perbandingannya yang dipakai. */
  size: readonly [number, number];
  /** Kendaraan tidak punya wajah. */
  face?: BathFace;
}

const face = (l: Pt, r: Pt, mouth: Pt, top: Pt, headW: number, neck: Pt): BathFace => ({ eyes: [l, r], mouth, top, headW, neck });

export const BATH_BODY: Record<BathWho, BathBody> = {
  elephant: { size: [397, 512], face: face([0.345, 0.315], [0.627, 0.315], [0.53, 0.47], [0.5, 0.07], 0.52, [0.5, 0.58]) },
  duck: { size: [380, 512], face: face([0.577, 0.296], [0.83, 0.275], [0.77, 0.39], [0.61, 0.06], 0.58, [0.66, 0.56]) },
  panda: { size: [482, 512], face: face([0.285, 0.346], [0.56, 0.37], [0.42, 0.465], [0.42, 0.08], 0.7, [0.42, 0.58]) },
  bear: { size: [386, 512], face: face([0.4, 0.29], [0.745, 0.3], [0.555, 0.385], [0.56, 0.07], 0.62, [0.55, 0.55]) },
  cow: { size: [443, 512], face: face([0.533, 0.296], [0.735, 0.25], [0.686, 0.43], [0.63, 0.13], 0.45, [0.63, 0.58]) },
  horse: { size: [495, 512], face: face([0.672, 0.34], [0.893, 0.33], [0.81, 0.49], [0.74, 0.1], 0.42, [0.72, 0.63]) },
  monkey: { size: [425, 512], face: face([0.336, 0.482], [0.504, 0.443], [0.44, 0.557], [0.39, 0.29], 0.45, [0.4, 0.67]) },
  rabbit: { size: [507, 512], face: face([0.32, 0.405], [0.44, 0.44], [0.343, 0.53], [0.42, 0.29], 0.42, [0.44, 0.63]) },
  lion: { size: [344, 512], face: face([0.564, 0.357], [0.718, 0.332], [0.686, 0.464], [0.57, 0.21], 0.45, [0.6, 0.6]) },
  penguin: { size: [413, 512], face: face([0.363, 0.314], [0.65, 0.32], [0.504, 0.375], [0.5, 0.07], 0.62, [0.5, 0.53]) },
  goat: { size: [394, 512], face: face([0.363, 0.307], [0.642, 0.336], [0.474, 0.418], [0.48, 0.12], 0.5, [0.47, 0.57]) },
  tiger: { size: [485, 512], face: face([0.453, 0.28], [0.664, 0.22], [0.589, 0.393], [0.54, 0.07], 0.5, [0.57, 0.53]) },
  car: { size: [240, 132] },
  bus: { size: [240, 105] },
  truck: { size: [240, 106] },
  tractor: { size: [240, 172] },
  jeep: { size: [240, 147] },
};

export const isVehicle = (who: BathWho): boolean => !BATH_BODY[who].face;

/* ---------- Data level ---------- */

export interface BubbleBathData {
  /** Id item registry. Dua id = dua teman yang mandi BERGANTIAN. */
  who: BathWho | readonly [BathWho, BathWho];
  stages: readonly BathStage[];
  /** Benih noda lumpur (acak-tetap). */
  seed: number;
  scene?: SceneId;
  /** Isi baki tahap `hias`: tepat tiga. */
  decor?: readonly DecorId[];
}

export const friendsOf = (d: BubbleBathData): readonly BathWho[] => (typeof d.who === 'string' ? [d.who] : d.who);

/* ---------- Kuas & titik periksa ---------- */

/** Kena sekian bagian = tahap selesai; sisanya dibersihkan engine. */
export const CLEAN_AT = 0.8;
/** Garis tengah kuas = 22% "rata-rata sisi" gambar (akar luasnya). Untuk hewan
 *  itu ±22–25% lebarnya; kendaraan yang pendek-lebar tidak jadi selesai dalam
 *  dua usapan, seperti kalau 22% dihitung dari lebarnya saja. */
export const BRUSH = 0.22;
export const BRUSH_MIN = 48;
export const brushPx = (w: number, h: number): number => Math.max(BRUSH_MIN, BRUSH * Math.sqrt(w * h));

/** Kisi titik periksa di sisi terpanjang badan. */
export const GRID = 16;
/** Diam selama ini (ms) → noda berdenyut dan tangan 👆 memberi contoh. */
export const IDLE_MS = 4000;
/** Jeda antar tahap (ms). */
export const REST_MS = 700;

/** Jari-jari mata & mulut yang dibiarkan terlihat, pecahan √(lebar×tinggi). */
export const EYE_R = 0.075;
export const MOUTH_R = 0.085;

/** Lingkaran wajah dalam pecahan lebar gambar (x), tinggi (y), √luas (r). */
export function faceSpots(who: BathWho): { x: number; y: number; r: number }[] {
  const f = BATH_BODY[who].face;
  if (!f) return [];
  return [
    ...f.eyes.map(([x, y]) => ({ x, y, r: EYE_R })),
    { x: f.mouth[0], y: f.mouth[1], r: MOUTH_R },
  ];
}

/* ---------- Noda lumpur ---------- */

export interface MudBlob {
  /** Pusat, pecahan gambar. */
  x: number;
  y: number;
  /** Jari-jari rata-rata, pecahan √luas. */
  r: number;
  /** Panjang jari-jari tiap sudut (× r) — bentuknya tak pernah bulat rapi. */
  lobes: number[];
  /** Cipratan kecil di sekitarnya: sudut, jarak (× r), besar (× r). */
  drops: [number, number, number][];
}

/** Paling jauh gumpalan + tonjolannya dari pusat (× r). */
export const LOBE_MAX = 1.18;

/**
 * 4–7 gumpalan, sama di tiap HP untuk benih yang sama. Disebar berjauhan dan
 * tak pernah berpusat di dekat mata/mulut; bagian yang jatuh di luar badan
 * dipotong pelukisnya mengikuti gambar.
 */
export function mudBlobs(who: BathWho, seed: number): MudBlob[] {
  const rnd = seeded(seed);
  const [w, h] = BATH_BODY[who].size;
  const u = Math.sqrt(w * h);
  const spots = faceSpots(who);
  const n = 4 + Math.floor(rnd() * 4);
  const out: MudBlob[] = [];
  for (let tries = 0; out.length < n && tries < 4000; tries += 1) {
    const r = 0.12 + rnd() * 0.06;
    const mx = (r * LOBE_MAX * u) / w;
    const my = (r * LOBE_MAX * u) / h;
    const x = mx + rnd() * (1 - 2 * mx);
    const y = my + rnd() * (1 - 2 * my);
    const far = (ax: number, ay: number) => Math.hypot(((ax - x) * w) / u, ((ay - y) * h) / u);
    // Kelonggaran jarak menyusut kalau tempatnya sempit (tetap acak-tetap).
    const ease = Math.max(0.45, 1 - tries / 1600);
    if (out.some((b) => far(b.x, b.y) < (b.r + r) * 0.95 * ease)) continue;
    if (spots.some((s) => faceCovered(who, [...out, { x, y, r }], s) > 0.35)) continue;
    out.push({
      x,
      y,
      r,
      lobes: Array.from({ length: 9 }, () => 0.82 + rnd() * (LOBE_MAX - 0.82)),
      drops: Array.from({ length: 3 }, () => [rnd() * Math.PI * 2, 1.12 + rnd() * 0.3, 0.09 + rnd() * 0.1] as [number, number, number]),
    });
  }
  return out;
}

/** Bagian lingkaran wajah `s` yang tertutup gumpalan (0..1). */
export function faceCovered(who: BathWho, blobs: readonly Pick<MudBlob, 'x' | 'y' | 'r'>[], s: { x: number; y: number; r: number }): number {
  const [w, h] = BATH_BODY[who].size;
  const u = Math.sqrt(w * h);
  let inside = 0;
  let hit = 0;
  for (let i = -8; i <= 8; i += 1)
    for (let j = -8; j <= 8; j += 1) {
      if (i * i + j * j > 64) continue;
      inside += 1;
      const px = (s.x * w) / u + (i / 8) * s.r;
      const py = (s.y * h) / u + (j / 8) * s.r;
      if (blobs.some((b) => Math.hypot(px - (b.x * w) / u, py - (b.y * h) / u) < b.r * LOBE_MAX)) hit += 1;
    }
  return hit / inside;
}

/* ---------- Hiasan ---------- */

export interface DecorSpec {
  label: string;
  /** Lebar : tinggi gambarnya. */
  ar: number;
  /** Letak & ukuran bawaan (kalau cukup diketuk), pecahan gambar + derajat. */
  place: (f: BathFace, size: readonly [number, number]) => { x: number; y: number; w: number; rot: number };
}

const tilt = (f: BathFace, [w, h]: readonly [number, number]): number =>
  (Math.atan2((f.eyes[1][1] - f.eyes[0][1]) * h, (f.eyes[1][0] - f.eyes[0][0]) * w) * 180) / Math.PI;

export const DECOR: Record<DecorId, DecorSpec> = {
  pita: { label: 'pita', ar: 1.4, place: (f, s) => ({ x: f.top[0] + f.headW * 0.26, y: f.top[1] + 0.03, w: f.headW * 0.5, rot: tilt(f, s) + 14 }) },
  topi: { label: 'topi mandi', ar: 1.35, place: (f, s) => ({ x: f.top[0], y: f.top[1] + 0.045, w: f.headW * 0.98, rot: tilt(f, s) }) },
  kalung: { label: 'kalung bunga', ar: 1.5, place: (f) => ({ x: f.neck[0], y: f.neck[1], w: f.headW * 0.9, rot: 0 }) },
  kacamata: {
    label: 'kacamata renang',
    ar: 2.5,
    place: (f, s) => ({
      x: (f.eyes[0][0] + f.eyes[1][0]) / 2,
      y: (f.eyes[0][1] + f.eyes[1][1]) / 2,
      w: Math.hypot(f.eyes[1][0] - f.eyes[0][0], ((f.eyes[1][1] - f.eyes[0][1]) * s[1]) / s[0]) * 2.05,
      rot: tilt(f, s),
    }),
  },
  bunga: { label: 'bunga', ar: 1, place: (f) => ({ x: f.top[0] - f.headW * 0.36, y: f.top[1] + 0.09, w: f.headW * 0.42, rot: -10 }) },
  mahkota: { label: 'mahkota busa', ar: 1.5, place: (f, s) => ({ x: f.top[0], y: f.top[1] - 0.005, w: f.headW * 0.75, rot: tilt(f, s) }) },
};

/* ---------- Kalimat tetap ---------- */

export const BATH_LINES = {
  gosok: 'Aduh, kotor sekali! Ayo gosok sampai berbusa!',
  gosokKendaraan: 'Wah, penuh lumpur! Ayo gosok sampai berbusa!',
  siram: 'Sekarang siram busanya!',
  handuk: 'Keringkan dengan handuk!',
  hias: 'Dandani sesukamu!',
  /** Teman kedua masuk. */
  teman: 'Temannya juga mau mandi. Ayo gosok!',
  /** Penutup level (`GameLevel.cheer`) — menggantikan "Hebat! Kamu benar!". */
  bersih: 'Wah, sudah bersih dan wangi!',
  mengilap: 'Wah, sudah bersih mengilap!',
  cantik: 'Wah, wangi dan lucu sekali!',
} as const;

/** Kalimat ajakan tahap `stage` untuk teman ke-`friend`. */
export function stageLine(who: BathWho, stage: BathStage, friend: number): string {
  if (stage !== 'gosok') return BATH_LINES[stage];
  if (friend > 0) return BATH_LINES.teman;
  return isVehicle(who) ? BATH_LINES.gosokKendaraan : BATH_LINES.gosok;
}

/** Semua kalimat yang bisa diucapkan satu level (selain `narration` & `cheer`). */
export function bathLines(d: BubbleBathData): string[] {
  return friendsOf(d).flatMap((who, i) => d.stages.map((s) => stageLine(who, s, i)));
}
