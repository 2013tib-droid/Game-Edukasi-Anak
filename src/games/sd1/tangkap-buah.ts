import type { CatchFallData } from '@/engine/core/catchFall';
import type { GameConfig, GameLevel, LevelStamp } from '@/engine/core/types';

/**
 * "Tangkap Buah" (SD Kelas 1 & 2, 2026-12-31) — JEDA MENYEGARKAN dari game
 * berhitung & membaca. Buah berjatuhan dari pohon, anak menggeser keranjang
 * dengan satu jari. Yang dilatih cuma mata dan tangan.
 *
 * Keputusan pemilik (jangan diubah tanpa bertanya): tidak bisa kalah, tak ada
 * waktu habis / nyawa / skor, `onWrong` tak pernah dipanggil (selalu tiga
 * bintang), tanpa `hints`, dan TANPA soal hitungan, huruf, atau pertanyaan
 * penutup — itu sudah milik game lain.
 *
 * SLOT (urutan tetap; satu bumbu baru per level)
 *   l1 pelan               l5 angin (dari awan)
 *   l2 sedikit lebih ramai l6 pesanan dua buah + kupu-kupu
 *   l3 pesanan satu buah   l7 PESTA PANEN: buah emas + kupu-kupu (dari awan)
 *   l4 buah emas → hujan buah
 *
 * - Semangka, nanas & stroberi tak tumbuh di pohon, jadi hanya jatuh dari
 *   AWAN (l5 & l7).
 * - Di level pesanan, buah yang mirip tak pernah satu layar (`LOOK_ALIKE`).
 * - Varian cuma berbeda buah & jadwal jatuhnya; benihnya acak-tetap, dan
 *   `scripts/check-catch-levels.mjs` memainkan semuanya.
 */

const NAME: Record<string, string> = {
  apple: 'apel',
  orange: 'jeruk',
  mango: 'mangga',
  pear: 'pir',
  banana: 'pisang',
  cherry: 'ceri',
  lemon: 'lemon',
  grapes: 'anggur',
};

const STAMP: Record<string, LevelStamp> = {
  l1: { emoji: '🍎', label: 'Apel' },
  l2: { emoji: '🍊', label: 'Jeruk' },
  l3: { emoji: '🍌', label: 'Pisang' },
  l4: { emoji: '🥭', label: 'Mangga' },
  l5: { emoji: '🍉', label: 'Semangka' },
  l6: { emoji: '🍒', label: 'Ceri' },
  l7: { emoji: '🍍', label: 'Nanas' },
};

type Rule = Omit<CatchFallData, 'seed' | 'fruits' | 'wanted' | 'scene'>;

/** Satu slot: aturan yang sama, buah & benih berbeda per varian. */
function slot(id: string, base: number, narration: string | ((wanted: string[]) => string), rule: Rule, casts: { fruits: string[]; wanted?: string[] }[]): GameLevel<'catch-fall'>[] {
  return casts.map((c, k) => ({
    id,
    narration: typeof narration === 'string' ? narration : narration((c.wanted ?? []).map((w) => NAME[w]!)),
    stamp: STAMP[id],
    data: { ...rule, ...c, seed: base * 100 + k, scene: 'kebun' },
  }));
}

/** Tiap baris: buah pesanan, lalu buah lain di layar yang sama. */
const order = (wanted: string[], others: string[]) => ({ wanted, fruits: [...wanted, ...others] });

const config: GameConfig<'catch-fall'> = {
  id: 'tangkap-buah',
  group: 'sd1',
  title: 'Tangkap Buah',
  emoji: '🧺',
  template: 'catch-fall',
  project: { title: 'Keranjang Panen' },
  levels: [
    slot('l1', 1, 'Geser keranjangmu, tangkap buahnya!', { target: 8, fallMs: 3200, gapMs: 2400, from: 'pohon' }, [
      { fruits: ['apple', 'orange', 'banana'] },
      { fruits: ['mango', 'cherry', 'grapes'] },
      { fruits: ['pear', 'apple', 'lemon'] },
      { fruits: ['orange', 'grapes', 'avocado'] },
      { fruits: ['banana', 'cherry', 'pear'] },
    ]),
    slot('l2', 2, 'Geser keranjangmu, tangkap buahnya!', { target: 10, fallMs: 2900, gapMs: 2050, from: 'pohon' }, [
      { fruits: ['orange', 'pear', 'cherry', 'banana'] },
      { fruits: ['apple', 'lemon', 'grapes', 'avocado'] },
      { fruits: ['mango', 'banana', 'cherry', 'orange'] },
      { fruits: ['pear', 'grapes', 'apple', 'banana'] },
      { fruits: ['avocado', 'orange', 'apple', 'mango'] },
    ]),
    slot('l3', 3, ([a]) => `Tangkap ${a} saja ya!`, { target: 8, fallMs: 2800, gapMs: 1950, from: 'pohon' }, [
      order(['apple'], ['orange', 'banana']),
      order(['orange'], ['grapes', 'pear']),
      order(['banana'], ['apple', 'grapes']),
      order(['mango'], ['cherry', 'grapes']),
      order(['cherry'], ['banana', 'avocado']),
    ]),
    slot('l4', 4, 'Tunggu buah yang berkilau, lalu tangkap!', { target: 14, fallMs: 2700, gapMs: 1900, from: 'pohon', gold: true }, [
      { fruits: ['apple', 'orange', 'grapes', 'pear'] },
      { fruits: ['cherry', 'mango', 'orange', 'grapes'] },
      { fruits: ['apple', 'avocado', 'orange', 'grapes'] },
      { fruits: ['pear', 'cherry', 'orange', 'mango'] },
      { fruits: ['grapes', 'apple', 'mango', 'avocado'] },
    ]),
    slot('l5', 5, 'Anginnya bertiup! Tangkap buahnya!', { target: 10, fallMs: 2900, gapMs: 1950, from: 'awan', wind: true }, [
      { fruits: ['watermelon', 'banana', 'grapes', 'orange'] },
      { fruits: ['pineapple', 'strawberry', 'pear', 'orange'] },
      { fruits: ['strawberry', 'lemon', 'watermelon', 'grapes'] },
      { fruits: ['pineapple', 'apple', 'avocado', 'grapes'] },
      { fruits: ['watermelon', 'mango', 'cherry', 'pineapple'] },
    ]),
    slot('l6', 6, ([a, b]) => `Tangkap ${a} dan ${b} saja ya!`, { target: 10, fallMs: 2500, gapMs: 1650, from: 'pohon', butterfly: true }, [
      order(['apple', 'banana'], ['grapes', 'orange']),
      order(['orange', 'grapes'], ['apple', 'avocado']),
      order(['mango', 'cherry'], ['grapes', 'orange']),
      order(['lemon', 'apple'], ['pear', 'grapes']),
      order(['banana', 'cherry'], ['avocado', 'orange']),
    ]),
    slot('l7', 7, 'Pesta panen! Penuhi keranjangnya!', { target: 14, fallMs: 2200, gapMs: 2100, from: 'awan', gold: true, butterfly: true, pairs: true }, [
      { fruits: ['watermelon', 'pineapple', 'strawberry', 'orange', 'grapes'] },
      { fruits: ['pineapple', 'apple', 'pear', 'watermelon', 'grapes'] },
      { fruits: ['strawberry', 'orange', 'avocado', 'pineapple', 'cherry'] },
      { fruits: ['watermelon', 'mango', 'grapes', 'apple', 'orange'] },
      { fruits: ['pineapple', 'strawberry', 'mango', 'watermelon', 'pear'] },
    ]),
  ],
};

export default config;
