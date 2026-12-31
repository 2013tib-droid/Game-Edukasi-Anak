import type { GameConfig, GameLevel } from '@/engine/core/types';
import {
  allPicks,
  cardText,
  parseCrates,
  passes,
  runDepot,
  type CardId,
  type DepotStep,
  type Pick,
  type ProgramRow,
  type ShelfId,
} from '@/engine/core/depot';
import { terbilang } from '@/games/numbers';

/**
 * "Robot Gudang" (SD Kelas 5 & 6, 2026-12-31): perulangan, percabangan, dan
 * variabel. Anak mengisi baris kosong di program robot; SATU program harus
 * benar untuk TIGA kiriman yang isinya berbeda. `draft`, bukan game gratis.
 *
 * SLOT (urutan tetap, 6 varian per slot; disetujui pemilik 2026-12-31):
 *   l1 ULANGI SAMPAI KOSONG           l6 hitung = hitung + 1, di tempat yang tepat
 *   l2 KALAU … LAINNYA                l7 truk penuh → berangkat → hitung = 0
 *   l3 cari aturannya dari contoh     l8 berat = berat + berat peti (Tantangan)
 *   l4 dua KALAU berurutan            l9 MISI BESAR: memilah + mengisi truk
 *   l5 tebak yang salah, lalu perbaiki
 *
 * Bedanya dengan Panah Warna (`sd1`, "kalau merah belok"): di sini programnya
 * yang ditulis, bukan panahnya. JANGAN jadi "cocokkan warna ke rak" biasa:
 * Robot Pemilah dulu ditolak pemilik karena itu. Karena itu tiap soal (kecuali
 * l5 & l6) WAJIB punya `trap`: program yang lulus kiriman pertama tapi gagal
 * di kiriman lain.
 */

const MAX_LINE = 70;
/** Peluang menebak asal paling besar. */
const MAX_LUCK = 0.12;

const slot = (n: number) => ({ slot: n });
const LOOP: ProgramRow = { in: 0, k: 'loop', c: 'loop' };
const TAKE: ProgramRow = { in: 1, k: 'do', c: 'take' };
const AB: CardId[] = ['put:A', 'put:B'];

function make(step: DepotStep, where: string, trap?: Pick[]): DepotStep {
  const bad = (msg: string): never => {
    throw new Error(`robot-gudang ${where}: ${msg}`);
  };
  if (step.batches.length !== 3) bad('harus tiga kiriman');
  for (const b of step.batches) {
    const n = parseCrates(b).length;
    if (n < 3 || n > 8) bad(`kiriman ${n} peti`);
  }
  for (const s of step.slots) {
    if (new Set(s.options.map(cardText)).size !== s.options.length) bad(`kartu kembar: ${s.options}`);
    if (s.options.length < 2 || s.options.length > 4) bad(`${s.options.length} kartu di satu baris`);
  }
  if (step.solution.length !== step.slots.length) bad('jawaban contoh tak sebanyak baris kosong');
  if (!passes(step, step.solution)) bad('jawaban contoh gagal');
  const all = allPicks(step);
  const luck = all.filter((p) => passes(step, p)).length / all.length;
  if (luck > MAX_LUCK) bad(`peluang tebak ${(luck * 100).toFixed(0)}%`);
  if (trap) {
    const first = runDepot(step, trap, parseCrates(step.batches[0]!)).fault;
    if (first) bad(`jebakan sudah gagal di kiriman pertama (${first})`);
    if (passes(step, trap)) bad('jebakan ternyata benar');
  }
  if (step.given && passes(step, step.given)) bad('program yang harus diperbaiki sudah benar');
  if (step.guess) {
    const r = runDepot(step, step.given!, parseCrates(step.batches[0]!));
    if (r.fault !== 'salah' || r.bad.length !== 1) bad(`tebakan: ${r.fault}, ${r.bad.length} peti`);
  }
  return step;
}

let count = 0;
function lvl(id: string, narration: string, stamp: [string, string], steps: DepotStep[], challenge?: boolean): GameLevel<'robot-depot'> {
  for (const text of [narration, ...steps.map((s) => s.say ?? '')]) {
    if (/\d/.test(text)) throw new Error(`robot-gudang ${id}: narasi memuat angka: "${text}"`);
    if (text.length > MAX_LINE) throw new Error(`robot-gudang ${id}: narasi ${text.length} karakter: "${text}"`);
  }
  count += 1;
  return { id, narration, stamp: { emoji: stamp[0], label: stamp[1] }, data: { steps, ...(challenge ? { challenge } : {}) } };
}

/** Nama kelompok peti di dalam kalimat. */
const NAMES: Record<string, string> = {
  'c:merah': 'peti merah',
  'c:kuning': 'peti kuning',
  'c:biru': 'peti biru',
  'c:hijau': 'peti hijau',
  'c:besar': 'peti besar',
  'c:kecil': 'peti kecil',
  'c:pecah': 'peti pecah belah',
};
const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);
const other = (s: ShelfId): ShelfId => (s === 'A' ? 'B' : 'A');

// ---------- l1: ULANGI SAMPAI KOSONG ----------

const empty = (batches: string[], label: boolean) => {
  const first = parseCrates(batches[0]!).length;
  const most = Math.max(...batches.map((b) => parseCrates(b).length));
  const inner: CardId[] = label ? ['take', 'stamp', 'put:A', 'stop'] : ['take', 'put:A', 'stop'];
  const n = label ? 3 : 2;
  const body: Pick[] = label ? ['take', 'stamp', 'put:A'] : ['take', 'put:A'];
  return lvl(
    'l1',
    label ? 'Semua peti harus berlabel dan masuk rak. Satu program untuk semua!' : 'Pindahkan semua peti ke rak. Satu program untuk tiga kiriman!',
    ['🔁', 'Ulangi'],
    [
      make(
        {
          goal: { sort: [{ when: 'lain', to: 'A' }], ...(label ? { stamp: true } : {}) },
          batches,
          rows: [{ in: 0, k: 'loop', c: slot(0) }, ...Array.from({ length: n }, (_, i): ProgramRow => ({ in: 1, k: 'do', c: slot(i + 1) }))],
          slots: [{ options: ['loop', `loop:${first}`, `loop:${most}`] }, ...Array.from({ length: n }, () => ({ options: inner }))],
          solution: ['loop', ...body],
        },
        `l1 ${batches[0]}`,
        [`loop:${first}`, ...body],
      ),
    ],
  );
};

// ---------- l2: KALAU … LAINNYA ----------

/** `first` = satu-satunya kelompok lain di kiriman pertama, jadi "KALAU itu" tampak cukup. */
const orElse = (when: CardId, to: ShelfId, first: CardId, extra: [CardId, CardId], batches: string[]) =>
  lvl('l2', `${cap(NAMES[when]!)} ke Rak ${to}. Semua peti lain ke Rak ${other(to)}.`, ['🔀', 'Cabang'], [
    make(
      {
        goal: { sort: [{ when, to }, { when: 'lain', to: other(to) }] },
        batches,
        rows: [LOOP, TAKE, { in: 1, k: 'if', c: slot(0), then: slot(1) }, { in: 1, k: 'alt', c: slot(2), then: slot(3) }],
        slots: [{ options: [when, extra[0], extra[1]] }, { options: AB }, { options: [first, 'lain', extra[1]] }, { options: AB }],
        solution: [when, `put:${to}`, 'lain', `put:${other(to)}`],
      },
      `l2 ${when}`,
      [when, `put:${to}`, first, `put:${other(to)}`],
    ),
  ]);

// ---------- l3: cari aturannya ----------

/** `decoy` cocok dengan kiriman pertama, tapi bertentangan dengan contohnya. */
const findRule = (rule: CardId, decoy: CardId, extra: CardId[], a: string, b: string, batches: string[]) => {
  const where = `l3 ${rule}`;
  const conds = [rule, decoy, ...extra];
  const ex = { A: parseCrates(a), B: parseCrates(b) };
  // Tepat satu aturan yang cocok dengan semua contoh (boleh juga dari sisi Rak B).
  const fits = conds.filter((c) => {
    const inn = (s: string) => {
      const { frames } = runDepot(probe(c), [], parseCrates(s));
      return frames[frames.length - 1]!.spots.map((x) => x.at === 'A');
    };
    const x = inn(a);
    const y = inn(b);
    return (x.every(Boolean) && !y.some(Boolean)) || (!x.some(Boolean) && y.every(Boolean));
  });
  if (fits.join() !== rule) throw new Error(`robot-gudang ${where}: contohnya cocok dengan ${fits.join(' & ') || 'tak satu pun'}`);
  if (ex.A.length > 4 || ex.B.length > 4) throw new Error(`robot-gudang ${where}: contoh lebih dari empat peti`);
  return lvl('l3', 'Lihat contoh kemarin. Apa aturannya? Tulis di program robot!', ['🔎', 'Aturan'], [
    make(
      {
        goal: { sort: [{ when: rule, to: 'A' }, { when: 'lain', to: 'B' }] },
        batches,
        examples: { A: a, B: b },
        rows: [LOOP, TAKE, { in: 1, k: 'if', c: slot(0), then: slot(1) }, { in: 1, k: 'alt', c: 'lain', then: slot(2) }],
        slots: [{ options: conds }, { options: AB }, { options: AB }],
        solution: [rule, 'put:A', 'put:B'],
      },
      where,
      [decoy, 'put:A', 'put:B'],
    ),
  ]);
};
/** Program polos "KALAU syarat → Rak A, LAINNYA → Rak B" untuk memeriksa contoh. */
function probe(when: CardId): DepotStep {
  return {
    goal: { sort: [{ when: 'lain', to: 'A' }] },
    batches: [],
    rows: [LOOP, TAKE, { in: 1, k: 'if', c: when, then: 'put:A' }, { in: 1, k: 'alt', c: 'lain', then: 'put:B' }],
    slots: [],
    solution: [],
  };
}

// ---------- l4: dua KALAU berurutan ----------

const inOrder = (first: CardId, second: CardId, extra: CardId, batches: string[]) =>
  lvl('l4', `${cap(NAMES[first]!)} ke Rak A. Sisanya: ${cardText(second)} ke Rak B, lainnya Rak C.`, ['🪜', 'Urutan'], [
    make(
      {
        goal: { sort: [{ when: first, to: 'A' }, { when: second, to: 'B' }, { when: 'lain', to: 'C' }] },
        batches,
        rows: [
          LOOP,
          TAKE,
          { in: 1, k: 'if', c: slot(0), then: slot(1) },
          { in: 1, k: 'alt', c: slot(2), then: slot(3) },
          { in: 1, k: 'alt', c: 'lain', then: 'put:C' },
        ],
        slots: [{ options: [first, second, extra] }, { options: AB }, { options: [first, second, extra] }, { options: AB }],
        solution: [first, 'put:A', second, 'put:B'],
      },
      `l4 ${first},${second}`,
      // Terbalik: yang kedua diperiksa lebih dulu.
      [second, 'put:B', first, 'put:A'],
    ),
  ]);

// ---------- l5: tebak, lalu perbaiki ----------

const repair = (a: CardId, b: CardId, extra: CardId, broken: [CardId, CardId, CardId, CardId], batches: string[]) =>
  lvl('l5', 'Satu peti akan salah tempat. Baca programnya, lalu tebak petinya!', ['🔧', 'Perbaiki'], [
    make(
      {
        goal: { sort: [{ when: a, to: 'A' }, { when: b, to: 'B' }, { when: 'lain', to: 'C' }] },
        batches,
        signs: { A: a, B: b, C: 'lain' },
        guess: true,
        rows: [
          LOOP,
          TAKE,
          { in: 1, k: 'if', c: slot(0), then: slot(1) },
          { in: 1, k: 'alt', c: slot(2), then: slot(3) },
          { in: 1, k: 'alt', c: 'lain', then: 'put:C' },
        ],
        slots: [{ options: [a, b, extra] }, { options: [...AB, 'put:C'] }, { options: [a, b, extra] }, { options: [...AB, 'put:C'] }],
        given: broken,
        solution: [a, 'put:A', b, 'put:B'],
      },
      `l5 ${a},${b},${broken}`,
    ),
  ]);

// ---------- l6: penghitung di tempat yang tepat ----------

/** `side` = blok yang harus menghitung: yang memenuhi syarat, atau LAINNYA. */
const tally = (when: CardId, side: 'if' | 'alt', batches: string[]) => {
  const goalCard = side === 'if' ? when : ({ 'c:besar': 'c:kecil' } as Record<CardId, CardId>)[when]!;
  return lvl('l6', `Layar harus menghitung ${NAMES[goalCard]} saja. Di mana hitungannya?`, ['🔢', 'Hitung'], [
    make(
      {
        goal: { sort: [{ when, to: 'A' }, { when: 'lain', to: 'B' }], tally: goalCard },
        batches,
        rows: [
          LOOP,
          TAKE,
          { in: 1, k: 'do', c: slot(0) },
          { in: 1, k: 'if', c: when, then: 'put:A' },
          { in: 2, k: 'do', c: slot(1) },
          { in: 1, k: 'alt', c: 'lain', then: 'put:B' },
          { in: 2, k: 'do', c: slot(2) },
        ],
        slots: Array.from({ length: 3 }, () => ({ options: ['inc', 'zero'], optional: true })),
        solution: side === 'if' ? [null, 'inc', null] : [null, null, 'inc'],
      },
      `l6 ${when} ${side}`,
    ),
  ]);
};

// ---------- l7: truk penuh ----------

const truck = (n: number, options: number[], batches: string[]) =>
  lvl('l7', `Satu truk memuat ${terbilang(n)} peti. Kalau penuh, truknya berangkat!`, ['🚚', 'Truk'], [
    make(
      {
        goal: { sort: [{ when: 'lain', to: 'truk' }], load: { by: 'peti', n } },
        batches,
        rows: [
          LOOP,
          { in: 1, k: 'do', c: 'take', then: 'put:truk' },
          { in: 1, k: 'do', c: slot(0) },
          { in: 1, k: 'if', c: slot(1), then: slot(2) },
          { in: 2, k: 'do', c: slot(3) },
        ],
        slots: [
          { options: ['inc', 'zero'] },
          { options: options.map((v) => `n:${v}`) },
          { options: ['go', 'zero'] },
          { options: ['inc', 'zero'], optional: true },
        ],
        solution: ['inc', `n:${n}`, 'go', 'zero'],
      },
      `l7 ${n}`,
      ['inc', `n:${n}`, 'go', null],
    ),
  ]);

// ---------- l8: menjumlah berat ----------

const weigh = (limit: number, batches: string[]) =>
  lvl(
    'l8',
    `Truk berangkat kalau beratnya ${terbilang(limit)} kilogram atau lebih.`,
    ['🏋️', 'Berat'],
    [
      make(
        {
          goal: { sort: [{ when: 'lain', to: 'truk' }], load: { by: 'kg', n: limit } },
          batches,
          rows: [
            LOOP,
            { in: 1, k: 'do', c: 'take', then: 'put:truk' },
            { in: 1, k: 'do', c: slot(0) },
            { in: 1, k: 'if', c: slot(1) },
            { in: 2, k: 'do', c: 'go' },
            { in: 2, k: 'do', c: slot(2) },
          ],
          slots: [
            { options: ['addkg', 'kg1', 'setkg'] },
            { options: [`w=:${limit}`, `w>=:${limit}`, `w>:${limit}`] },
            { options: ['zerokg', 'addkg'], optional: true },
          ],
          solution: ['addkg', `w>=:${limit}`, 'zerokg'],
        },
        `l8 ${limit}`,
        ['addkg', `w=:${limit}`, 'zerokg'],
      ),
    ],
    true,
  );

// ---------- l9: misi besar ----------

const mission = (rule: CardId, extra: [CardId, CardId], n: number, options: number[], sorting: string[], loading: string[]) => {
  const sort: DepotStep['goal']['sort'] = [{ when: rule, to: 'A' }, { when: 'lain', to: 'truk' }];
  const where: CardId[] = ['put:A', 'put:truk'];
  return lvl('l9', `Misi besar! ${cap(NAMES[rule]!)} ke Rak A, peti lain naik ke truk.`, ['🏆', 'Juara'], [
    make(
      {
        goal: { sort },
        batches: sorting,
        rows: [LOOP, TAKE, { in: 1, k: 'if', c: slot(0), then: slot(1) }, { in: 1, k: 'alt', c: slot(2), then: slot(3) }],
        slots: [{ options: [rule, ...extra] }, { options: where }, { options: ['lain', ...extra] }, { options: where }],
        solution: [rule, 'put:A', 'lain', 'put:truk'],
      },
      `l9 ${rule} pilah`,
      [rule, 'put:A', extra[0], 'put:truk'],
    ),
    make(
      {
        say: `Satu truk memuat ${terbilang(n)} peti. Lengkapi hitungannya!`,
        goal: { sort, load: { by: 'peti', n } },
        batches: loading,
        rows: [
          LOOP,
          TAKE,
          { in: 1, k: 'if', c: rule, then: 'put:A' },
          { in: 1, k: 'alt', c: 'lain', then: 'put:truk' },
          { in: 2, k: 'do', c: slot(0) },
          { in: 1, k: 'if', c: slot(1), then: slot(2) },
          { in: 2, k: 'do', c: slot(3) },
        ],
        slots: [
          { options: ['inc', 'zero'] },
          { options: options.map((v) => `n:${v}`) },
          { options: ['go', 'zero'] },
          { options: ['inc', 'zero'], optional: true },
        ],
        solution: ['inc', `n:${n}`, 'go', 'zero'],
      },
      `l9 ${rule} truk`,
      ['inc', `n:${n}`, 'go', null],
    ),
  ]);
};

const config: GameConfig<'robot-depot'> = {
  id: 'robot-gudang',
  group: 'sd3',
  title: 'Robot Gudang',
  emoji: '🏭',
  template: 'robot-depot',
  project: { title: 'Gudang Rapi' },
  hints: true,
  levels: [
    [
      empty(['m b k h', 'b m h k m b', 'k h m'], false),
      empty(['B k m', 'm h B k b', 'h M k b m h k'], false),
      empty(['k m H b m', 'b k h', 'm b K h m b'], false),
      empty(['m h b', 'k B m h b k', 'h m k b'], true),
      empty(['b K m h', 'm b h', 'k m b H m'], true),
      empty(['h m k b m', 'b h m k', 'm k h b K m'], true),
    ],
    [
      orElse('c:merah', 'A', 'c:biru', ['c:hijau', 'c:kuning'], ['m b m b', 'k m b h m', 'h b m k k']),
      orElse('c:kuning', 'B', 'c:merah', ['c:biru', 'c:hijau'], ['m k k m', 'k h m b k', 'b k h m h']),
      orElse('c:besar', 'A', 'c:hijau', ['c:biru', 'c:merah'], ['H h M h', 'B m h K b', 'k H b M h']),
      orElse('c:hijau', 'B', 'c:kuning', ['c:merah', 'c:biru'], ['h k h k', 'b h m k h', 'm k h b m']),
      orElse('c:pecah', 'A', 'c:biru', ['c:merah', 'c:kuning'], ['b m! b k!', 'k b! m h! b', 'h m! k b k!']),
      orElse('c:biru', 'B', 'c:hijau', ['c:kuning', 'c:merah'], ['h b h b', 'b m h k b', 'k b m h m']),
    ],
    [
      findRule('c:besar', 'c:merah', ['c:pecah', 'c:kuning'], 'M B K!', 'm b k!', ['M b M h', 'B m K h', 'm H k B m']),
      findRule('c:pecah', 'c:besar', ['c:biru', 'c:merah'], 'b! M! k!', 'b M K', ['M! b K! h', 'm! B k h!', 'K b! H m! b']),
      findRule('c:hijau', 'c:kecil', ['c:pecah', 'c:besar'], 'h! H h', 'm! K b', ['h B h M', 'H m b h', 'k h H B m!']),
      findRule('c:kecil', 'c:kuning', ['c:pecah', 'c:hijau'], 'k h! m', 'K H! M', ['k M k B', 'b K h M', 'H k m! K b']),
      findRule('c:biru', 'c:pecah', ['c:besar', 'c:merah'], 'B b! b', 'm! M k', ['b! m B! k', 'b K! h B', 'm! b k B h!']),
      findRule('c:pecah', 'c:merah', ['c:kecil', 'c:kuning'], 'm! K! b!', 'm K b', ['m! b M! H', 'k! m B h!', 'M b! k H! m']),
    ],
    [
      inOrder('c:pecah', 'c:besar', 'c:merah', ['m! B k h!', 'B! m K b!', 'h M! B! k M']),
      inOrder('c:besar', 'c:merah', 'c:pecah', ['B m k! H', 'M k m B!', 'm! M b K m']),
      inOrder('c:merah', 'c:pecah', 'c:besar', ['m k! B m', 'm! b K! m', 'H! m! k M! b']),
      inOrder('c:pecah', 'c:kuning', 'c:besar', ['m! k B K', 'k! h K b!', 'K! k M b! k!']),
      inOrder('c:kuning', 'c:besar', 'c:pecah', ['k B h! M', 'K m! H k', 'M K b K! h']),
      inOrder('c:besar', 'c:pecah', 'c:biru', ['M h! b K', 'H! k! m B', 'b! M! k H m!']),
    ],
    [
      // Syarat kedua keliru.
      repair('c:merah', 'c:kuning', 'c:biru', ['c:merah', 'put:A', 'c:biru', 'put:B'], ['m h k m', 'b k m h', 'k b k m h']),
      // Rak pertama keliru.
      repair('c:besar', 'c:hijau', 'c:merah', ['c:besar', 'put:C', 'c:hijau', 'put:B'], ['h m B k', 'M h B b', 'k H h K b']),
      // Syarat pertama keliru.
      repair('c:pecah', 'c:merah', 'c:besar', ['c:besar', 'put:A', 'c:merah', 'put:B'], ['m b! k h', 'B! m k! H', 'M b m! k h!']),
      // Rak kedua keliru.
      repair('c:biru', 'c:pecah', 'c:kuning', ['c:biru', 'put:A', 'c:pecah', 'put:A'], ['b k h! m', 'm! b k h!', 'b! k! b m h']),
      // Urutannya terbalik.
      repair('c:hijau', 'c:besar', 'c:kuning', ['c:besar', 'put:B', 'c:hijau', 'put:A'], ['h M k H', 'H b h K', 'm H B h H']),
      // Syarat kedua keliru.
      repair('c:kuning', 'c:besar', 'c:merah', ['c:kuning', 'put:A', 'c:merah', 'put:B'], ['k b M H', 'm K B h', 'H k m b M']),
    ],
    [
      tally('c:merah', 'if', ['m b m k', 'h m b k m m', 'k b h m']),
      tally('c:besar', 'alt', ['B k m H', 'm K b h M', 'k b h M m']),
      tally('c:pecah', 'if', ['m! b k! h', 'b k! h m b', 'h! k m! b! m k!']),
      tally('c:biru', 'if', ['b k b b', 'm b h k', 'b h b m b k']),
      tally('c:besar', 'if', ['K m H b', 'M b K h B', 'k H m b h']),
      tally('c:hijau', 'if', ['h m k h', 'b h m k b', 'h k h h b h']),
    ],
    [
      truck(3, [2, 3, 4], ['m b k h', 'b m h k m b', 'k h m b m h k']),
      truck(4, [3, 4, 5], ['m k b h m', 'h b k', 'k m b h k m b h']),
      truck(2, [2, 3, 4], ['k m b', 'b h m k', 'h m k b m h']),
      truck(3, [3, 4, 5], ['b h m', 'k m b h m k', 'm b k h b']),
      truck(2, [1, 2, 3], ['h k m', 'm b h k b', 'k h m b h k m']),
      truck(3, [2, 3, 6], ['k b h m', 'm h k b m h k', 'b m k h m h']),
    ],
    [
      weigh(50, ['m:20 b:30 k:10', 'k:20 h:40 b:30 m:30', 'h:10 m:20 k:30 b:40 m:20']),
      weigh(40, ['b:10 k:30 h:20', 'm:30 b:20 k:25 h:15', 'k:10 h:10 m:30 b:20 k:30']),
      weigh(60, ['k:40 m:20 h:30', 'b:50 h:20 m:30 k:30', 'm:10 k:30 b:40 h:50 m:20']),
      weigh(100, ['h:60 b:40 m:20', 'm:70 k:50 b:60 h:40', 'b:30 h:40 k:50 m:80 b:30']),
      weigh(80, ['m:50 h:30 b:10', 'k:60 b:40 h:40 m:40', 'h:20 b:30 m:40 k:70 h:20']),
      weigh(30, ['k:10 b:20 m:10', 'h:20 m:15 b:10 k:20', 'm:5 k:20 h:10 b:15 k:15']),
    ],
    [
      mission('c:pecah', ['c:biru', 'c:merah'], 3, [2, 3, 4], ['m! b k! b', 'k h! m b', 'b! h k m! b'], ['m b! k h', 'b k m! h m k', 'h m k b k! m h']),
      mission('c:merah', ['c:hijau', 'c:besar'], 2, [2, 3, 4], ['m h h m', 'k m B h', 'b k m H b'], ['k m b h', 'b h m k K', 'h b k M h m b']),
      mission('c:besar', ['c:kuning', 'c:hijau'], 3, [3, 4, 5], ['M k B k', 'h K m b', 'b H k m B'], ['k B m h', 'b h k M m k b', 'm k H b h b']),
      mission('c:kuning', ['c:merah', 'c:pecah'], 2, [1, 2, 3], ['k m k m', 'b! k h m', 'h k m b k'], ['k b h m', 'm b k h b', 'h k m b h K m']),
      mission('c:hijau', ['c:biru', 'c:besar'], 3, [3, 4, 5], ['b h b h', 'k h M b', 'm b h K k'], ['m h b k', 'k b m h k b m', 'h m b k h b k']),
      mission('c:biru', ['c:kuning', 'c:pecah'], 3, [2, 3, 6], ['b k k b', 'm b! h k', 'h! m b k h'], ['k h b m', 'm k h k b h m', 'b h m k m h']),
    ],
  ],
};

if (count !== 54) throw new Error(`robot-gudang: ${count} varian, harusnya 54`);

export default config;
