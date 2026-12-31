import type { CatchFallData } from '@/engine/core/catchFall';
import type { GameConfig, GameLevel } from '@/engine/core/types';

/**
 * "Tangkap Buah" (SD Kelas 1 & 2, 2026-12-31) — JEDA MENYEGARKAN dari game
 * berhitung & membaca. Buah berjatuhan, anak menggeser keranjang dengan satu
 * jari. Yang dilatih cuma mata dan tangan.
 *
 * Keputusan pemilik (jangan diubah tanpa bertanya):
 * - SATU KALI MAIN, semua buah campur dan semuanya boleh ditangkap, 8 buah
 *   (2026-12-31, sesudah mencoba di HP: versi 7 level × 8–14 buah "kebanyakan
 *   buah yang ditangkap dan kebanyakan main"). Jangan kembali ke banyak level
 *   atau soal "tangkap jeruk saja".
 * - Tidak bisa kalah, tak ada waktu habis / nyawa / skor, `onWrong` tak pernah
 *   dipanggil (selalu tiga bintang), tanpa `hints`, dan TANPA soal hitungan,
 *   huruf, atau pertanyaan penutup.
 *
 * Lima buah biasa → buah EMAS → hujan buah menutup permainannya. "Main Lagi"
 * mengundi varian lain: dari pohon atau awan, dengan kupu-kupu atau angin.
 * Semangka, nanas & stroberi tak tumbuh di pohon, jadi hanya jatuh dari awan.
 * `scripts/check-catch-levels.mjs` memainkan semua variannya.
 */

const TREE = ['apple', 'orange', 'banana', 'mango', 'pear', 'cherry', 'lemon', 'avocado', 'grapes'];
const ALL = [...TREE, 'watermelon', 'pineapple', 'strawberry'];

const PLAY = 'Geser keranjangmu, tangkap buahnya!';
const WIND = 'Anginnya bertiup! Tangkap buahnya!';

function round(k: number, narration: string, extra: Pick<CatchFallData, 'from' | 'wind' | 'butterfly'>): GameLevel<'catch-fall'> {
  return {
    id: 'l1',
    narration,
    data: { seed: 800 + k, target: 8, fruits: extra.from === 'awan' ? ALL : TREE, fallMs: 2900, gapMs: 2350, gold: true, scene: 'kebun', ...extra },
  };
}

const config: GameConfig<'catch-fall'> = {
  id: 'tangkap-buah',
  group: 'sd1',
  title: 'Tangkap Buah',
  emoji: '🧺',
  template: 'catch-fall',
  levels: [
    [
      round(1, PLAY, { from: 'pohon' }),
      round(2, PLAY, { from: 'awan', butterfly: true }),
      round(3, WIND, { from: 'awan', wind: true }),
      round(4, PLAY, { from: 'pohon', butterfly: true }),
      round(5, PLAY, { from: 'awan' }),
    ],
  ],
};

export default config;
