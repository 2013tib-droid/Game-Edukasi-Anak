/**
 * Meja Redaksi (template `news-desk`, `sd3`) — SATU sumber untuk bentuk soal,
 * penilaian, dan kalimat tanggapan pembaca. Dipakai template `NewsDesk.tsx`,
 * builder config (`games/sd3/meja-redaksi.ts`), `scripts/check-news-levels.mjs`,
 * DAN `scripts/extract-narration.mjs`.
 *
 * Isi berita TIDAK dibacakan (keputusan pemilik 2026-12-31: anak kelas 5–6
 * membacanya sendiri), jadi boleh memuat angka. Yang dibacakan hanya petunjuk
 * (`say`) dan kalimat di `NEWS_LINES`; keduanya tanpa digit.
 */

/** Alasan sebuah pilihan keliru = tanggapan yang didengar anak. */
export const NEWS_LINES = {
  /** Judul. */
  narrow: 'Itu cuma sebagian kecil dari beritanya.',
  absent: 'Lho, di beritanya tidak ada itu.',
  /** Pertanyaan untuk narasumber. */
  known: 'Itu sudah ditulis di beritanya.',
  /** Mencoret kalimat. */
  ontopic: 'Kalimat itu masih membahas topiknya.',
  /** Fakta atau pendapat. */
  fact: 'Ada yang bisa dicek kebenarannya. Itu fakta.',
  left: 'Masih ada pendapat yang tertinggal.',
  /** Simpulan & bukti. */
  noproof: 'Tidak ada buktinya di tulisan ini.',
  weak: 'Kalimat itu belum membuktikannya.',
  /** Dua catatan. */
  same: 'Dua baris itu artinya sama.',
  apart: 'Dua baris itu membahas hal yang berbeda.',
  unproven: 'Buktinya tidak berkata begitu.',
  /** Sumber & naskah. */
  hearsay: 'Ia cuma mendengar dari orang lain.',
  guess: 'Ia cuma menebak.',
  old: 'Itu kabar lama.',
  anon: 'Tidak jelas dari siapa kabarnya.',
  opinion: 'Isinya cuma pendapat.',
  /** Kata yang memihak. */
  neutral: 'Kata itu tidak memihak siapa-siapa.',
  praise: 'Itu memuji berlebihan.',
  mock: 'Itu masih merendahkan.',
  accuse: 'Itu menuduh tanpa bukti.',
  exaggerate: 'Itu melebih-lebihkan.',
  hide: 'Itu menutupi kejadian sebenarnya.',
  /** Petunjuk bagian kedua. */
  findProof: 'Sekarang, kalimat mana buktinya?',
  checkProof: 'Cocokkan dengan buktinya. Catatan mana yang benar?',
  replace: 'Sekarang, ganti dengan kata yang adil.',
} as const;

export type NewsFault = keyof typeof NEWS_LINES;

/** Tanpa `fault` = jawaban yang benar. */
export interface NewsChoice {
  text: string;
  fault?: NewsFault;
}

export interface NewsSource extends NewsChoice {
  /** Siapa / apa sumbernya. Tertulis di kartu sebelum dibuka. */
  from: string;
}

export type NewsTask =
  /** Pasang judul yang mewakili seluruh berita. */
  | { kind: 'title'; lines: string[]; choices: NewsChoice[] }
  /** Tanyakan yang BELUM ditulis. `at` = baris yang sudah menjawabnya. */
  | { kind: 'ask'; title: string; lines: string[]; answer: string; choices: { text: string; at?: number }[] }
  /** Coret satu kalimat yang melenceng dari topik. */
  | { kind: 'cut'; title: string; lines: string[]; out: number }
  /** Pindahkan SEMUA pendapat. `trap` = fakta yang terdengar memuji/menilai. */
  | { kind: 'opinion'; title: string; lines: string[]; opinions: number[]; trap: number }
  /** Pilih simpulan, lalu tandai salah satu kalimat buktinya. */
  | { kind: 'infer'; title: string; lines: string[]; claims: NewsChoice[]; proof: number[] }
  /**
   * Dua catatan wartawan. `a[i]` dan `b[i]` membahas hal yang SAMA; hanya
   * baris `clash` yang bertentangan. Catatan kedua diacak di layar. Kalau ada
   * `proof`, anak lalu memilih catatan mana yang cocok dengan buktinya.
   */
  | {
      kind: 'clash';
      title: string;
      a: string[];
      b: string[];
      clash: number;
      proof?: { from: string; text: string; right: 'a' | 'b' };
    }
  /** Buka tiga sumber, lalu pakai yang paling kuat. */
  | { kind: 'source'; ask: string; sources: NewsSource[] }
  /** Naskah mana yang layak terbit? */
  | { kind: 'worthy'; choices: NewsChoice[] }
  /** Sentuh kata yang memihak, lalu ganti. `fact` = kejadian sebenarnya. */
  | { kind: 'fair'; fact: string; sentence: string; word: string; choices: NewsChoice[] };

export interface NewsStep {
  task: NewsTask;
  /** Petunjuk langkah ke-2 dst.; langkah pertama memakai `level.narration`. */
  say?: string;
}

export interface NewsDeskData {
  steps: NewsStep[];
  challenge?: boolean;
}

/* ---------- penilaian ---------- */

export const bareWord = (w: string): string => w.replace(/[.,!?;:"“”]/g, '');

export function judgeCut(t: Extract<NewsTask, { kind: 'cut' }>, i: number): NewsFault | null {
  return i === t.out ? null : 'ontopic';
}

export function judgeOpinions(t: Extract<NewsTask, { kind: 'opinion' }>, picked: number[]): NewsFault | null {
  if (picked.some((i) => !t.opinions.includes(i))) return 'fact';
  return t.opinions.every((i) => picked.includes(i)) ? null : 'left';
}

export function judgeProof(t: Extract<NewsTask, { kind: 'infer' }>, i: number): NewsFault | null {
  return t.proof.includes(i) ? null : 'weak';
}

/** `i`, `j` = nomor HAL yang dibahas baris itu (bukan letaknya di layar). */
export function judgeClash(t: Extract<NewsTask, { kind: 'clash' }>, i: number, j: number): NewsFault | null {
  if (i !== j) return 'apart';
  return i === t.clash ? null : 'same';
}

export function judgeWord(t: Extract<NewsTask, { kind: 'fair' }>, word: string): NewsFault | null {
  return bareWord(word) === t.word ? null : 'neutral';
}

/* ---------- narasi ---------- */

/** Semua kalimat tetap yang bisa diucapkan template di langkah ini. */
export function newsLines({ task: t }: NewsStep): string[] {
  const of = (list: { fault?: NewsFault }[]) => list.flatMap((c) => (c.fault ? [c.fault] : []));
  const keys: NewsFault[] = (() => {
    switch (t.kind) {
      case 'title':
      case 'worthy':
        return of(t.choices);
      case 'ask':
        return ['known'];
      case 'cut':
        return ['ontopic'];
      case 'opinion':
        return ['fact', 'left'];
      case 'infer':
        return [...of(t.claims), 'weak', 'findProof'];
      case 'clash':
        return ['same', 'apart', ...(t.proof ? (['checkProof', 'unproven'] as const) : [])];
      case 'source':
        return of(t.sources);
      case 'fair':
        return ['neutral', 'replace', ...of(t.choices)];
    }
  })();
  return [...new Set(keys)].map((k) => NEWS_LINES[k]);
}
