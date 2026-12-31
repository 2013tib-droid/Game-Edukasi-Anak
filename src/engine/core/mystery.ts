/**
 * KOTAK MISTERI (`mystery-box`, SD Kelas 5 & 6, 2026-12-31): SATU sumber aturan.
 * Dipakai template `MysteryBox.tsx`, builder `src/games/sd3/kotak-misteri.ts`,
 * pemeriksa CI `scripts/check-mystery-levels.mjs`, dan `extract-narration.mjs`.
 *
 * Yang diajarkan: timbangannya SUDAH seimbang dan harus TETAP seimbang. Apa pun
 * yang dilakukan di satu sisi dilakukan juga di sisi lain, sampai kotaknya
 * sendirian. (Timbangan Seimbang `sd1` kebalikannya: menambah balok sampai
 * seimbang. Mesinnya sengaja terpisah; yang dipinjam cuma `tiltOf`.)
 *
 * Batas materi: CP Matematika Fase C (BSKAP 046/2025), "menemukan nilai yang
 * belum diketahui" dengan empat operasi, bilangan cacah sampai 1.000. Huruf (x)
 * dan kotak di kedua sisi = pengayaan, ditandai `challenge`.
 */

/** Batas bilangan aljabar Fase C. */
export const MYSTERY_MAX = 1000;

export type BoxTint = 'kayu' | 'biru' | 'merah' | 'hijau';

/** Balok di piring. `tint` = kotak misi yang isinya sudah diketahui (tertutup, tak berangka). */
export interface Weight {
  v: number;
  tint?: BoxTint;
  /** Hitungan yang belum dikerjakan, mis. "20 − 7": anak yang menghitungnya. */
  text?: string;
}

/** Satu sisi: `boxes` kotak kembar yang belum diketahui + balok-balok. */
export interface MysterySide {
  boxes: number;
  weights: Weight[];
}

/** Satu tindakan yang dikenakan ke KEDUA sisi. */
export type MysteryOp =
  | { kind: 'take'; n: number }
  | { kind: 'takeBox' }
  | { kind: 'add'; n: number }
  | { kind: 'mul'; n: number }
  | { kind: 'div'; n: number };

/** Kotak yang sudah diubah: "□ − 8" atau "□ ÷ 4" (selalu satu kotak, di sisi kiri). */
export interface BoxTag {
  op: 'sub' | 'div';
  n: number;
}

export interface MysteryStep {
  /** Kalimat langkah ke-2 dst. (langkah pertama memakai narasi level). */
  say?: string;
  left: MysterySide;
  right: MysterySide;
  tag?: BoxTag;
  /**
   * `pair` = sentuh balok yang sama di kedua sisi, kotak terbuka sendiri.
   * `ops`  = pilih tindakan untuk kedua sisi, lalu isi kotaknya.
   * `fill` = langsung isi kotaknya.
   */
  mode: 'pair' | 'ops' | 'fill';
  /** Kartu tindakan (`ops`). Selalu dengan pengecoh. */
  ops?: MysteryOp[];
  /** Kartu angka untuk isi satu kotak (`ops` & `fill`). */
  fill?: number[];
  answer: number;
  /** Lambang yang belum diketahui di kalimat matematika. */
  symbol: 'kotak' | 'x';
  tint?: BoxTint;
  /** Cerita: pilih dulu kalimat matematika yang cocok, baru timbangannya muncul. */
  story?: { item: string; wrong: MysteryEquation[] };
}

/** Kalimat pengecoh soal cerita. */
export interface MysteryEquation {
  left: MysterySide;
  right: MysterySide;
}

export interface MysteryBoxData {
  steps: MysteryStep[];
  /** Level pengayaan: tanda "Tantangan" di layar. */
  challenge?: boolean;
  /** Misi besar: isi tiap kotak jadi satu angka kode brankas. */
  vault?: BoxTint[];
}

export const totalOf = (weights: readonly Weight[]): number => weights.reduce((a, w) => a + w.v, 0);

/** Berat satu sisi kalau tiap kotak berisi `value` (tag ikut dihitung). */
export function sideValue(side: MysterySide, value: number, tag?: BoxTag): number {
  let boxes = side.boxes * value;
  if (tag && side.boxes > 0) boxes = tag.op === 'sub' ? value - tag.n : value / tag.n;
  return boxes + totalOf(side.weights);
}

/** Keadaan timbangan yang sedang dikerjakan. */
export interface MysteryState {
  left: MysterySide;
  right: MysterySide;
  tag?: BoxTag;
}

export const startOf = (step: MysteryStep): MysteryState => ({ left: step.left, right: step.right, tag: step.tag });

/** Lambang tindakan di kartu; "□" digambar template sebagai kotak kecil. */
export function opText(op: MysteryOp): string {
  switch (op.kind) {
    case 'take':
      return `− ${op.n}`;
    case 'takeBox':
      return '− □';
    case 'add':
      return `+ ${op.n}`;
    case 'mul':
      return `× ${op.n}`;
    case 'div':
      return `÷ ${op.n}`;
  }
}

function without(side: MysterySide, n: number): MysterySide {
  const exact = side.weights.findIndex((w) => w.v === n);
  if (exact >= 0) return { boxes: side.boxes, weights: side.weights.filter((_, i) => i !== exact) };
  const total = totalOf(side.weights);
  const text = side.weights.length === 1 && !side.weights[0]!.tint ? `${numText(side.weights[0]!.v)} − ${n}` : undefined;
  return { boxes: side.boxes, weights: [{ v: total - n, text }] };
}

/**
 * Hasil satu tindakan:
 * - `ok`   : mendekatkan ke kotak yang sendirian; keadaan baru di `next`.
 * - `idle` : sah dan tetap seimbang, tapi kotaknya belum sendirian.
 * - `tilt` : cuma satu sisi yang punya, jadi timbangannya miring.
 */
export type OpResult =
  | { kind: 'ok'; next: MysteryState }
  | { kind: 'idle' }
  | { kind: 'tilt'; heavier: 'kiri' | 'kanan' };

export function applyOp(state: MysteryState, op: MysteryOp): OpResult {
  const { left, right, tag } = state;
  const lc = totalOf(left.weights);
  const rc = totalOf(right.weights);
  switch (op.kind) {
    case 'take': {
      if (tag) return { kind: 'idle' };
      const l = lc >= op.n;
      const r = rc >= op.n;
      if (l !== r) return { kind: 'tilt', heavier: l ? 'kanan' : 'kiri' };
      if (!l || op.n !== Math.min(lc, rc)) return { kind: 'idle' };
      return { kind: 'ok', next: { left: without(left, op.n), right: without(right, op.n) } };
    }
    case 'takeBox': {
      const l = left.boxes > 0;
      const r = right.boxes > 0;
      if (l !== r) return { kind: 'tilt', heavier: l ? 'kanan' : 'kiri' };
      return {
        kind: 'ok',
        next: { left: { ...left, boxes: left.boxes - 1 }, right: { ...right, boxes: right.boxes - 1 } },
      };
    }
    case 'add':
    case 'mul': {
      const undo = op.kind === 'add' ? 'sub' : 'div';
      if (!tag || tag.op !== undo || tag.n !== op.n) return { kind: 'idle' };
      const v = op.kind === 'add' ? rc + op.n : rc * op.n;
      return {
        kind: 'ok',
        next: { left, right: { boxes: 0, weights: [{ v, text: `${numText(rc)} ${op.kind === 'add' ? '+' : '×'} ${op.n}` }] } },
      };
    }
    case 'div': {
      if (tag || lc > 0 || right.boxes > 0 || left.boxes !== op.n || left.boxes < 2) return { kind: 'idle' };
      return {
        kind: 'ok',
        next: { left: { boxes: 1, weights: [] }, right: { boxes: 0, weights: [{ v: rc / op.n, text: `${numText(rc)} ÷ ${op.n}` }] } },
      };
    }
  }
}

/** Piring sesudah diambil dari SATU sisi saja (yang punya): gambar saat miring. */
export function oneSided(state: MysteryState, op: MysteryOp): MysteryState {
  const cut = (s: MysterySide): MysterySide => {
    if (op.kind === 'takeBox') return s.boxes > 0 ? { ...s, boxes: s.boxes - 1 } : s;
    if (op.kind !== 'take' || totalOf(s.weights) < op.n) return s;
    const left = without(s, op.n);
    return { ...left, weights: left.weights.filter((w) => w.v > 0).map((w) => ({ v: w.v, tint: w.tint })) };
  };
  return { ...state, left: cut(state.left), right: cut(state.right) };
}

/** Kotak sudah sendirian di satu sisi dan tinggal diisi? */
export function readyToFill(step: MysteryStep, state: MysteryState): boolean {
  if (state.tag || state.left.weights.length > 0 || state.right.boxes > 0) return false;
  // Kartu "÷" ada di soalnya: membagi rata masih satu langkah lagi.
  return !(state.left.boxes > 1 && step.ops?.some((o) => o.kind === 'div' && o.n === state.left.boxes));
}

/** Tindakan yang benar dari keadaan ini (indeks kartu yang belum dipakai). */
export function goodOps(step: MysteryStep, state: MysteryState, used: readonly number[] = []): number[] {
  return (step.ops ?? []).flatMap((op, i) => (!used.includes(i) && applyOp(state, op).kind === 'ok' ? [i] : []));
}

/**
 * Tulisan di balok. Hitungan yang belum dikerjakan ("20 − 7") cuma tampil kalau
 * kotaknya tinggal satu (itulah isinya, anak yang menghitung). Kalau masih ada
 * pembagian sesudahnya, sisanya ditulis jadi supaya satu hitungan sekali jalan.
 */
export function weightText(w: Weight, state: MysteryState): string {
  const single = state.left.boxes === 1 && state.right.boxes === 0;
  return single && w.text ? w.text : numText(w.v);
}

/** Hitungan isi satu kotak, untuk petunjuk: "24 ÷ 3". */
export function fillHint(state: MysteryState): string {
  const right = state.right.weights;
  const sum = right.length > 1 ? right.map((w) => w.v).join(' + ') : weightText(right[0]!, state);
  if (state.left.boxes === 1) return sum;
  return right.length > 1 ? `(${sum}) ÷ ${state.left.boxes}` : `${sum} ÷ ${state.left.boxes}`;
}

// ---------- Kalimat matematika ----------

/** Potongan kalimat: teks, atau kotak berwarna. */
export type EqToken = { text: string } | { box: BoxTint };

/** 1000 → "1.000" (tulisan layar saja). */
export const numText = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

function sideTokens(side: MysterySide, state: MysteryState, symbol: 'kotak' | 'x', tint: BoxTint, tag?: BoxTag, value?: number): EqToken[] {
  const terms: EqToken[][] = [];
  if (side.boxes > 0) {
    const t: EqToken[] = [];
    if (value !== undefined) t.push({ text: side.boxes > 1 ? `${side.boxes} × ${numText(value)}` : numText(value) });
    else if (symbol === 'x') t.push({ text: side.boxes > 1 ? `${side.boxes}x` : 'x' });
    else {
      if (side.boxes > 1) t.push({ text: `${side.boxes} ×` });
      t.push({ box: tint });
    }
    if (tag) t.push({ text: `${tag.op === 'sub' ? '−' : '÷'} ${numText(tag.n)}` });
    terms.push(t);
  }
  for (const w of side.weights) {
    if (w.tint && value === undefined) terms.push([{ box: w.tint }]);
    else terms.push([{ text: value === undefined ? weightText(w, state) : numText(w.v) }]);
  }
  if (terms.length === 0) return [{ text: '0' }];
  return terms.flatMap((t, i) => (i ? [{ text: '+' }, ...t] : t));
}

/** Kalimat matematika sebuah keadaan. `value` diisi = bukti ("2 × 4 + 3 = 11"). */
export function equationTokens(
  state: MysteryState,
  symbol: 'kotak' | 'x',
  tint: BoxTint = 'kayu',
  value?: number,
): EqToken[] {
  return [
    ...sideTokens(state.left, state, symbol, tint, state.tag, value),
    { text: '=' },
    ...sideTokens(state.right, state, symbol, tint, undefined, value),
  ];
}

/** Isi kotak yang membuat kalimat benar (boleh pecahan); null = tak ada / sembarang. */
export function solve(eq: MysteryState): number | null {
  if (eq.tag) {
    const c = totalOf(eq.right.weights) - totalOf(eq.left.weights);
    return eq.tag.op === 'sub' ? c + eq.tag.n : c * eq.tag.n;
  }
  const k = eq.left.boxes - eq.right.boxes;
  if (k === 0) return null;
  return (totalOf(eq.right.weights) - totalOf(eq.left.weights)) / k;
}

/**
 * Jalankan SEMUA urutan tindakan yang benar. Mengembalikan keadaan akhirnya;
 * null kalau ada urutan yang buntu (dipakai builder & pemeriksa CI).
 */
export function finishStates(step: MysteryStep): MysteryState[] | null {
  const out: MysteryState[] = [];
  const walk = (state: MysteryState, used: number[]): boolean => {
    if (readyToFill(step, state)) {
      out.push(state);
      return true;
    }
    const next = goodOps(step, state, used);
    return (
      next.length > 0 &&
      next.every((i) => {
        const r = applyOp(state, step.ops![i]!);
        return r.kind === 'ok' && walk(r.next, [...used, i]);
      })
    );
  };
  return walk(startOf(step), []) ? out : null;
}

/** Kalimat tetap template. WAJIB sama dengan yang dirender (extract-narration). */
export const MYSTERY_LINES = {
  /** Kotak sudah sendirian, tinggal diisi. */
  fill: 'Berapa isi satu kotak?',
  /** Diambil dari satu sisi saja. */
  tilt: 'Miring! Ambil yang sama dari kedua sisi.',
  /** Sah, tapi tidak mendekatkan. */
  idle: 'Masih seimbang, tapi kotaknya belum sendirian.',
  /** Angka isi kotak salah. */
  wrongFill: 'Timbangannya miring. Coba angka yang lain!',
  /** Kalimat cerita sudah cocok. */
  matched: 'Cocok! Sekarang cari isi satu kotak.',
} as const;
