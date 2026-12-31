import type { GameConfig, GameLevel, LevelStamp } from '@/engine/core/types';
import type { PaintColor } from '@/engine/core/paint';
import { GLAZES, POT_SHAPES, type LumpId, type PotShapeId, type PotteryStep } from '@/engine/core/pottery';

/**
 * "Bengkel Gerabah" (SD Kelas 3 & 4, `sd2`, Seni Rupa) — game Seni Rupa ketiga:
 * membentuk tanah liat di roda putar, mewarnai, memberi motif, membakar.
 * Template `pottery`.
 *
 * Keputusan pemilik 2026-12-31: MENENANGKAN — tanpa salah, tanpa waktu, tanpa
 * kuis, tanpa nilai kemiripan di layar. Pengetahuannya cukup satu kalimat
 * selipan sesudah karya jadi, dan hanya fakta yang sudah pasti.
 *
 * SLOT (urutan TETAP, 7 × 5 varian, tanpa `sessionLevels`)
 *   l1 bentuk bebas · l2 contoh mudah + warna · l3 contoh + warna ·
 *   l4 bebas + motif · l5 contoh + warna + motif · l6 + bakar ·
 *   l7 KARYA PAMERAN: bebas, semua langkah, lalu rak berisi karya satu sesi.
 *
 * - Pemesan hanya di slot bercontoh, hewan berseni, dan gelembungnya GAMBAR —
 *   tidak dinarasikan (belasan rekaman tanpa guna).
 * - Narasi dipakai ulang antar varian: 23 baris untuk 35 varian.
 */

type Level = GameLevel<'pottery'>;

const LINE = {
  bebas: 'Tekan tanah liatnya, bentuk sesukamu!',
  pameran: 'Buat karya pameranmu, bentuk sesukamu!',
  warna: 'Pilih warnanya, lalu tempelkan jarimu!',
  motif: 'Sekarang beri motif!',
  bakar: 'Masukkan ke tungku!',
  rak: 'Taruh karyamu di rak!',
  /** Penutup level (`GameLevel.cheer`): di sini tak ada jawaban yang "benar". */
  selesai: 'Wah, gerabahmu indah sekali!',
};

const SLOTS: Record<string, { shelf: number; stamp: LevelStamp; fact?: string }> = {
  l1: { shelf: 0, stamp: { emoji: '🏺', label: 'Bentuk' }, fact: 'Gerabah dibuat dari tanah liat.' },
  l2: { shelf: 1, stamp: { emoji: '🥣', label: 'Pesanan' } },
  l3: { shelf: 2, stamp: { emoji: '🪴', label: 'Pesanan' }, fact: 'Kasongan di Yogyakarta terkenal dengan gerabahnya.' },
  l4: { shelf: 3, stamp: { emoji: '🖌️', label: 'Motif' }, fact: 'Plered di Purwakarta terkenal dengan gerabahnya.' },
  l5: { shelf: 4, stamp: { emoji: '🎨', label: 'Hias' }, fact: 'Banyumulek di Lombok juga membuat gerabah.' },
  l6: { shelf: 5, stamp: { emoji: '🔥', label: 'Bakar' }, fact: 'Tanah liat dibakar supaya kuat.' },
  l7: { shelf: 6, stamp: { emoji: '⭐', label: 'Pameran' } },
};

type Extra = 'warna' | 'motif' | 'bakar' | 'rak';

/** Lima dari tujuh glasir, bergilir per varian. */
function glazes(variant: number): PaintColor[] {
  return Array.from({ length: 5 }, (_, i) => GLAZES[(variant * 2 + i) % GLAZES.length]!);
}

function level(id: string, variant: number, narration: string, first: PotteryStep, extras: Extra[], customer?: string): Level {
  const s = SLOTS[id]!;
  return {
    id,
    narration,
    cheer: LINE.selesai,
    stamp: s.stamp,
    data: {
      shelf: s.shelf,
      colors: glazes(variant),
      steps: [first, ...extras.map((kind) => ({ kind, say: LINE[kind] }))],
      ...(customer ? { customer } : {}),
      ...(s.fact ? { fact: s.fact } : {}),
    },
  };
}

const LUMP_ORDER: LumpId[] = ['bulat', 'pendek-lebar', 'tinggi-ramping', 'mengecil-atas', 'mengecil-bawah'];

function free(id: string, narration: string, extras: Extra[]): Level[] {
  return LUMP_ORDER.map((lump, v) => level(id, v, narration, { kind: 'bentuk', mode: 'bebas', lump }, extras));
}

function orders(id: string, list: [PotShapeId, string][], extras: Extra[]): Level[] {
  return list.map(([shape, customer], v) =>
    level(id, v, `Ikuti garisnya, jadikan ${POT_SHAPES[shape].name}!`, { kind: 'bentuk', mode: 'contoh', shape }, extras, customer),
  );
}

const config: GameConfig<'pottery'> = {
  id: 'bengkel-gerabah',
  group: 'sd2',
  title: 'Bengkel Gerabah',
  emoji: '🏺',
  template: 'pottery',
  project: { title: 'Rak Gerabah' },
  levels: [
    free('l1', LINE.bebas, []),
    orders(
      'l2',
      [
        ['mangkuk', 'bear'],
        ['gelas', 'rabbit'],
        ['piring-dalam', 'cat'],
        ['pot-bunga', 'monkey'],
        ['cobek', 'goat'],
      ],
      ['warna'],
    ),
    orders(
      'l3',
      [
        ['vas', 'elephant'],
        ['gentong', 'cow'],
        ['guci', 'panda'],
        ['tempayan', 'duck'],
        ['botol', 'koala'],
      ],
      ['warna'],
    ),
    free('l4', LINE.bebas, ['motif']),
    orders(
      'l5',
      [
        ['mangkuk', 'penguin'],
        ['gelas', 'frog'],
        ['pot-bunga', 'turtle'],
        ['vas', 'giraffe'],
        ['guci', 'lion'],
      ],
      ['warna', 'motif'],
    ),
    orders(
      'l6',
      [
        ['piring-dalam', 'tiger'],
        ['cobek', 'chicken'],
        ['gentong', 'horse'],
        ['tempayan', 'zebra'],
        ['botol', 'monkey'],
      ],
      ['warna', 'motif', 'bakar'],
    ),
    free('l7', LINE.pameran, ['warna', 'motif', 'bakar', 'rak']),
  ],
};

export default config;
