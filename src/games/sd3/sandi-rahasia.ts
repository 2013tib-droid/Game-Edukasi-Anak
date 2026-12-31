import type { GameConfig, GameLevel, LevelStamp } from '@/engine/core/types';
import {
  ABC,
  CARDS,
  LAMPS,
  LETTERS,
  answer,
  backwards,
  cardsFor,
  litCount,
  mirrored,
  oneKey,
  shiftLetter,
  tally,
  type CipherStep,
} from '@/engine/core/cipher';
import { terbilang } from '@/games/numbers';

/**
 * "Sandi Rahasia" (SD Kelas 5 & 6, `sd3`, Koding & Logika): bilangan biner,
 * sandi geser, memecahkan sandi (docs/rencana-game-sd-kelas-5-6.md bagian 4
 * no. 16). Rancangan 9 slot disetujui pemilik 2026-12-31; dicocokkan dengan
 * dokumen resmi, dan SELURUHNYA PENGAYAAN:
 * - CP Koding & KA Fase C (BSKAP 046/2025) tidak menyebut biner maupun sandi;
 * - sandi: California 3-5.NI.6 (pola sebagai sandi) & 6-8.NI.6 (ganti huruf);
 * - biner: Inggris Computing KS3 & California 6-8.DA.7.
 *
 * SLOT (urutan TETAP, tanpa `sessionLevels`: sulitnya bertahap)
 *   l1 lampu → angka (8-4-2-1)        l6 cari kunci dari kata yang diketahui
 *   l2 angka → lampu (16-8-4-2-1)     l7 huruf tersering      (Tantangan)
 *   l3 lampu → huruf → kata           l8 kunci berganti       (Tantangan)
 *   l4 menulis sandi geser            l9 MISI brankas: lampu → kunci → pesan → lampu
 *   l5 membaca, lewat Z ke A
 *
 * - Narasi TANPA digit; kata yang disandikan tidak pernah dibacakan (di l4
 *   tertulis di layar, di level lain itulah jawabannya).
 * - Tidak ada tempat mengetik bebas: anak tidak bisa memasukkan nama atau kata
 *   sandi sungguhan. Jangan menambahkannya.
 */

type Level = GameLevel<'cipher-desk'>;
type Step = CipherStep & { say: string };

const STAMP: Record<string, LevelStamp> = {
  l1: { emoji: '💡', label: 'Lampu' },
  l2: { emoji: '🔢', label: 'Biner' },
  l3: { emoji: '🔤', label: 'Huruf' },
  l4: { emoji: '✉️', label: 'Pesan' },
  l5: { emoji: '📖', label: 'Terbaca' },
  l6: { emoji: '🗝️', label: 'Kunci' },
  l7: { emoji: '🔎', label: 'Tersering' },
  l8: { emoji: '🔁', label: 'Berganti' },
  l9: { emoji: '🔓', label: 'Brankas' },
};

function fail(msg: string): never {
  throw new Error(`Sandi Rahasia: ${msg}`);
}

function lvl(steps: Step[], challenge?: true): Level {
  const [first, ...rest] = steps;
  for (const s of steps) {
    if (/\d/.test(s.say)) fail(`narasi berangka "${s.say}"`);
    if (s.say.length > 70) fail(`narasi ${s.say.length} karakter "${s.say}"`);
  }
  const { say, ...step } = first!;
  return { id: '', narration: say, data: { steps: [step, ...rest], ...(challenge ? { challenge } : {}) } };
}

function slot(id: string, ...variants: Level[]): Level[] {
  if (variants.length !== 6) fail(`${id} harus 6 varian, ada ${variants.length}`);
  return variants.map((v) => ({ ...v, id, stamp: STAMP[id] }));
}

/* ---------- langkah ---------- */

/** Angka soal: jumlah lampunya sendiri tidak boleh kebetulan benar. */
function lampNumber(n: number, lamps: number, where: string): number {
  if (n < 2 || n >= 2 ** lamps) fail(`${where}: ${n} di luar ${lamps} lampu`);
  if (litCount(n) === n) fail(`${where}: ${n} = banyaknya lampu`);
  return n;
}
const lopsided = (n: number, lamps: number, where: string): number => {
  if (mirrored(n, lamps) === n) fail(`${where}: ${n} sama saja dibaca terbalik`);
  return lampNumber(n, lamps, where);
};

const count = (n: number, say: string): Step => ({ task: { kind: 'count', lamps: 4, n: lopsided(n, 4, 'l1') }, say });
const light = (n: number): Step => ({ task: { kind: 'light', lamps: LAMPS, n: lampNumber(n, LAMPS, 'l2') }, say: `Nyalakan lampu sampai jumlahnya ${terbilang(n)}.` });

function word(w: string, max: number): string {
  if (![...w].every((c) => ABC.includes(c))) fail(`"${w}" bukan huruf besar semua`);
  if (w.length < 4 || w.length > max) fail(`"${w}" ${w.length} huruf`);
  return w;
}

function crypt(kind: 'write' | 'read', plain: string, keys: number[], say: string, found?: true): Step {
  word(plain, 7);
  if (keys.some((k) => k < 1 || k >= LETTERS / 2)) fail(`kunci ${keys} untuk "${plain}"`);
  const t = { kind, plain, keys };
  const right = answer(t);
  if (backwards(t) === right) fail(`"${plain}" sama saja ke dua arah`);
  if (new Set(right).size > 6) fail(`"${plain}": ${new Set(right).size} huruf jawaban berbeda`);
  const cards = cardsFor(t);
  if (cards.length !== CARDS) fail(`"${plain}": ${cards.length} kartu`);
  if (keys.length > 1) {
    if (new Set(keys).size !== keys.length || oneKey(t) === right) fail(`"${plain}": kuncinya tidak berganti`);
  }
  return { task: { ...t, cards, ...(found ? { found } : {}) }, say };
}
const wraps = (plain: string, k: number) => [...plain].some((c) => ABC.indexOf(c) + k >= LETTERS);

function crib(plain: string, key: number): Step {
  if (key < 4 || key > 12) fail(`kunci ${key} di l6`);
  return { task: { kind: 'crib', plain: word(plain, 5), key }, say: 'Arti kata ini sudah ketahuan. Cari kuncinya di roda.' };
}

function often(plain: string, key: number, say: string): Step {
  const letters = plain.split(' ').join('');
  if (letters.length < 12 || letters.length > 17 || plain.split(' ').some((w) => w.length > 7)) fail(`pesan "${plain}"`);
  const [a, b] = tally(letters);
  if (a![0] !== 'A' || a![1] - b![1] < 2) fail(`"${plain}": A bukan yang jelas tersering`);
  if (letters[0] === 'A') fail(`"${plain}" diawali A: jebakan huruf pertama hilang`);
  if (key < 3 || key > 23 || shiftLetter('A', key) === 'A') fail(`kunci ${key} di l7`);
  return { task: { kind: 'often', plain, key }, say };
}

/* ---------- level ---------- */

const lampsToNumber = (a: number, b: number): Level =>
  lvl([count(a, 'Jumlahkan nilai lampu yang menyala. Berapa?'), count(b, 'Deretan lampu ini berapa?')]);

const numberToLamps = (a: number, b: number): Level => {
  lopsided(b, LAMPS, 'l2');
  return lvl([light(a), light(b)]);
};

const lampsToWord = (w: string): Level => lvl([{ task: { kind: 'spell', word: word(w, 4) }, say: 'Lampu ini mengirim huruf. Baca satu per satu!' }]);

type Pair = [plain: string, key: number];
const writing = (a: Pair, b: Pair): Level => {
  for (const [w, k] of [a, b]) if (wraps(w, k)) fail(`l4 "${w}" lewat Z`);
  return lvl([
    crypt('write', a[0], [a[1]], `Tulis kata ini jadi sandi. Kuncinya ${terbilang(a[1])}.`),
    crypt('write', b[0], [b[1]], `Satu kata lagi. Kuncinya ${terbilang(b[1])}.`),
  ]);
};
const reading = (a: Pair, b: Pair): Level => {
  if (wraps(...a) || !wraps(...b)) fail(`l5: hanya "${b[0]}" yang boleh lewat Z`);
  return lvl([
    crypt('read', a[0], [a[1]], `Baca sandi ini. Kuncinya ${terbilang(a[1])}.`),
    crypt('read', b[0], [b[1]], `Satu sandi lagi. Kuncinya ${terbilang(b[1])}.`),
  ]);
};
const cracking = (known: string, key: number, fresh: string): Level =>
  lvl([crib(known, key), crypt('read', fresh, [key], 'Kuncinya ketemu! Sekarang baca kata ini.', true)]);

const counting = (a: Pair, b: Pair): Level =>
  lvl(
    [
      often(...a, 'Huruf A paling sering muncul dalam bahasa kita. Cari kuncinya!'),
      often(...b, 'Pesan baru, kunci baru. Huruf apa yang tersering?'),
    ],
    true,
  );

const rolling = (keys: number[], a: string, b: string): Level =>
  lvl(
    [
      crypt('write', a, keys, 'Kuncinya berganti di tiap huruf. Tulis sandinya.'),
      crypt('read', b, keys, 'Sekarang baca sandi yang kuncinya berganti.'),
    ],
    true,
  );

const vault = (key: number, w: string, n: number): Level => {
  if (terbilang(n).toUpperCase() !== w) fail(`brankas: "${w}" bukan ${n}`);
  return lvl([
    { task: { kind: 'count', lamps: LAMPS, n: lampNumber(key, LAMPS, 'l9'), bare: true }, say: 'Lampu ini menyimpan kunci sandinya. Berapa?' },
    crypt('read', w, [key], 'Pakai kunci itu untuk membaca pesannya.'),
    { task: { kind: 'light', lamps: LAMPS, n: lopsided(n, LAMPS, 'l9'), bare: true, word: w }, say: 'Buka brankasnya! Nyalakan lampu sesuai isi pesan.' },
  ]);
};

const config: GameConfig<'cipher-desk'> = {
  id: 'sandi-rahasia',
  group: 'sd3',
  title: 'Sandi Rahasia',
  emoji: '🔐',
  template: 'cipher-desk',
  hints: true,
  project: { title: 'Buku Ruang Sandi' },
  levels: [
    slot('l1', lampsToNumber(10, 11), lampsToNumber(12, 13), lampsToNumber(5, 14), lampsToNumber(3, 11), lampsToNumber(10, 7), lampsToNumber(12, 14)),
    slot('l2', numberToLamps(21, 19), numberToLamps(18, 13), numberToLamps(20, 11), numberToLamps(24, 22), numberToLamps(9, 26), numberToLamps(12, 25)),
    slot('l3', lampsToWord('TOPI'), lampsToWord('KOTA'), lampsToWord('ROTI'), lampsToWord('SAPU'), lampsToWord('MEJA'), lampsToWord('GULA')),
    slot(
      'l4',
      writing(['BUKU', 3], ['SURAT', 4]),
      writing(['PINTU', 2], ['KAPAL', 5]),
      writing(['TALI', 4], ['LAMPU', 3]),
      writing(['TENDA', 5], ['KOTAK', 2]),
      writing(['PASIR', 6], ['JALAN', 4]),
      writing(['GURU', 5], ['BATU', 3]),
    ),
    slot(
      'l5',
      reading(['PETA', 4], ['TUGAS', 8]),
      reading(['RUMAH', 3], ['KUNCI', 7]),
      reading(['TAMAN', 5], ['PUTIH', 9]),
      reading(['PASAR', 6], ['MUSIK', 8]),
      reading(['HUTAN', 4], ['SUARA', 9]),
      reading(['BENDERA', 5], ['WARNA', 6]),
    ),
    slot(
      'l6',
      cracking('HALO', 5, 'TEMAN'),
      cracking('BUKA', 7, 'KORAN'),
      cracking('PAGI', 9, 'MAKAN'),
      cracking('SIAP', 8, 'LARI'),
      cracking('AWAS', 10, 'SEPEDA'),
      cracking('BAIK', 11, 'KERETA'),
    ),
    slot(
      'l7',
      counting(['KACA MATA ADA DI TAS', 6], ['RAPAT DI HALAMAN', 11]),
      counting(['SAYA PAKAI TAS', 4], ['LAMPU HALAMAN PADAM', 9]),
      counting(['MASAK AYAM BAKAR', 8], ['TANAM PADI DI SAWAH', 13]),
      counting(['PASAR MALAM RAMAI', 5], ['BACA KATA KETIGA', 15]),
      counting(['TAMAN ADA DI KANAN', 7], ['RAJA SUKA MANGGA', 10]),
      counting(['JANGAN LUPA BAWA AIR', 3], ['PANAH KE ARAH KANAN', 12]),
    ),
    slot(
      'l8',
      rolling([1, 2, 3], 'KUDA', 'HUJAN'),
      rolling([2, 3, 1], 'RODA', 'KURSI'),
      rolling([3, 1, 2], 'PITA', 'GAJAH'),
      rolling([1, 3, 2], 'MADU', 'RAKET'),
      rolling([2, 1, 3], 'KOPI', 'TANGGA'),
      rolling([3, 2, 1], 'BOLA', 'NANAS'),
    ),
    slot(
      'l9',
      vault(4, 'TUJUH', 7),
      vault(6, 'LIMA', 5),
      vault(9, 'ENAM', 6),
      vault(5, 'SEBELAS', 11),
      vault(7, 'TIGA', 3),
      vault(12, 'DELAPAN', 8),
    ),
  ],
};

export default config;
