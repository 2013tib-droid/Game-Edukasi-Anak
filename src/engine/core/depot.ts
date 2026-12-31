/**
 * Satu-satunya sumber logika template `robot-depot` (Robot Gudang, `sd3`):
 * membaca peti, MENJALANKAN program robot, dan menilai hasilnya. Dipakai
 * template, builder `games/sd3/robot-gudang.ts`, `scripts/check-depot-levels.mjs`
 * (CI), dan skrip narasi.
 *
 * Inti permainannya: SATU program harus benar untuk TIGA kiriman yang isinya
 * berbeda. Yang dinilai hasil kerjanya (peti ada di mana, truk memuat berapa,
 * layar menunjukkan berapa), bukan susunan kartunya, jadi semua program yang
 * benar diterima.
 *
 * Sengaja terpisah dari `code-quest` & `color-path`: game itu sudah dibeli orang.
 */

export type CrateColor = 'merah' | 'kuning' | 'biru' | 'hijau';
export const CRATE_COLORS: CrateColor[] = ['merah', 'kuning', 'biru', 'hijau'];

export interface Crate {
  color: CrateColor;
  big: boolean;
  fragile: boolean;
  kg?: number;
}

const LETTER: Record<string, CrateColor> = { m: 'merah', k: 'kuning', b: 'biru', h: 'hijau' };

/** `"m K! b:20"`: huruf = warna, huruf BESAR = peti besar, `!` = pecah belah, `:n` = berat (kg). */
export function parseCrates(text: string): Crate[] {
  return text.split(/\s+/).map((t) => {
    const m = /^([mkbhMKBH])(!?)(?::(\d+))?$/.exec(t);
    if (!m) throw new Error(`Peti "${t}" tak dikenal`);
    const big = m[1] !== m[1]!.toLowerCase();
    return { color: LETTER[m[1]!.toLowerCase()]!, big, fragile: m[2] === '!', ...(m[3] ? { kg: Number(m[3]) } : {}) };
  });
}

export type ShelfId = 'A' | 'B' | 'C';
export type Place = ShelfId | 'truk';

/**
 * Kartu program. Satu string = satu kartu:
 *   perulangan : `loop` (sampai kosong) · `loop:4`
 *   perintah   : `take` · `stamp` · `put:A` · `put:truk` · `go` · `stop`
 *   variabel   : `inc` · `zero` · `addkg` · `setkg` · `kg1` · `zerokg`
 *   syarat     : `c:merah` … · `c:besar` · `c:kecil` · `c:pecah` · `lain`
 *   syarat angka: `n:4` (hitung = 4) · `w=:50` · `w>=:50` · `w>:50`
 */
export type CardId = string;

/** Kartu tetap, atau baris kosong yang diisi anak. */
export type Ref = CardId | { slot: number };

/**
 * Satu baris program. Isi sebuah blok = baris-baris sesudahnya yang menjorok
 * lebih dalam. `alt` = LAINNYA / LAINNYA KALAU, hanya dilihat kalau blok
 * `if`/`alt` sebelumnya tidak jalan.
 */
export interface ProgramRow {
  in: 0 | 1 | 2;
  k: 'loop' | 'do' | 'if' | 'alt';
  c: Ref;
  /** Perintah di baris yang sama, sesudah panah. */
  then?: Ref;
}

export interface SlotSpec {
  options: CardId[];
  /** Boleh dibiarkan kosong (baris yang tidak dipakai). */
  optional?: boolean;
}

export type Pick = CardId | null;

/** Pekerjaan yang diminta; hasil yang benar dihitung dari sini, bukan dari program. */
export interface DepotGoal {
  /** Aturan tempat, diperiksa dari atas. `lain` di akhir. */
  sort: { when: CardId; to: Place }[];
  stamp?: boolean;
  /** Layar harus menunjukkan banyaknya peti yang … */
  tally?: CardId;
  /** Truk berangkat tiap `n` peti, atau begitu beratnya `n` kg atau lebih. */
  load?: { by: 'peti' | 'kg'; n: number };
}

export interface DepotStep {
  /** Kalimat langkah kedua dst. (yang pertama = narasi level). Tanpa angka. */
  say?: string;
  goal: DepotGoal;
  /** Tiga kiriman, tulisan `parseCrates`. */
  batches: string[];
  rows: ProgramRow[];
  slots: SlotSpec[];
  /** Program contoh, satu kartu per baris kosong. */
  solution: Pick[];
  /** Program yang harus diperbaiki: sudah terisi, ada yang keliru. */
  given?: Pick[];
  /** Contoh kemarin (mencari aturan): peti per rak. */
  examples?: Partial<Record<ShelfId, string>>;
  /** Papan nama rak (hanya kalau tugasnya tidak disebut di kalimat). */
  signs?: Partial<Record<ShelfId, CardId>>;
  /** Tebak dulu peti mana di kiriman pertama yang salah jalan. */
  guess?: boolean;
}

export interface RobotDepotData {
  steps: DepotStep[];
  challenge?: boolean;
}

/** Kalimat tetap. Dibacakan, jadi tanpa angka. */
export const DEPOT_LINES = {
  blank: 'Masih ada baris kosong. Isi dulu, ya!',
  fix: 'Tebakanmu benar! Sekarang perbaiki programnya.',
  notYet: 'Kiriman pertama sudah benar, tapi yang ini belum.',
  fault: {
    sisa: 'Masih ada peti di ban. Kapan robot harus berhenti?',
    kosong: 'Bannya sudah kosong, tapi robot masih mau mengambil.',
    tangan: 'Tangan robot kosong. Apa yang harus dilakukan dulu?',
    jatuh: 'Ada peti yang belum ditaruh. Baris mana yang kurang?',
    salah: 'Ada peti yang salah tempat. Periksa lagi programnya!',
    label: 'Ada peti yang belum berlabel. Periksa lagi programnya!',
    truk: 'Muatan truknya belum pas. Ikuti angkanya di layar!',
    hitung: 'Angka di layar belum cocok. Kapan harus bertambah?',
  },
} as const;
export type Fault = keyof typeof DEPOT_LINES.fault;

/** Semua kalimat mesin yang mungkin terdengar di satu langkah (skrip narasi). */
export function depotLines(step: DepotStep): string[] {
  const F = DEPOT_LINES.fault;
  const out: string[] = [DEPOT_LINES.notYet, F.sisa, F.kosong, F.tangan, F.jatuh, F.salah];
  if (step.slots.some((s) => !s.optional)) out.push(DEPOT_LINES.blank);
  if (step.guess) out.push(DEPOT_LINES.fix);
  if (step.goal.stamp) out.push(F.label);
  if (step.goal.load) out.push(F.truk);
  if (step.goal.tally) out.push(F.hitung);
  return out;
}

const COND_TEXT: Record<string, string> = { besar: 'besar', kecil: 'kecil', pecah: 'pecah belah' };

/** Tulisan kartu di layar. */
export function cardText(card: CardId): string {
  const [head, arg] = card.split(':') as [string, string?];
  switch (head) {
    case 'loop':
      return arg ? `ULANGI ${arg} KALI` : 'ULANGI SAMPAI KOSONG';
    case 'take':
      return 'ambil peti';
    case 'stamp':
      return 'tempel label';
    case 'put':
      return arg === 'truk' ? 'truk' : `Rak ${arg}`;
    case 'go':
      return 'berangkat';
    case 'stop':
      return 'berhenti';
    case 'inc':
      return 'hitung = hitung + 1';
    case 'zero':
      return 'hitung = 0';
    case 'addkg':
      return 'berat = berat + berat peti';
    case 'setkg':
      return 'berat = berat peti';
    case 'kg1':
      return 'berat = berat + 1';
    case 'zerokg':
      return 'berat = 0';
    case 'lain':
      return 'LAINNYA';
    case 'n':
      return arg!;
    case 'w=':
      return `tepat ${arg}`;
    case 'w>=':
      return `${arg} atau lebih`;
    case 'w>':
      return `lebih dari ${arg}`;
    case 'c':
      return COND_TEXT[arg!] ?? arg!;
    default:
      throw new Error(`Kartu "${card}" tak dikenal`);
  }
}

export function matches(card: CardId, crate: Crate | null, vars: { count: number; kg: number }): boolean {
  const [head, arg] = card.split(':') as [string, string?];
  if (head === 'lain') return true;
  if (head === 'n') return vars.count === Number(arg);
  if (head === 'w=') return vars.kg === Number(arg);
  if (head === 'w>=') return vars.kg >= Number(arg);
  if (head === 'w>') return vars.kg > Number(arg);
  if (head !== 'c') throw new Error(`"${card}" bukan syarat`);
  if (!crate) return false;
  if (arg === 'besar') return crate.big;
  if (arg === 'kecil') return !crate.big;
  if (arg === 'pecah') return crate.fragile;
  return crate.color === arg;
}

/** Tempat satu peti. `i` = urutannya di tempat itu, `t` = truk ke berapa. */
export type Spot =
  | { at: 'ban'; i: number }
  | { at: 'tangan' }
  | { at: 'lantai'; i: number }
  | { at: ShelfId; i: number }
  | { at: 'truk'; i: number; t: number };

export interface Frame {
  /** Baris program yang sedang jalan (-1 = keadaan awal). */
  row: number;
  spots: Spot[];
  stamped: boolean[];
  count: number;
  kg: number;
  /** Banyak peti di tiap truk yang sudah berangkat. */
  gone: number[];
}

export interface DepotRun {
  frames: Frame[];
  fault: Fault | null;
  /** Peti yang bermasalah (indeks), ditandai di layar. */
  bad: number[];
}

const MAX_FRAMES = 160;

export function resolve(ref: Ref | undefined, picks: Pick[]): Pick {
  if (ref === undefined) return null;
  return typeof ref === 'string' ? ref : (picks[ref.slot] ?? null);
}

export function startFrame(crates: Crate[]): Frame {
  return {
    row: -1,
    spots: crates.map((_, i) => ({ at: 'ban', i })),
    stamped: crates.map(() => false),
    count: 0,
    kg: 0,
    gone: [],
  };
}

/** Hasil yang diminta untuk satu kiriman. */
export function wanted(goal: DepotGoal, crates: Crate[]): { place: Place[]; loads: number[]; count: number } {
  const zero = { count: 0, kg: 0 };
  const place = crates.map((c) => goal.sort.find((r) => matches(r.when, c, zero))!.to);
  const loads: number[] = [];
  if (goal.load) {
    let n = 0;
    let kg = 0;
    crates.forEach((c, i) => {
      if (place[i] !== 'truk') return;
      n += 1;
      kg += c.kg ?? 0;
      if ((goal.load!.by === 'peti' ? n : kg) >= goal.load!.n) {
        loads.push(n);
        n = 0;
        kg = 0;
      }
    });
  }
  return { place, loads, count: goal.tally ? crates.filter((c) => matches(goal.tally!, c, zero)).length : 0 };
}

/** Jalankan program untuk satu kiriman, lalu nilai hasilnya. */
export function runDepot(step: DepotStep, picks: Pick[], crates: Crate[]): DepotRun {
  const f = startFrame(crates);
  const frames: Frame[] = [];
  let hand = -1;
  let last: Crate | null = null;
  let halt = false;
  let fault: Fault | null = null;

  const snap = (row: number) => {
    frames.push({ ...f, row, spots: [...f.spots], stamped: [...f.stamped], gone: [...f.gone] });
    if (frames.length >= MAX_FRAMES) halt = true;
  };
  const onBelt = () => f.spots.flatMap((s, i) => (s.at === 'ban' ? [i] : []));
  const nAt = (at: Spot['at']) => f.spots.filter((s) => s.at === at && (s.at !== 'truk' || s.t === f.gone.length)).length;
  const drop = () => {
    f.spots[hand] = { at: 'lantai', i: nAt('lantai') };
    hand = -1;
  };

  function act(card: Pick, row: number) {
    if (card === null || halt) return;
    const [head, arg] = card.split(':') as [string, string?];
    if (head === 'take') {
      if (hand >= 0) drop();
      const belt = onBelt();
      if (!belt.length) {
        fault = 'kosong';
        halt = true;
      } else {
        hand = belt[0]!;
        last = crates[hand]!;
        f.spots[hand] = { at: 'tangan' };
        belt.slice(1).forEach((c, i) => (f.spots[c] = { at: 'ban', i }));
      }
    } else if (head === 'put' || head === 'stamp') {
      if (hand < 0) {
        fault = 'tangan';
        halt = true;
      } else if (head === 'stamp') f.stamped[hand] = true;
      else {
        f.spots[hand] = arg === 'truk' ? { at: 'truk', i: nAt('truk'), t: f.gone.length } : { at: arg as ShelfId, i: nAt(arg as ShelfId) };
        hand = -1;
      }
    } else if (head === 'go') f.gone.push(nAt('truk'));
    else if (head === 'stop') halt = true;
    else if (head === 'inc') f.count += 1;
    else if (head === 'zero') f.count = 0;
    else if (head === 'addkg') f.kg += last?.kg ?? 0;
    else if (head === 'setkg') f.kg = last?.kg ?? 0;
    else if (head === 'kg1') f.kg += 1;
    else if (head === 'zerokg') f.kg = 0;
    else throw new Error(`"${card}" bukan perintah`);
    snap(row);
  }

  const rows = step.rows;
  const blockEnd = (i: number) => {
    let j = i + 1;
    while (j < rows.length && rows[j]!.in > rows[i]!.in) j += 1;
    return j;
  };
  function exec(from: number, to: number) {
    let taken = false; // blok if/alt sebelumnya sudah jalan?
    for (let i = from; i < to && !halt; ) {
      const row = rows[i]!;
      const end = blockEnd(i);
      const card = resolve(row.c, picks);
      if (row.k === 'loop') {
        const times = card === 'loop' ? Infinity : Number(card?.split(':')[1] ?? 0);
        for (let t = 0; t < times && !halt; t += 1) {
          const before = onBelt().length;
          if (times === Infinity && before === 0) break;
          exec(i + 1, end);
          if (hand >= 0 && !halt) {
            drop();
            snap(i);
          }
          // Isi ulangan yang tak pernah mengambil peti: robot diam selamanya.
          if (times === Infinity && onBelt().length === before) halt = true;
        }
      } else if (row.k === 'do') {
        act(card, i);
        act(resolve(row.then, picks), i);
      } else {
        const go: boolean = card !== null && !(row.k === 'alt' && taken) && matches(card, last, { count: f.count, kg: f.kg });
        if (row.k === 'if') taken = go;
        else taken = taken || go;
        if (go) {
          act(resolve(row.then, picks), i);
          if (!halt) exec(i + 1, end);
        }
      }
      i = end;
    }
  }
  exec(0, rows.length);
  if (hand >= 0) {
    drop();
    snap(rows.length - 1);
  }

  // ---- Menilai ----
  const want = wanted(step.goal, crates);
  const pick = (test: (i: number) => boolean) => crates.map((_, i) => i).filter(test);
  const at = (i: number) => f.spots[i]!.at;
  if (fault) return { frames, fault, bad: [] };
  const checks: [Fault, number[]][] = [
    ['salah', pick((i) => at(i) !== 'ban' && at(i) !== 'lantai' && at(i) !== want.place[i])],
    ['jatuh', pick((i) => at(i) === 'lantai')],
    ['sisa', pick((i) => at(i) === 'ban')],
    ['label', step.goal.stamp ? pick((i) => !f.stamped[i]) : []],
  ];
  for (const [name, bad] of checks) if (bad.length) return { frames, fault: name, bad };
  if (step.goal.load && f.gone.join() !== want.loads.join()) return { frames, fault: 'truk', bad: [] };
  if (step.goal.tally && f.count !== want.count) return { frames, fault: 'hitung', bad: [] };
  return { frames, fault: null, bad: [] };
}

/** Benar untuk SEMUA kiriman. */
export function passes(step: DepotStep, picks: Pick[]): boolean {
  return step.batches.every((b) => runDepot(step, picks, parseCrates(b)).fault === null);
}

/** Semua cara mengisi baris kosong. */
export function allPicks(step: DepotStep): Pick[][] {
  return step.slots.reduce<Pick[][]>(
    (acc, s) => acc.flatMap((p) => [...s.options, ...(s.optional ? [null] : [])].map((o) => [...p, o])),
    [[]],
  );
}

/** Program benar yang paling dekat dengan isian anak (petunjuk P2). */
export function nearest(step: DepotStep, picks: Pick[]): Pick[] {
  let best = step.solution;
  let cost = Infinity;
  for (const p of allPicks(step)) {
    const d = p.filter((c, i) => c !== picks[i]).length;
    if (d < cost && passes(step, p)) {
      best = p;
      cost = d;
    }
  }
  return best;
}
