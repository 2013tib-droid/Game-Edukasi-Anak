import type { GameConfig, LevelSlot } from '@/engine/core/types';

/** Number names 1–20 for the narrated instruction. */
const NAMES = [
  'satu',
  'dua',
  'tiga',
  'empat',
  'lima',
  'enam',
  'tujuh',
  'delapan',
  'sembilan',
  'sepuluh',
  'sebelas',
  'dua belas',
  'tiga belas',
  'empat belas',
  'lima belas',
  'enam belas',
  'tujuh belas',
  'delapan belas',
  'sembilan belas',
  'dua puluh',
];

// Pool of all numbers 1–20 (ids kept as l1… so existing star progress stays).
const levels: LevelSlot<'tracing'>[] = NAMES.map((name, i) => ({
  id: `l${i + 1}`,
  narration: `Tulis angka ${name} dengan jarimu!`,
  data: { glyph: String(i + 1), repeat: 2 },
}));

const config: GameConfig<'tracing'> = {
  id: 'tulis-angka',
  group: 'tk',
  title: 'Tulis Angka',
  emoji: '✏️',
  template: 'tracing',
  // 20 angka di kolam soal; tiap sesi main mengambil 5 angka acak, dan tiap
  // angka ditulis 2 kali (`repeat`) — 10 tulisan. Dulu 3 kali; pemilik
  // 2026-12-31: kelamaan.
  sessionLevels: 5,
  levels,
};

export default config;
