/**
 * Satu-satunya sumber logika template `cipher-desk` (Sandi Rahasia, `sd3`):
 * lampu biner, sandi geser dengan roda, dan menebak kunci. Dipakai template,
 * builder `games/sd3/sandi-rahasia.ts`, `scripts/check-cipher-levels.mjs` (CI),
 * dan skrip narasi.
 *
 * Huruf bernomor A = 1 … Z = 26. Menulis sandi = MAJU sebanyak kuncinya
 * (lingkaran luar → dalam), membaca = MUNDUR (dalam → luar).
 *
 * Roda tidak pernah menerjemahkan otomatis: anak membaca pasangannya sendiri.
 */

export const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const LETTERS = 26;
export const LAMPS = 5;
/** Kartu huruf di soal menulis/membaca (dua baris lima). */
export const CARDS = 10;

export type CipherTask =
  /** Lampu → angka. `lamps` = banyak lampu di papan. `bare` = nilai lampu disembunyikan. */
  | { kind: 'count'; lamps: number; n: number; bare?: true }
  /** Angka → lampu. `word` = angkanya tertulis sebagai pesan yang tadi dibaca (brankas). */
  | { kind: 'light'; lamps: number; n: number; bare?: true; word?: string }
  /** Lampu → huruf, satu per satu sampai jadi kata. */
  | { kind: 'spell'; word: string }
  /**
   * Sandi geser. `plain` = kata aslinya, `keys` = satu kunci, atau tiga kunci
   * yang bergantian. `found` = kuncinya hasil temuan langkah sebelumnya, jadi
   * rodanya sudah terpasang.
   */
  | { kind: 'write' | 'read'; plain: string; keys: number[]; cards: string[]; found?: true }
  /** Cari kunci dari satu kata yang artinya sudah ketahuan. */
  | { kind: 'crib'; plain: string; key: number }
  /** Tebak kunci dari huruf yang paling sering muncul (bahasa Indonesia: A). */
  | { kind: 'often'; plain: string; key: number };

export interface CipherStep {
  task: CipherTask;
  /** Kalimat langkah ke-2 dst. (langkah pertama = `level.narration`). */
  say?: string;
}

export interface CipherDeskData {
  steps: CipherStep[];
  /** Level pengayaan: tanda "Tantangan" di layar. */
  challenge?: true;
}

/* ---------- lampu ---------- */

/** Nilai tiap lampu, kiri ke kanan: 16, 8, 4, 2, 1. */
export const weights = (lamps: number): number[] => Array.from({ length: lamps }, (_, i) => 2 ** (lamps - 1 - i));
export const toLamps = (n: number, lamps: number): boolean[] => weights(lamps).map((w) => Math.floor(n / w) % 2 === 1);
export const fromLamps = (on: readonly boolean[]): number => on.reduce((sum, b) => sum * 2 + (b ? 1 : 0), 0);
/** Deretan yang sama dibaca dari kanan. */
export const mirrored = (n: number, lamps: number): number => fromLamps([...toLamps(n, lamps)].reverse());
export const litCount = (n: number): number => toLamps(n, 8).filter(Boolean).length;

/* ---------- huruf ---------- */

export const numberOf = (letter: string): number => ABC.indexOf(letter) + 1;
export const letterOf = (n: number): string => ABC[n - 1]!;
export const wrap = (k: number): number => ((k % LETTERS) + LETTERS) % LETTERS;
/** Geser satu huruf; lewat Z kembali ke A. Selain huruf dibiarkan. */
export const shiftLetter = (letter: string, k: number): string => {
  const i = ABC.indexOf(letter);
  return i < 0 ? letter : ABC[wrap(i + k)]!;
};
export const shiftText = (text: string, k: number): string => [...text].map((c) => shiftLetter(c, k)).join('');
export const keyAt = (keys: readonly number[], i: number): number => keys[i % keys.length]!;
export const encode = (plain: string, keys: readonly number[]): string => [...plain].map((c, i) => shiftLetter(c, keyAt(keys, i))).join('');

type WordTask = Extract<CipherTask, { kind: 'write' | 'read' }>;
/** Yang tertulis di layar dan yang harus disusun anak. */
export const given = (t: Pick<WordTask, 'kind' | 'plain' | 'keys'>): string => (t.kind === 'write' ? t.plain : encode(t.plain, t.keys));
export const answer = (t: Pick<WordTask, 'kind' | 'plain' | 'keys'>): string => (t.kind === 'write' ? encode(t.plain, t.keys) : t.plain);
/** Hasil kalau geserannya ke arah terbalik. */
export const backwards = (t: Pick<WordTask, 'kind' | 'plain' | 'keys'>): string => {
  const dir = t.kind === 'write' ? -1 : 1;
  return [...given(t)].map((c, i) => shiftLetter(c, dir * keyAt(t.keys, i))).join('');
};
/** Hasil kalau kunci pertama dipakai terus padahal kuncinya berganti. */
export const oneKey = (t: Pick<WordTask, 'kind' | 'plain' | 'keys'>): string => shiftText(given(t), (t.kind === 'write' ? 1 : -1) * t.keys[0]!);

/** Kartu huruf: yang benar, lalu yang salah arah, satu kunci terus, dan meleset satu. Urut abjad supaya tak membocorkan. */
export function cardsFor(t: Pick<WordTask, 'kind' | 'plain' | 'keys'>): string[] {
  const out = new Set(answer(t));
  const near = [...answer(t)].flatMap((c) => [shiftLetter(c, 1), shiftLetter(c, -1)]);
  for (const c of [...backwards(t), ...(t.keys.length > 1 ? oneKey(t) : ''), ...near]) if (out.size < CARDS) out.add(c);
  return [...out].sort();
}

/** Banyaknya tiap huruf, dari yang paling sering. */
export function tally(text: string): [string, number][] {
  const n = new Map<string, number>();
  for (const c of text) if (ABC.includes(c)) n.set(c, (n.get(c) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/* ---------- salahnya di mana ---------- */

/**
 * Kalimat umpan balik. Tulisan di layar = persis yang diucapkan.
 */
export const CIPHER_LINES = {
  sum: 'Belum cocok. Jumlahkan nilai lampu yang menyala.',
  lamps: 'Itu banyaknya lampu. Jumlahkan nilainya.',
  digits: 'Itu deretan lampunya. Jumlahkan nilai yang menyala.',
  mirror: 'Terbalik. Lampu bernilai satu ada di kanan.',
  less: 'Lampunya masih kurang.',
  more: 'Lampunya kelebihan.',
  letterNear: 'Hampir! Hitung lagi lampu paling kanan.',
  letter: 'Belum cocok. Hitung lagi nilai lampunya.',
  backWrite: 'Terbalik. Dari lingkaran luar ke lingkaran dalam.',
  backRead: 'Terbalik. Dari lingkaran dalam ke lingkaran luar.',
  oneKey: 'Kuncinya berganti. Putar lagi roda di tiap huruf.',
  word: 'Huruf yang goyang belum cocok.',
  keyNear: 'Hampir! Huruf awalnya jangan ikut dihitung.',
  keyBack: 'Terbalik. Huruf asli ada di lingkaran luar.',
  key: 'Belum pas. Pasangan hurufnya belum bertemu di roda.',
  oftenFirst: 'Itu huruf pertama. Cari yang paling sering muncul.',
  often: 'Belum terbaca. Pertemukan A dengan huruf tersering.',
} as const;
export type CipherFault = keyof typeof CIPHER_LINES;

/** `typed` = yang ditulis anak apa adanya, misalnya "1011". */
export function countFault(t: { lamps: number; n: number }, typed: string): CipherFault {
  const row = toLamps(t.n, t.lamps).map(Number).join('');
  if (typed.length > 1 && (typed === row || typed === row.replace(/^0+/, ''))) return 'digits';
  const v = Number(typed);
  if (v === litCount(t.n)) return 'lamps';
  return v === mirrored(t.n, t.lamps) ? 'mirror' : 'sum';
}

export function lightFault(t: { lamps: number; n: number }, on: readonly boolean[]): CipherFault {
  const v = fromLamps(on);
  if (v === mirrored(t.n, t.lamps)) return 'mirror';
  return v < t.n ? 'less' : 'more';
}

export function spellFault(right: string, tapped: string): CipherFault {
  const n = numberOf(right);
  const v = numberOf(tapped);
  if (v === mirrored(n, LAMPS)) return 'mirror';
  return Math.floor(n / 2) === Math.floor(v / 2) ? 'letterNear' : 'letter';
}

export function wordFault(t: WordTask, typed: string): CipherFault {
  if (typed === backwards(t)) return t.kind === 'write' ? 'backWrite' : 'backRead';
  return t.keys.length > 1 && typed === oneKey(t) ? 'oneKey' : 'word';
}

export function keyFault(t: Extract<CipherTask, { kind: 'crib' | 'often' }>, k: number): CipherFault {
  if (t.kind === 'often') return k === wrap(ABC.indexOf(shiftLetter(t.plain[0]!, t.key))) ? 'oftenFirst' : 'often';
  if (k === wrap(-t.key)) return 'keyBack';
  return k === wrap(t.key + 1) ? 'keyNear' : 'key';
}

/** Kalimat umpan balik yang mungkin terdengar di sebuah langkah. */
export function cipherLines(t: CipherTask): string[] {
  const L = CIPHER_LINES;
  switch (t.kind) {
    case 'count':
      return [L.sum, L.lamps, L.digits, L.mirror];
    case 'light':
      return [L.mirror, L.less, L.more];
    case 'spell':
      return [L.mirror, L.letterNear, L.letter];
    case 'write':
    case 'read':
      return [t.kind === 'write' ? L.backWrite : L.backRead, L.word, ...(t.keys.length > 1 ? [L.oneKey] : [])];
    case 'crib':
      return [L.key, L.keyNear, L.keyBack];
    case 'often':
      return [L.oftenFirst, L.often];
  }
}
