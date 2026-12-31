/**
 * Satu-satunya sumber logika template `logic-gate` (Gerbang Logika, `sd3`):
 * membaca pengunjung, MENJALANKAN aturan pintu, dan menilai hasilnya. Dipakai
 * template, builder `games/sd3/gerbang-logika.ts`, `scripts/check-gate-levels.mjs`
 * (CI), dan skrip narasi.
 *
 * Yang dinilai siapa yang masuk, bukan susunan kartunya. Pengunjungnya selalu
 * memuat semua kombinasi, jadi "lulus" = senilai dengan aturan yang diminta, dan
 * aturan lain yang senilai ikut diterima.
 *
 * Ciri pengunjung HANYA barang bawaan: tak ada ciri tubuh, tak ada nama orang.
 */

export type Thing = 'tiket' | 'anggota' | 'gelang' | 'helm' | 'senter' | 'kamera' | 'tas' | 'makanan' | 'payung';
export const THINGS: Thing[] = ['tiket', 'anggota', 'gelang', 'helm', 'senter', 'kamera', 'tas', 'makanan', 'payung'];

/**
 * Kartu aturan: nama barang, `!barang` (BUKAN), `dan`, `atau`, atau `lolos`
 * (hasil gerbang pertama, hanya di gerbang kedua).
 */
export type CardId = string;
export type Ref = CardId | { slot: number };

/** Satu gerbang: satu syarat, atau dua syarat yang digabung `op`. */
export interface Gate {
  a: Ref;
  op?: Ref;
  b?: Ref;
}

/** Pengunjung = barang yang dibawanya. */
export type Visitor = Thing[];

/** `"tiket helm"` → pengunjung; `"-"` = tidak membawa apa-apa. */
export function parseVisitor(text: string): Visitor {
  if (text === '-') return [];
  return text.split(' ').map((t) => {
    if (!THINGS.includes(t as Thing)) throw new Error(`Barang "${t}" tak dikenal`);
    return t as Thing;
  });
}

/** `"(tiket atau helm) dan !tas"` → gerbang. Paling banyak dua gerbang. */
export function parseRule(text: string): Gate[] {
  const two = /^\((\S+) (dan|atau) (\S+)\) (dan|atau) (\S+)$/.exec(text);
  if (two) {
    return [
      { a: two[1]!, op: two[2]!, b: two[3]! },
      { a: 'lolos', op: two[4]!, b: two[5]! },
    ];
  }
  const one = /^(\S+)(?: (dan|atau) (\S+))?$/.exec(text);
  if (!one) throw new Error(`Aturan "${text}" tak terbaca`);
  return [one[2] ? { a: one[1]!, op: one[2], b: one[3]! } : { a: one[1]! }];
}

export type Pick = CardId | null;

export function resolve(ref: Ref, picks: readonly Pick[]): Pick {
  return typeof ref === 'string' ? ref : (picks[ref.slot] ?? null);
}

/** Barang di sebuah kartu syarat, tanpa BUKAN-nya. */
export const thingOf = (card: CardId): Thing => card.replace('!', '') as Thing;

/** Terbukakah tiap gerbang untuk pengunjung ini? Yang terakhir = pintunya. */
export function gateResults(gates: readonly Gate[], picks: readonly Pick[], who: Visitor): boolean[] {
  const out: boolean[] = [];
  const meets = (ref: Ref): boolean => {
    const card = resolve(ref, picks);
    if (card === null) throw new Error('kotak aturan masih kosong');
    if (card === 'lolos') return out[out.length - 1]!;
    return card.startsWith('!') ? !who.includes(thingOf(card)) : who.includes(card as Thing);
  };
  for (const g of gates) {
    if (!g.op) {
      out.push(meets(g.a));
      continue;
    }
    const [x, y] = [meets(g.a), meets(g.b!)];
    out.push(resolve(g.op, picks) === 'dan' ? x && y : x || y);
  }
  return out;
}

export function opens(gates: readonly Gate[], picks: readonly Pick[], who: Visitor): boolean {
  const r = gateResults(gates, picks, who);
  return r[r.length - 1]!;
}

/**
 * - `mark`  aturannya jadi; anak menyentuh semua yang boleh masuk
 * - `table` aturannya jadi; anak mengisi buka/tutup untuk tiap kemungkinan
 * - `build` anak mengisi kotak aturan. Yang diminta ada di papan (`say`), di
 *   catatan kemarin (`show: 'log'`), atau di tabel (`show: 'table'`).
 */
export interface GateStep {
  kind: 'mark' | 'table' | 'build';
  /** Kalimat langkah kedua dst. (yang pertama = narasi level). Tanpa angka. */
  say?: string;
  /** Aturan yang diminta, tulisan `parseRule`. */
  goal: string;
  /** Pengunjung, tulisan `parseVisitor`, menurut urutan lewat. */
  people: string[];
  gates: Gate[];
  /** Kartu yang bisa dipilih untuk tiap kotak kosong. */
  slots: CardId[][];
  /** Contoh jawaban, satu kartu per kotak kosong. */
  solution: CardId[];
  show?: 'log' | 'table';
  /** Aturan keliru yang harus diperbaiki; anak menunjuk buktinya dulu. */
  given?: CardId[];
}

export interface LogicGateData {
  steps: GateStep[];
  challenge?: boolean;
}

/** Hasil yang diminta untuk tiap pengunjung. */
export function wanted(step: GateStep): boolean[] {
  const goal = parseRule(step.goal);
  return step.people.map((p) => opens(goal, [], parseVisitor(p)));
}

/** Hasil aturan anak untuk tiap pengunjung. */
export function results(step: GateStep, picks: readonly Pick[]): boolean[] {
  return step.people.map((p) => opens(step.gates, picks, parseVisitor(p)));
}

/** Pengunjung pertama yang diperlakukan salah; −1 = semuanya benar. */
export function firstWrong(got: readonly (boolean | null)[], want: readonly boolean[]): number {
  return want.findIndex((w, i) => got[i] !== w);
}

export const passes = (step: GateStep, picks: readonly Pick[]): boolean =>
  picks.every((p) => p !== null) && firstWrong(results(step, picks), wanted(step)) < 0;

/** Semua cara mengisi kotak aturan. */
export function allPicks(step: GateStep): CardId[][] {
  return step.slots.reduce<CardId[][]>((acc, options) => acc.flatMap((p) => options.map((o) => [...p, o])), [[]]);
}

/** Petunjuk: aturan benar yang paling dekat dengan isian anak. */
export function nearest(step: GateStep, picks: readonly Pick[]): CardId[] {
  let best = step.solution;
  let bestDiff = Infinity;
  for (const p of allPicks(step)) {
    const diff = p.filter((c, i) => c !== picks[i]).length;
    if (diff < bestDiff && passes(step, p)) {
      best = p;
      bestDiff = diff;
    }
  }
  return best;
}

/** Tulisan pendek di kartu. */
const LABEL: Record<Thing, string> = {
  tiket: 'tiket',
  anggota: 'kartu anggota',
  gelang: 'gelang',
  helm: 'helm',
  senter: 'senter',
  kamera: 'kamera',
  tas: 'tas besar',
  makanan: 'makanan',
  payung: 'payung',
};
export function cardText(card: CardId): string {
  if (card === 'dan' || card === 'atau') return card.toUpperCase();
  if (card === 'lolos') return 'lolos gerbang\u00a01';
  // "BUKAN kartu anggota" jadi tiga baris di kotak aturan.
  if (card === '!anggota') return 'BUKAN anggota';
  return `${card.startsWith('!') ? 'BUKAN ' : ''}${LABEL[thingOf(card)]}`;
}

/** Kalimat tetap. Dibacakan, jadi tanpa angka. */
export const GATE_LINES = {
  find: 'Aturan ini keliru. Sentuh orang yang membuktikannya!',
  notProof: 'Untuk orang ini, pintunya sudah benar. Cari yang lain!',
  fix: 'Itu buktinya! Sekarang perbaiki aturannya.',
  blank: 'Masih ada kotak aturan yang kosong. Isi dulu, ya!',
  blankTable: 'Isi dulu semua baris tabelnya, ya!',
  nobody: 'Sentuh dulu orang yang boleh masuk, ya!',
  /** Aturan anak keliru (build). */
  wrongIn: 'Ada yang masuk, padahal tidak boleh. Ubah aturannya!',
  wrongOut: 'Ada yang tertahan, padahal boleh masuk. Ubah aturannya!',
  wrongLog: 'Hasilnya beda dari catatan kemarin. Ubah aturannya!',
  wrongTable: 'Hasilnya beda dari tabelnya. Ubah aturannya!',
  /** Pilihan anak keliru (mark, table). */
  missed: 'Orang ini ternyata boleh masuk. Baca lagi aturannya!',
  extra: 'Orang ini ternyata tidak boleh masuk. Baca lagi aturannya!',
  row: 'Ada baris yang belum tepat. Baca lagi aturannya!',
  /** Arti kata penghubung = petunjuk pertama. */
  dan: 'Arti "dan": harus punya dua-duanya.',
  atau: 'Arti "atau": cukup salah satu. Punya dua-duanya juga boleh.',
  bukan: 'Arti "bukan": yang membawa barang itu tidak memenuhi syarat.',
  gates: 'Hitung gerbang pertama dulu, baru gerbang kedua.',
} as const;

/** Arti kata yang dibutuhkan langkah ini (petunjuk pertama). */
export function meaning(step: GateStep): string | null {
  if (step.goal.startsWith('(')) return GATE_LINES.gates;
  if (step.goal.includes('!') && !step.given) return GATE_LINES.bukan;
  if (step.goal.includes(' dan ')) return GATE_LINES.dan;
  if (step.goal.includes(' atau ')) return GATE_LINES.atau;
  return null;
}

/** Semua kalimat mesin yang mungkin terdengar di satu langkah (skrip narasi). */
export function gateLines(step: GateStep): string[] {
  const L = GATE_LINES;
  const out: string[] = [];
  if (step.kind === 'mark') out.push(L.nobody, L.missed, L.extra);
  if (step.kind === 'table') out.push(L.blankTable, L.row);
  if (step.kind === 'build') {
    out.push(L.blank);
    if (step.show === 'log') out.push(L.wrongLog);
    else if (step.show === 'table') out.push(L.wrongTable);
    else out.push(L.wrongIn, L.wrongOut);
  }
  if (step.given) out.push(L.find, L.notProof, L.fix);
  const m = meaning(step);
  if (m) out.push(m);
  return out;
}
