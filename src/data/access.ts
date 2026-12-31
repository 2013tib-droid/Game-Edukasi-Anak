/**
 * SATU-SATUNYA sumber kebenaran soal "game mana yang terkunci".
 *
 * Dulu status gratis/berbayar ditulis dua kali (config game + registry) dan
 * harus diubah satu per satu di 11 file. Sekarang cukup di sini:
 *
 *   - `FREE_GAME_IDS` = daftar game yang GRATIS saat rilis.
 *   - `lock mode`     = saklar buka/tutup semua kunci, untuk testing.
 *
 * Mode kunci:
 *   'buka'  → semua game terbuka (masa pra-rilis / testing).
 *   'kunci' → hanya game di `FREE_GAME_IDS` yang terbuka; sisanya minta
 *             login + kode aktivasi.
 *
 * Cara mengubahnya (tiga cara, prioritas dari atas):
 *   1. Saklar di layar (mode penguji) — lihat `LockToggle`, tersimpan di
 *      localStorage per perangkat. Ini yang dipakai untuk testing.
 *   2. Env saat build: `VITE_LOCK_MODE=kunci npm run build`.
 *   3. `DEFAULT_LOCK_MODE` di bawah — sudah 'kunci' sejak launching
 *      (2026-09-22).
 */

export type LockMode = 'buka' | 'kunci';

/**
 * Game yang tetap GRATIS saat mode 'kunci' — SATU per kelompok.
 *
 * KEPUTUSAN PEMILIK 2026-09-22, menggantikan keputusan 2026-09-04 yang
 * memberi DUA game gratis per kelompok.
 *
 * Yang mengikat di sini: **tiap kelompok berbayar wajib punya tepat satu
 * pintu masuk.** Sampai 2026-09-22 daftar ini cuma berisi `hutan-hewan`,
 * jadi SD Kelas 1 & 2 sama sekali tidak punya demo — orang tua harus
 * membayar tanpa pernah melihat apa pun. Kalau nanti ada kelompok baru
 * (`sd2`, `sd3`), tambahkan satu game kelompok itu ke sini juga.
 *
 * Kenapa `tulis-huruf` dan bukan game berhitung: dengan cuma dua game
 * gratis di seluruh app, keduanya tidak boleh bertemplate sama. Hutan
 * Hewan sudah tap-answer ("pilih jawaban yang benar"); kalau demo SD juga
 * begitu, calon pembeli menyimpulkan ke-19 game isinya begitu semua.
 * Tulis Huruf memperlihatkan anak menulis mengikuti rel pakai jari —
 * kemampuan yang paling kasatmata bedanya dari game gratisan. Alasan
 * lengkapnya di `docs/rencana-trial.md`.
 *
 * `toko-kembalian` = demo `sd2` (2026-10-13, rilis SD Kelas 3 & 4): drag-drop,
 * beda dari demo TK (tap-answer) & SD 1-2 (tracing) —
 * `docs/rencana-game-sd-kelas-3-4.md`.
 *
 * `kebun-ilmu` = demo KEDUA `sd2` (keputusan pemilik 2026-10-17): IPAS, jadi
 * calon pembeli SD 3 & 4 melihat lebih dari sekadar matematika.
 *
 * `kotak-misteri` = demo `sd3` (keputusan pemilik 2026-12-31): matematika,
 * cara mainnya beda dari demo kelompok lain. Masih `draft` di registry, jadi
 * belum tampil di situs pembeli.
 */
export const FREE_GAME_IDS: readonly string[] = [
  'hutan-hewan',
  'tulis-huruf',
  'toko-kembalian',
  'kebun-ilmu',
  'kotak-misteri',
];

const envMode = import.meta.env.VITE_LOCK_MODE as string | undefined;

/**
 * Mode bawaan aplikasi. **'kunci' sejak 2026-09-22 (launching)** — hanya game
 * di `FREE_GAME_IDS` yang terbuka, sisanya minta login + kode aktivasi.
 *
 * Dinyalakan setelah alur pembeli terbukti jalan ujung-ke-ujung dengan kode
 * ASLI di project sungguhan (Fase 6 Bagian B langkah 1). Urutan itu MENGIKAT:
 * menyalakannya lebih dulu berarti pembeli bisa mentok di layar gembok padahal
 * sudah membayar.
 *
 * Kembalikan ke 'buka' hanya kalau alur pembelinya sendiri rusak — itu tombol
 * darurat, bukan saklar kenyamanan. Untuk mencoba-coba pakai build penguji
 * (`VITE_ALLOW_TEST_TOGGLE=1`), jangan mengubah baris ini.
 */
export const DEFAULT_LOCK_MODE: LockMode = isLockMode(envMode) ? envMode : 'kunci';

/**
 * Apakah build ini boleh menampilkan saklar penguji 🔓/🔒 dan menuruti
 * `?test=1`.
 *
 * WAJIB mati di build yang dijual. Saklar itu cuma menyimpan satu baris di
 * localStorage, jadi di build produksi pembeli mana pun bisa membukanya lalu
 * memainkan semua game tanpa membayar. Build produksi = tanpa env ini →
 * override dari localStorage DIABAIKAN sepenuhnya (lihat `getLockMode`).
 *
 * Untuk menguji mode terkunci di HP sungguhan, buat build penguji:
 *   VITE_ALLOW_TEST_TOGGLE=1 VITE_LOCK_MODE=kunci npm run build
 */
export const TEST_TOGGLE_ALLOWED: boolean =
  import.meta.env.DEV || import.meta.env.VITE_ALLOW_TEST_TOGGLE === '1';

/**
 * Build DEVELOPMENT (`/development/main/`): SEMUA game terbuka, saklar 🔓/🔒
 * disembunyikan, dan pilihan kunci yang tersimpan di HP DIABAIKAN — keputusan
 * pemilik 2026-10-09: *"untuk yang development buka aja, gausah dikunci-kunci;
 * nanti kalau game-nya mau selesai baru dikasih kunci"*. Pilihan tersimpan
 * memang harus diabaikan: localStorage dipakai bersama seluruh
 * `2013tib-droid.github.io`, jadi "Terkunci" yang pernah diketuk di HP
 * pemilik dulu tetap mengunci walau build-nya terbuka.
 *
 * Hanya berlaku di build penguji (`TEST_TOGGLE_ALLOWED`) — build produksi tak
 * bisa menyalakannya. Untuk mencoba alur terkunci lagi: lepas
 * `VITE_FORCE_OPEN` di `.github/workflows/deploy-dev.yml`.
 */
export const FORCE_OPEN: boolean = TEST_TOGGLE_ALLOWED && import.meta.env.VITE_FORCE_OPEN === '1';

const MODE_KEY = 'pp_lock_mode_v1';
const TEST_KEY = 'pp_test_mode_v1';

function isLockMode(v: unknown): v is LockMode {
  return v === 'buka' || v === 'kunci';
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* mode privat / storage penuh — abaikan, fallback ke default */
  }
}

// --- Mode kunci -------------------------------------------------------------

/**
 * Mode yang berlaku sekarang: override penguji kalau ada, kalau tidak default.
 *
 * Di build produksi override-nya DIABAIKAN — lihat `TEST_TOGGLE_ALLOWED`.
 */
export function getLockMode(): LockMode {
  if (!TEST_TOGGLE_ALLOWED) return DEFAULT_LOCK_MODE;
  if (FORCE_OPEN) return 'buka';
  const stored = read(MODE_KEY);
  return isLockMode(stored) ? stored : DEFAULT_LOCK_MODE;
}

/** Apakah mode sekarang berasal dari saklar penguji (bukan default build). */
export function hasLockOverride(): boolean {
  return TEST_TOGGLE_ALLOWED && isLockMode(read(MODE_KEY));
}

export function setLockMode(mode: LockMode): void {
  write(MODE_KEY, mode);
  emit();
}

/** Buang override penguji — kembali ke `DEFAULT_LOCK_MODE`. */
export function clearLockMode(): void {
  write(MODE_KEY, null);
  emit();
}

export function toggleLockMode(): LockMode {
  const next: LockMode = getLockMode() === 'buka' ? 'kunci' : 'buka';
  setLockMode(next);
  return next;
}

// --- Pertanyaan yang dipakai UI --------------------------------------------

/**
 * Kelompok yang belum siap dijual ditandai `"draft": true` di `groups.json`.
 * Draft disembunyikan dari pengunjung (portal + URL langsung), tapi tetap
 * tampil di dev server & build penguji (`TEST_TOGGLE_ALLOWED`) supaya pemilik
 * bisa mengisinya sambil mencobanya di HP. Ini cuma soal TAMPILAN: kode
 * aktivasi tetap ditolak server untuk kelompok yang belum ada di `GROUPS`
 * functions, jadi menyembunyikan di sini bukan gerbang keamanan.
 */
export function isGroupVisible(group: { id: string; draft?: boolean }): boolean {
  return !group.draft || TEST_TOGGLE_ALLOWED;
}

/**
 * GAME yang belum siap tayang ditandai `draft: true` di `src/games/registry.ts`
 * (keputusan pemilik 2026-10-12: Kode Kelinci & Misi Kode menunggu launching
 * bersama SD Kelas 3 & 4). Aturannya sama dengan `isGroupVisible`: tersembunyi
 * di build produksi (portal, hitungan game di landing, URL langsung), tetap
 * tampil di dev server & build penguji. Soal TAMPILAN saja, bukan gerbang.
 */
export function isGameVisible(game: { draft?: boolean }): boolean {
  return !game.draft || TEST_TOGGLE_ALLOWED;
}

/** MAPEL `draft` di `subjects.ts` — aturan yang sama dengan `isGameVisible`. */
export function isSubjectVisible(subject: { draft?: boolean }): boolean {
  return !subject.draft || TEST_TOGGLE_ALLOWED;
}

/** Gratis selamanya (juga saat mode 'kunci'). */
export function isFreeGame(gameId: string): boolean {
  return FREE_GAME_IDS.includes(gameId);
}

/** Boleh dimainkan tanpa login sekarang juga? */
export function isGameUnlocked(gameId: string): boolean {
  return getLockMode() === 'buka' || isFreeGame(gameId);
}

/**
 * Apakah game ini butuh akun + kepemilikan kelompok?
 * Kebalikan dari `isGameUnlocked`, ditulis terpisah supaya terbaca jelas di
 * tempat pemakaiannya.
 */
export function isGameGated(gameId: string): boolean {
  return !isGameUnlocked(gameId);
}

/**
 * Keputusan akhir "boleh main atau tidak".
 *
 * `ownedGroups` datang dari Firestore (`users/{uid}.groups`), yang hanya bisa
 * ditulis Cloud Function — jadi inilah satu-satunya bagian dari keputusan ini
 * yang tidak bisa dipalsukan dari HP. Bagian client-nya (mode kunci) cuma
 * menentukan APAKAH perlu diperiksa.
 */
export function canPlayGame(
  gameId: string,
  group: string,
  ownedGroups: readonly string[],
): boolean {
  return isGameUnlocked(gameId) || ownedGroups.includes(group);
}

// --- Mode penguji (menampilkan saklar) --------------------------------------

/**
 * Saklar hanya muncul untuk penguji, bukan untuk orang tua pembeli.
 * Aktif kalau: dev server, ATAU build penguji yang pernah dibuka `?test=1`.
 * Di build yang dijual, ini SELALU false.
 */
export function isTestMode(): boolean {
  if (!TEST_TOGGLE_ALLOWED) return false;
  if (import.meta.env.DEV) return true;
  return read(TEST_KEY) === '1';
}

export function setTestMode(on: boolean): void {
  if (!TEST_TOGGLE_ALLOWED) return;
  write(TEST_KEY, on ? '1' : null);
  emit();
}

/**
 * Baca `?test=1` / `?test=0` dari URL. Dipanggil sekali saat app start.
 * Dicek di search maupun di dalam hash, karena build Pages pakai HashRouter
 * (`/#/portal?test=1`).
 */
export function syncTestModeFromUrl(): void {
  try {
    const { search, hash } = window.location;
    const q = hash.includes('?') ? hash.slice(hash.indexOf('?')) : '';
    const value =
      new URLSearchParams(search).get('test') ?? new URLSearchParams(q).get('test');
    if (value === '1') setTestMode(true);
    else if (value === '0') setTestMode(false);
  } catch {
    /* URL aneh — abaikan */
  }
}

// --- Notifikasi perubahan (supaya UI ikut berubah tanpa reload) --------------

const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((fn) => {
    fn();
  });
}

export function subscribeAccess(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
