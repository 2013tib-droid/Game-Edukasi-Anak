import type { GameConfig, GameLevel, LevelStamp } from '@/engine/core/types';
import {
  BATH_LINES,
  isVehicle,
  stageLine,
  type BathStage,
  type BathWho,
  type DecorId,
} from '@/engine/core/bath';

/**
 * "Mandi Busa" (Playgroup & TK, 2026-12-31) — game REFRESHING, bukan soal.
 * Anak menggosok hewan yang belepotan lumpur sampai penuh busa, menyiramnya,
 * mengeringkannya, lalu mendandaninya. Muatannya cukup kebiasaan mandi dan
 * motorik jari.
 *
 * KEPUTUSAN PEMILIK (final): tidak ada salah, waktu, skor, hitungan, atau
 * pertanyaan; selalu tiga bintang; tidak memasang `hints`. JANGAN menambah
 * soal di sini.
 *
 * SLOT (urutan tetap): l1 gosok · l2 + siram · l3 + handuk · l4 CUCI KENDARAAN
 * · l5 dua teman bergantian · l6 MANDI LENGKAP (+ hias).
 *
 * - Hewan hanya yang sudah berseni; tanpa anjing; tak ada hewan yang sama dua
 *   kali dalam satu slot (diperiksa `scripts/check-bath-levels.mjs`).
 * - Letak wajah, noda, dan kalimatnya di `src/engine/core/bath.ts`.
 * - Judul TIDAK menyebut nama hewan (keputusan pemilik 2026-10-16).
 */

const STAMP: Record<string, LevelStamp> = {
  l1: { emoji: '🫧', label: 'Busa' },
  l2: { emoji: '🚿', label: 'Siram' },
  l3: { emoji: '🧼', label: 'Sabun' },
  l4: { emoji: '🚗', label: 'Cuci' },
  l5: { emoji: '🛁', label: 'Berdua' },
  l6: { emoji: '⭐', label: 'Lengkap' },
};

const WASH: readonly BathStage[] = ['gosok', 'siram'];
const FULL: readonly BathStage[] = ['gosok', 'siram', 'handuk', 'hias'];

type Cast = BathWho | readonly [BathWho, BathWho];

function bath(id: string, stages: readonly BathStage[], casts: readonly Cast[], decor?: readonly (readonly DecorId[])[]): GameLevel<'bubble-bath'>[] {
  return casts.map((who, v) => {
    const first = typeof who === 'string' ? who : who[0];
    const car = isVehicle(first);
    return {
      id,
      narration: stageLine(first, stages[0]!, 0),
      cheer: stages.includes('hias') ? BATH_LINES.cantik : car ? BATH_LINES.mengilap : BATH_LINES.bersih,
      stamp: STAMP[id]!,
      data: {
        who,
        stages,
        seed: Number(id.slice(1)) * 1000 + v * 37 + 11,
        scene: car ? 'kota' : 'rumah',
        ...(decor ? { decor: decor[v]! } : {}),
      },
    };
  });
}

const config: GameConfig<'bubble-bath'> = {
  id: 'mandi-busa',
  group: 'tk',
  title: 'Mandi Busa',
  emoji: '🫧',
  template: 'bubble-bath',
  project: { title: 'Album Mandi' },
  levels: [
    bath('l1', ['gosok'], ['duck', 'rabbit', 'tiger', 'horse', 'panda']),
    bath('l2', WASH, ['elephant', 'lion', 'cow', 'penguin', 'monkey']),
    bath('l3', ['gosok', 'siram', 'handuk'], ['bear', 'goat', 'horse', 'tiger', 'duck']),
    bath('l4', WASH, ['car', 'bus', 'truck', 'tractor', 'jeep']),
    bath('l5', WASH, [
      ['elephant', 'duck'],
      ['panda', 'rabbit'],
      ['bear', 'penguin'],
      ['cow', 'goat'],
      ['lion', 'monkey'],
    ]),
    bath('l6', FULL, ['elephant', 'panda', 'penguin', 'bear', 'goat'], [
      ['topi', 'kacamata', 'kalung'],
      ['pita', 'kacamata', 'mahkota'],
      ['mahkota', 'bunga', 'kalung'],
      ['topi', 'pita', 'kacamata'],
      ['bunga', 'kacamata', 'kalung'],
    ]),
  ],
};

export default config;
