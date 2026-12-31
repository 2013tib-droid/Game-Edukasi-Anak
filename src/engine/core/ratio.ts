/**
 * Rasio minuman Racik Rasa (template `ratio-mix`) — SATU sumber untuk hitungan
 * (rasio senilai, manis/tawar, takaran per gelas), warna racikan, dan kalimat
 * tetapnya. Dipakai template, builder config (`games/sd3/racik-rasa.ts`),
 * `scripts/check-ratio-levels.mjs`, DAN `scripts/extract-narration.mjs`.
 *
 * Satuannya selalu TAKAR (bilangan bulat). Silabus Singapura P6 butir 1.1
 * mengecualikan pecahan & desimal di dalam rasio, dan CP Fase C hanya meminta
 * "rasio satuan" — jadi pecahan cuma ada di soal liter susu, bukan di rasio.
 */
import type { Frac } from '@/engine/core/types';

export type DrinkId = 'cocopandan' | 'jeruk' | 'melon';
export type PartId = 'sirup' | 'susu' | 'air';

/** Banyak takaran tiap bahan. Tanpa `susu` = racikan dua bahan. */
export interface Mix {
  sirup: number;
  air: number;
  susu?: number;
}

export interface Drink {
  /** Dibaca & ditulis di nota: "es jeruk". */
  name: string;
  syrup: string;
}

/** Tanpa warna ungu (selera pemilik). Tiga sirup yang akrab di Indonesia. */
export const DRINKS: Record<DrinkId, Drink> = {
  cocopandan: { name: 'es cocopandan', syrup: '#c4122a' },
  jeruk: { name: 'es jeruk', syrup: '#ee7203' },
  melon: { name: 'es melon', syrup: '#1b9440' },
};

export const PART_LABEL: Record<PartId, string> = { sirup: 'Sirup', susu: 'Susu', air: 'Air' };

export type RatioTask =
  /** Baca racikan jadi lambang rasio. `from` = bahan yang disebut LEBIH DULU. */
  | { kind: 'read'; mix: Mix; from: 'sirup' | 'air'; choices: [number, number][] }
  /**
   * Tuang sendiri. `goal: 'rasa'` = berapa pun asal rasanya sama dengan resep;
   * `goal: 'gelas'` = tepat `glasses` × resep. `start` = sudah terisi (racikan
   * yang harus dibetulkan) dan isinya tidak bisa diambil lagi.
   */
  | { kind: 'pour'; recipe: Mix; goal: 'rasa' | 'gelas'; glasses?: number; start?: Mix }
  /** Teko tertutup mana yang rasanya sama dengan contoh? Satu saja yang senilai. */
  | { kind: 'same'; sample: Mix; choices: Mix[] }
  /** Satu takar sirup untuk berapa takar air? (rasio satuan) */
  | { kind: 'unit'; mix: Mix; choices: number[] }
  /** Dua teko tertutup: mana lebih manis / lebih tawar, atau sama saja. */
  | { kind: 'compare'; a: Mix; b: Mix; ask: 'manis' | 'tawar' }
  /** Tuang `part` liter susu untuk `jugs` teko, lalu pilih jumlah liternya. */
  | { kind: 'fraction'; part: Frac; jugs: number; choices: Frac[]; question: string }
  /** Bagi `total` takar menurut resep dengan menggeser batasnya. */
  | { kind: 'split'; recipe: Mix; total: number };

export interface RatioStep {
  drink: DrinkId;
  task: RatioTask;
  /** Kalimat langkah ke-2 dst.; langkah pertama memakai `level.narration`. */
  say?: string;
}

export interface RatioMixData {
  steps: RatioStep[];
}

/** Kalimat yang diucapkan template sesudah racikan dicicipi. Tanpa hukuman. */
export const RATIO_LINES = {
  sweet: 'Hmm, terlalu manis.',
  weak: 'Hmm, kurang manis.',
  few: 'Rasanya pas, tapi belum cukup untuk semua gelas.',
  many: 'Rasanya pas, tapi terlalu banyak.',
  off: 'Takarannya belum sesuai resep.',
} as const;

export type Taste = 'pas' | keyof typeof RATIO_LINES;

/* ---------- hitungan ---------- */

const ORDER: PartId[] = ['sirup', 'susu', 'air'];

/** Bahan racikan ini, urut seperti di nota. */
export const partsOf = (m: Mix): PartId[] => ORDER.filter((p) => m[p] !== undefined);
export const amount = (m: Mix, p: PartId): number => m[p] ?? 0;
export const totalOf = (m: Mix): number => partsOf(m).reduce((n, p) => n + amount(m, p), 0);
export const scaleMix = (m: Mix, k: number): Mix => {
  const out: Mix = { sirup: m.sirup * k, air: m.air * k };
  if (m.susu !== undefined) out.susu = m.susu * k;
  return out;
};
export const emptyLike = (m: Mix): Mix => scaleMix(m, 0);

export const mixText = (m: Mix): string => partsOf(m).map((p) => amount(m, p)).join(' : ');

/** Senilai: semua bahan berbanding sama (2 : 8 = 1 : 4). Racikan kosong tidak. */
export function sameRatio(a: Mix, b: Mix): boolean {
  if (totalOf(a) === 0 || totalOf(b) === 0) return false;
  return ORDER.every((p) => amount(a, p) * totalOf(b) === amount(b, p) * totalOf(a));
}

/** > 0 kalau `a` lebih manis daripada `b` (sirup per seluruh racikan). */
export const sweeter = (a: Mix, b: Mix): number => a.sirup * totalOf(b) - b.sirup * totalOf(a);

export function compareAnswer(t: Extract<RatioTask, { kind: 'compare' }>): 'a' | 'b' | 'sama' {
  const s = sweeter(t.a, t.b);
  if (s === 0) return 'sama';
  return s > 0 === (t.ask === 'manis') ? 'a' : 'b';
}

/** Isi yang diminta soal `pour` ber-`goal: 'gelas'`. */
export const pourTarget = (t: Extract<RatioTask, { kind: 'pour' }>): Mix => scaleMix(t.recipe, t.glasses ?? 1);

/** Racikan senilai TERKECIL yang bisa dicapai dari `start` (hanya menambah). */
export function fixTarget(t: Extract<RatioTask, { kind: 'pour' }>): Mix {
  const s = t.start ?? emptyLike(t.recipe);
  let k = 1;
  while (partsOf(t.recipe).some((p) => amount(t.recipe, p) * k < amount(s, p))) k += 1;
  return scaleMix(t.recipe, k);
}

/** Yang dituju petunjuk & dihitung untuk besar teko. */
export const goalMix = (t: Extract<RatioTask, { kind: 'pour' }>): Mix =>
  t.goal === 'gelas' ? pourTarget(t) : fixTarget(t);

/** Teko muat 1,4 × yang perlu — kelebihan tuang masih bisa terjadi & terlihat. */
export const jugCap = (t: Extract<RatioTask, { kind: 'pour' }>): number => Math.max(8, Math.ceil(totalOf(goalMix(t)) * 1.4));

export function taste(t: Extract<RatioTask, { kind: 'pour' }>, now: Mix): Taste {
  if (sameRatio(now, t.recipe)) {
    if (t.goal === 'rasa') return 'pas';
    const d = totalOf(now) - totalOf(pourTarget(t));
    return d === 0 ? 'pas' : d < 0 ? 'few' : 'many';
  }
  if (t.recipe.susu !== undefined) return 'off';
  return sweeter(now, t.recipe) > 0 ? 'sweet' : 'weak';
}

/** Batas geseran `split` yang benar = banyak takar sirup. */
export const splitAnswer = (t: Extract<RatioTask, { kind: 'split' }>): number =>
  (t.recipe.sirup * t.total) / totalOf(t.recipe);

export const readAnswer = (t: Extract<RatioTask, { kind: 'read' }>): [number, number] =>
  t.from === 'sirup' ? [t.mix.sirup, t.mix.air] : [t.mix.air, t.mix.sirup];

export const unitAnswer = (m: Mix): number => m.air / m.sirup;

/* ---------- warna ---------- */

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lerp = (a: string, b: string, t: number): string => {
  const A = rgb(a);
  const B = rgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i]! - v) * t).toString(16).padStart(2, '0')).join('');
};

export const WATER = '#d9f0fb';
export const MILK = '#fffaf0';
/** Air begitu tercampur sirup: bening, BUKAN biru — merah di atas biru muda jatuh ke ungu. */
const CLEAR = '#fbf4ec';

/**
 * Warna racikan. Hanya bergantung pada RASIO, bukan banyaknya: 2 : 8 persis
 * sewarna dengan 1 : 4 — itulah buktinya buat anak. Lebih pekat = lebih manis.
 */
export function mixColor(drink: DrinkId, m: Mix): string {
  const total = totalOf(m);
  if (total === 0) return WATER;
  const rest = total - m.sirup;
  const milk = rest === 0 ? 0 : amount(m, 'susu') / rest;
  if (m.sirup === 0) return lerp(WATER, MILK, milk);
  const base = lerp(CLEAR, MILK, milk);
  return lerp(base, DRINKS[drink].syrup, Math.min(1, 0.06 + (m.sirup / total) * 1.5));
}
