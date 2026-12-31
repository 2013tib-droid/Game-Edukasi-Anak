/**
 * Pengacak ACAK-TETAP (mulberry32): benih yang sama selalu menghasilkan deret
 * yang sama di tiap build & tiap HP, jadi pemeriksa CI memeriksa soal yang
 * persis dimainkan anak. Berkas sendiri supaya game yang cuma butuh pengacak
 * tidak ikut mengunduh gambar-gambar `collage.ts`.
 */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
