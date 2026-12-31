import type { GameConfig, GameLevel } from '@/engine/core/types';
import {
  MYSTERY_MAX,
  finishStates,
  goodOps,
  opText,
  solve,
  startOf,
  totalOf,
  type BoxTint,
  type MysteryBoxData,
  type MysteryEquation,
  type MysteryOp,
  type MysterySide,
  type MysteryStep,
  type Weight,
} from '@/engine/core/mystery';
import { terbilang } from '@/games/numbers';

/**
 * "Kotak Misteri" (SD Kelas 5 & 6, 2026-12-31): pra-aljabar. Timbangannya sudah
 * seimbang; anak melakukan hal yang sama di kedua sisi sampai kotaknya
 * sendirian, lalu mengisi kotaknya dan melihat buktinya. Demo gratis `sd3`.
 *
 * SLOT (urutan tetap, 6 varian per slot; disetujui pemilik 2026-12-31):
 *   l1 ambil balok yang sama        l6 kotak jadi huruf x      (Tantangan)
 *   l2 berapa yang diambil          l7 cerita → kalimat matematika
 *   l3 bagi rata ke kotak kembar    l8 kotak di kedua sisi     (Tantangan)
 *   l4 dua langkah                  l9 MISI BESAR kode brankas (3 timbangan)
 *   l5 tindakan kebalikan
 *
 * Materi dicocokkan dengan dokumen resmi 2026-12-31: l1–l5, l7, l9 = CP Fase C;
 * l6 & l8 = pengayaan (persamaan linear baru muncul di Fase D). Rinciannya di
 * `docs/riwayat/game/kotak-misteri.md`.
 *
 * Aturan yang dijaga `make()` di bawah DAN `scripts/check-mystery-levels.mjs`:
 * bilangan cacah 1–1.000, tiap urutan tindakan yang benar pasti berujung,
 * jawabannya tunggal, kartu tak kembar, narasi ≤ 70 karakter tanpa angka.
 */

const MAX_LINE = 70;

function line(text: string, where: string): string {
  if (/\d/.test(text)) throw new Error(`kotak-misteri ${where}: narasi memuat angka: "${text}"`);
  if (text.length > MAX_LINE) throw new Error(`kotak-misteri ${where}: narasi ${text.length} karakter: "${text}"`);
  return text;
}

const w = (...vs: number[]): Weight[] => vs.map((v) => ({ v }));
const side = (boxes: number, weights: Weight[] = []): MysterySide => ({ boxes, weights });
const take = (n: number): MysteryOp => ({ kind: 'take', n });
const add = (n: number): MysteryOp => ({ kind: 'add', n });

/** Empat kartu angka: jawabannya + tiga salah hitung khas, yang paling mungkin duluan. */
function cards(answer: number, slips: number[], max = MYSTERY_MAX): number[] {
  const out = [answer];
  for (const v of [...slips, answer + 1, answer - 1, answer + 2, answer - 2, answer + 3, answer - 3]) {
    if (out.length === 4) break;
    if (Number.isInteger(v) && v >= 1 && v <= max && !out.includes(v)) out.push(v);
  }
  return out;
}

/** Periksa satu langkah; melempar error kalau soalnya cacat. */
function make(step: MysteryStep, where: string): MysteryStep {
  const bad = (msg: string): never => {
    throw new Error(`kotak-misteri ${where}: ${msg}`);
  };
  const start = startOf(step);
  if (solve(start) !== step.answer) bad(`jawabannya ${solve(start)}, bukan ${step.answer}`);
  for (const s of [step.left, step.right]) {
    if (s.boxes + s.weights.length > 5) bad('piring lebih dari 5 benda');
    for (const x of s.weights) if (!Number.isInteger(x.v) || x.v < 1 || x.v > MYSTERY_MAX) bad(`balok ${x.v}`);
  }
  if (step.answer < 1 || step.answer > MYSTERY_MAX) bad(`isi kotak ${step.answer}`);
  if (step.mode === 'pair') {
    const vs = step.right.weights.map((x) => x.v);
    if (new Set(vs).size !== vs.length) bad('balok kembar di sisi kanan');
    if (!step.left.weights.every((x) => vs.includes(x.v))) bad('balok kiri tanpa pasangan');
    if (step.left.boxes !== 1 || vs.length <= step.left.weights.length) bad('kotak tak bisa sendirian');
  } else {
    const ends = finishStates(step);
    if (!ends || ends.some((e) => solve(e) !== step.answer)) bad('ada urutan tindakan yang buntu');
    if (step.fill?.length !== 4 || new Set(step.fill).size !== 4 || !step.fill.includes(step.answer)) bad('kartu isi cacat');
  }
  if (step.mode === 'ops') {
    const texts = step.ops!.map(opText);
    if (texts.length !== 4 || new Set(texts).size !== 4) bad(`kartu tindakan ${texts.join(' | ')}`);
    // "4x + 8 = 56" boleh langsung dibagi empat, padahal di sini dihitung belum tepat.
    for (const o of step.ops!) {
      if (o.kind === 'div' && !step.tag && totalOf(step.left.weights) % o.n === 0) bad(`bisa langsung dibagi ${o.n}`);
    }
    if (goodOps(step, start).length > 2) bad('hampir semua kartu tindakan benar');
  }
  for (const eq of step.story?.wrong ?? []) if (solve(eq) === step.answer) bad('kalimat pengecoh ternyata benar');
  if (step.say) line(step.say, where);
  return step;
}

let count = 0;
function lvl(id: string, narration: string, stamp: string, data: MysteryBoxData): GameLevel<'mystery-box'> {
  count += 1;
  return { id, narration: line(narration, id), stamp: { emoji: stamp }, data };
}

// ---------- l1–l5 ----------

/** □ + 4 = 4 + 9: sentuh balok yang sama di kedua sisi. */
const pair = (l: number[], r: number[]) => {
  const answer = totalOf(w(...r)) - totalOf(w(...l));
  return lvl('l1', 'Ambil balok yang sama dari kedua sisi, sampai kotaknya sendirian!', '🔑', {
    steps: [make({ mode: 'pair', left: side(1, w(...l)), right: side(0, w(...r)), answer, symbol: 'kotak' }, `l1 ${l}|${r}`)],
  });
};

/** □ + a = b. `small` = pengambilan yang kurang (sah, tapi kotaknya belum sendirian). */
const amount = (a: number, b: number, small: number) =>
  lvl('l2', 'Kotaknya harus sendirian. Berapa yang diambil dari kedua sisi?', '🧩', {
    steps: [
      make(
        {
          mode: 'ops',
          left: side(1, w(a)),
          right: side(0, w(b)),
          ops: [take(a), take(small), take(b), take(b - a)],
          // Salah khas: malah dijumlah, menyalin yang diambil, meleset sepuluh.
          fill: cards(b - a, [b + a, a, b - a + 10]),
          answer: b - a,
          symbol: 'kotak',
        },
        `l2 ${a},${b}`,
      ),
    ],
  });

/** n kotak kembar = c. */
const share = (n: number, c: number) =>
  lvl('l3', 'Semua kotak isinya sama. Berapa isi satu kotak?', '⭐', {
    steps: [
      make(
        {
          mode: 'fill',
          left: side(n),
          right: side(0, w(c)),
          // Salah khas: dikurangi, dibagi dua, meleset satu.
          fill: cards(c / n, [c - n, c / 2, c / n + 1]),
          answer: c / n,
          symbol: 'kotak',
        },
        `l3 ${n},${c}`,
      ),
    ],
  });

/** Langkah "n kotak + a = c", dipakai l4, l6, l7, dan langkah pertama l9. */
function twoStep(
  n: number,
  a: number,
  c: number,
  where: string,
  extra: Partial<MysteryStep> = {},
  opts: { divide?: boolean; max?: number } = {},
): MysteryStep {
  const answer = (c - a) / n;
  return make(
    {
      mode: 'ops',
      left: side(n, w(a)),
      right: side(0, w(c)),
      ops: opts.divide ? [take(a), { kind: 'div', n }, take(n), add(a)] : [take(a), take(n), take(c), add(a)],
      // Salah khas: dikurangi lagi (bukan dibagi), lupa mengambil dulu, malah ditambah.
      fill: cards(answer, [c - a - n, c / n, (c + a) / n], opts.max),
      answer,
      symbol: 'kotak',
      ...extra,
    },
    `${where} ${n},${a},${c}`,
  );
}

const two = (n: number, a: number, c: number) =>
  lvl('l4', 'Singkirkan angkanya dulu, baru cari isi satu kotak!', '💎', { steps: [twoStep(n, a, c, 'l4')] });

/** □ − n = c atau □ ÷ n = c: pilih tindakan kebalikannya. */
const undo = (op: 'sub' | 'div', n: number, c: number) => {
  const answer = op === 'sub' ? c + n : c * n;
  return lvl('l5', 'Pilih kebalikannya supaya kotaknya kembali seperti semula!', '🧭', {
    steps: [
      make(
        {
          mode: 'ops',
          left: side(1),
          right: side(0, w(c)),
          tag: { op, n },
          ops: [add(n), take(n), { kind: 'mul', n }, { kind: 'div', n }],
          fill: cards(answer, op === 'sub' ? [c - n, answer - 10, answer + 10] : [c + n, answer - n, answer - 10]),
          answer,
          symbol: 'kotak',
        },
        `l5 ${op} ${n},${c}`,
      ),
    ],
  });
};

// ---------- l6–l8 ----------

const letter = (n: number, a: number, c: number) =>
  lvl('l6', 'Kotaknya sekarang ditulis dengan huruf. Buat hurufnya sendirian!', '📜', {
    challenge: true,
    steps: [twoStep(n, a, c, 'l6', { symbol: 'x' }, { divide: true })],
  });

/** Cerita: n kotak kembar + a benda lepas = c benda. */
const story = (item: string, name: string, n: number, a: number, c: number) => {
  // Pengecoh: jumlah kotak & benda tertukar; kotak kembar dikira benda lepas.
  const wrong: MysteryEquation[] = [
    { left: side(a, w(n)), right: side(0, w(c)) },
    { left: side(1, w(n, a)), right: side(0, w(c)) },
  ];
  return lvl(
    'l7',
    `Ada ${terbilang(n)} kotak kembar dan ${terbilang(a)} ${name}. Semua ${name} ada ${terbilang(c)}.`,
    '🔔',
    { steps: [twoStep(n, a, c, 'l7', { story: { item, wrong } })] },
  );
};

/** n kotak + a = satu kotak + b. */
const both = (n: number, a: number, b: number) => {
  const answer = (b - a) / (n - 1);
  return lvl('l8', 'Kotak ada di kedua sisi. Ambil yang sama dari kedua sisi!', '⚙️', {
    challenge: true,
    steps: [
      make(
        {
          mode: 'ops',
          left: side(n, w(a)),
          right: side(1, w(b)),
          ops: [{ kind: 'takeBox' }, take(a), take(b), add(a)],
          // Salah khas: dibagi semua kotak kiri, angkanya dijumlah, belum dibagi.
          fill: cards(answer, [(b - a) / n, (b + a) / (n - 1), b - a, b - a - n]),
          answer,
          symbol: 'kotak',
        },
        `l8 ${n},${a},${b}`,
      ),
    ],
  });
};

// ---------- l9: misi besar kode brankas ----------

/** 2 biru + 3 = 11 → merah + biru = 13 → 3 hijau = merah + biru + 2. */
function mission(nb: number, a: number, c: number, red: number, ng: number, extra: number): GameLevel<'mystery-box'> {
  const where = `l9 ${nb},${a},${c}`;
  const blue = (c - a) / nb;
  const known = (v: number, tint: BoxTint): Weight => ({ v, tint });
  const s1 = twoStep(nb, a, c, `${where} biru`, { tint: 'biru' }, { max: 9 });
  const sum = red + blue;
  const s2 = make(
    {
      say: 'Kotak biru sudah ketemu. Sekarang, buka kotak merah!',
      mode: 'ops',
      left: side(1, [known(blue, 'biru')]),
      right: side(0, w(sum)),
      ops: [take(blue), take(sum), take(blue === 1 ? 2 : blue - 1), add(blue)],
      fill: cards(red, [blue, red + 1, red - 1], 9),
      answer: red,
      symbol: 'kotak',
      tint: 'merah',
    },
    `${where} merah`,
  );
  const green = (sum + extra) / ng;
  const s3 = make(
    {
      say: 'Tinggal satu angka lagi. Berapa isi satu kotak hijau?',
      mode: 'fill',
      left: side(ng),
      right: side(0, [known(red, 'merah'), known(blue, 'biru'), { v: extra }]),
      fill: cards(green, [sum / ng, extra, green + 1], 9),
      answer: green,
      symbol: 'kotak',
      tint: 'hijau',
    },
    `${where} hijau`,
  );
  for (const v of [blue, red, green]) if (v > 9) throw new Error(`${where}: ${v} bukan satu angka kode`);
  return lvl('l9', 'Misi besar! Buka brankasnya, mulai dari kotak biru!', '🏆', {
    vault: ['biru', 'merah', 'hijau'],
    steps: [s1, s2, s3],
  });
}

const config: GameConfig<'mystery-box'> = {
  id: 'kotak-misteri',
  group: 'sd3',
  title: 'Kotak Misteri',
  emoji: '📦',
  template: 'mystery-box',
  project: { title: 'Peti Penemuan' },
  hints: true,
  levels: [
    [
      pair([4], [4, 9]),
      pair([6], [8, 6]),
      pair([5, 3], [3, 7, 5]),
      pair([9], [5, 9, 6]),
      pair([7, 2], [12, 2, 7]),
      pair([8, 5], [5, 9, 8]),
    ],
    [amount(7, 20, 3), amount(12, 45, 5), amount(28, 60, 8), amount(36, 100, 6), amount(45, 83, 5), amount(150, 400, 50)],
    [share(3, 24), share(4, 36), share(2, 58), share(5, 75), share(4, 100), share(3, 96)],
    [two(2, 3, 11), two(3, 5, 26), two(2, 14, 50), two(4, 8, 60), two(3, 10, 85), two(2, 40, 160)],
    [
      undo('sub', 8, 15),
      undo('div', 4, 6),
      undo('sub', 25, 60),
      undo('div', 5, 12),
      undo('sub', 120, 380),
      undo('div', 25, 40),
    ],
    [letter(2, 5, 17), letter(3, 4, 31), letter(4, 7, 35), letter(3, 10, 49), letter(2, 15, 59), letter(4, 6, 50)],
    [
      story('pencil', 'pensil', 3, 4, 40),
      story('egg', 'telur', 4, 6, 50),
      story('orange', 'jeruk', 2, 6, 50),
      story('ball', 'bola', 4, 3, 31),
      story('bread', 'roti', 3, 5, 53),
      story('apple', 'apel', 3, 7, 52),
    ],
    [both(3, 2, 10), both(2, 6, 15), both(4, 5, 35), both(4, 1, 46), both(3, 20, 60), both(2, 18, 50)],
    [
      mission(2, 3, 11, 9, 3, 2),
      mission(3, 2, 20, 8, 2, 4),
      mission(2, 7, 21, 5, 4, 4),
      mission(4, 3, 15, 7, 2, 2),
      mission(3, 4, 28, 6, 5, 1),
      mission(2, 1, 19, 2, 3, 10),
    ],
  ],
};

if (count !== 54) throw new Error(`kotak-misteri: ${count} varian, harusnya 54`);

export default config;
