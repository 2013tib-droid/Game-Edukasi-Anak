/**
 * Satu-satunya sumber logika template `rhythm-twin` (Irama Kembar, `sd3`):
 * kelipatan, faktor, KPK, FPB, dan pohon faktor. Dipakai template, builder
 * `games/sd3/irama-kembar.ts`, `scripts/check-rhythm-levels.mjs` (CI), dan
 * skrip narasi.
 *
 * Irama di sini BUKAN uji refleks: anak menebak dulu, baru iramanya diputar.
 * Semua bunyi juga terlihat sebagai lampu, jadi bisa dimainkan tanpa suara.
 */

export type Player = 'gong' | 'kendang' | 'rebana' | 'lampu';

/** Keterangan di kartu, mis. "Bus kota" · "tiap 10 menit". */
export interface Tag {
  label: string;
  text: string;
  /** Id seni registry (`ui/items.ts`). */
  item?: string;
}

export type RhythmTask =
  /** Tandai semua ketukan yang berbunyi, lalu putar. */
  | { kind: 'mark'; tool: Player; every: number; beats: number }
  /** Pasang bendera di ketukan pertama saat semuanya berbunyi bersama. */
  | { kind: 'meet'; tools: Player[]; every: number[]; beats: number }
  /** Perpanjang dua deret kelipatan, lalu sentuh KPK-nya. */
  | { kind: 'chase'; nums: [number, number] }
  /** Tandai semua panjang potongan (= faktor) yang pas. */
  | { kind: 'cut'; length: number }
  /** Potong dua pita sama panjang, sepanjang mungkin. */
  | { kind: 'cuts'; lengths: [number, number] }
  /** Tulis KPK / FPB lewat papan angka. */
  | {
      kind: 'type';
      op: Op;
      nums: number[];
      tags?: Tag[];
      unit?: string;
      /** Soal waktu: kalimatnya "lebih awal", bukan "lebih kecil". */
      time?: true;
      /** Istilah KPK/FPB sudah dikenal: tertukar disebut namanya. */
      named?: true;
      /** Pilih dulu KPK atau FPB, baru menghitung. */
      choose?: true;
      /** Tampilkan faktor prima kedua bilangan (sesudah pohon faktor). */
      factors?: true;
    }
  /** Langkah lanjutan: isi tiap kantong, atau tanggal berikutnya. */
  | { kind: 'calc'; op: 'bagi' | 'tanggal'; a: number; b: number; tags: Tag[]; unit?: string; prefix?: string }
  /** Pecah bilangan sampai semuanya prima. */
  | { kind: 'tree'; n: number };

export type Op = 'kpk' | 'fpb';

export interface RhythmStep {
  task: RhythmTask;
  /** Kalimat langkah ke-2 dst. (langkah pertama = `level.narration`). */
  say?: string;
  /** Pengayaan: tanda "Tantangan" di langkah ini. */
  hard?: true;
}

export interface RhythmTwinData {
  steps: RhythmStep[];
}

/* ---------- hitungan ---------- */

export const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
export const fpbOf = (nums: readonly number[]): number => nums.reduce(gcd);
export const kpkOf = (nums: readonly number[]): number => nums.reduce((a, b) => (a / gcd(a, b)) * b);
export const factorsOf = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
export const multiplesOf = (n: number, upTo: number): number[] => Array.from({ length: Math.floor(upTo / n) }, (_, i) => n * (i + 1));
export const isPrime = (n: number): boolean => n > 1 && factorsOf(n).length === 2;
/** Faktor prima dari yang terkecil: 24 → 2, 2, 2, 3. */
export function primesOf(n: number): number[] {
  const out: number[] = [];
  let rest = n;
  for (let p = 2; rest > 1; p += 1)
    while (rest % p === 0) {
      out.push(p);
      rest /= p;
    }
  return out;
}

/** Tombol pemecah di pohon faktor: empat prima + dua jebakan yang bukan prima. */
export const SPLITTERS = [2, 3, 4, 5, 6, 7] as const;

/** Paling banyak kelipatan per deret di `chase` (dua baris × empat). */
export const CHASE_MAX = 8;

export const goalOf = (t: Extract<RhythmTask, { kind: 'type' | 'calc' | 'meet' }>): number => {
  if (t.kind === 'meet') return kpkOf(t.every);
  if (t.kind === 'calc') return t.op === 'bagi' ? t.a / t.b : t.a + t.b;
  return t.op === 'kpk' ? kpkOf(t.nums) : fpbOf(t.nums);
};

/* ---------- salahnya di mana ---------- */

/**
 * Kalimat umpan balik. Tulisan di layar = persis yang diucapkan. Bilangannya
 * sendiri diperlihatkan di kartu, bukan di kalimatnya.
 */
export const RHYTHM_LINES = {
  quiet: 'Di ketukan ini alat musiknya diam.',
  missed: 'Di ketukan ini ada bunyi yang belum ditandai.',
  later: 'Benar bersama, tapi ada yang lebih awal.',
  smaller: 'Benar, tapi ada yang lebih kecil.',
  one: 'Belum bersama. Baru sebagian yang pas.',
  none: 'Belum ada yang pas di situ.',
  notBoth: 'Bilangan itu belum ada di dua deret.',
  rest: 'Masih ada sisanya.',
  more: 'Masih ada panjang lain yang pas.',
  longer: 'Pas, tapi masih bisa lebih panjang.',
  larger: 'Pas, tapi masih bisa lebih besar.',
  big: 'Terlalu besar, tidak muat.',
  isFpb: 'Itu FPB. Yang dicari KPK.',
  isKpk: 'Itu KPK. Yang dicari FPB.',
  bagi: 'Belum pas. Bagi rata ke semua kantong.',
  tanggal: 'Belum pas. Hitung maju dari hari ini.',
  notPrime: 'Itu bukan bilangan prima.',
  noDiv: 'Tidak habis dibagi bilangan itu.',
} as const;
export type LineId = keyof typeof RHYTHM_LINES;

/** Kenapa ketukan `at` belum jawabannya; `null` = benar. */
export function meetFault(every: readonly number[], at: number, time = true): LineId | null {
  if (at === kpkOf(every)) return null;
  const hits = every.filter((e) => at % e === 0).length;
  if (hits === every.length) return time ? 'later' : 'smaller';
  return hits ? 'one' : 'none';
}

export function shareFault(nums: readonly number[], n: number): LineId | null {
  if (n === fpbOf(nums)) return null;
  if (n > Math.min(...nums)) return 'big';
  return nums.every((x) => x % n === 0) ? 'larger' : 'rest';
}

export function typeFault(t: Extract<RhythmTask, { kind: 'type' | 'calc' }>, n: number): LineId | null {
  if (n === goalOf(t)) return null;
  if (t.kind === 'calc') return t.op;
  if (t.named && n === fpbOf(t.nums) && t.op === 'kpk') return 'isFpb';
  if (t.named && n === kpkOf(t.nums) && t.op === 'fpb') return 'isKpk';
  return t.op === 'kpk' ? meetFault(t.nums, n, !!t.time) : shareFault(t.nums, n);
}

/** Kalimat umpan balik yang mungkin terdengar di sebuah langkah. */
export function rhythmLines(t: RhythmTask): string[] {
  const ids = ((): LineId[] => {
    switch (t.kind) {
      case 'mark':
        return ['quiet', 'missed'];
      case 'meet':
        return ['later', 'one', 'none'];
      case 'chase':
        return ['smaller', 'notBoth'];
      case 'cut':
        return ['rest', 'more'];
      case 'cuts':
        return ['rest', 'longer'];
      case 'calc':
        return [t.op];
      case 'tree':
        return ['notPrime', 'noDiv'];
      case 'type':
        return t.op === 'kpk'
          ? [t.time ? 'later' : 'smaller', 'one', 'none', ...(t.named ? (['isFpb'] as const) : [])]
          : ['rest', 'larger', 'big', ...(t.named ? (['isKpk'] as const) : [])];
    }
  })();
  return ids.map((id) => RHYTHM_LINES[id]);
}
