import type { GameConfig, GameLevel, LevelStamp } from '@/engine/core/types';
import {
  CHASE_MAX,
  factorsOf,
  fpbOf,
  goalOf,
  isPrime,
  kpkOf,
  primesOf,
  SPLITTERS,
  type Op,
  type Player,
  type RhythmStep,
  type RhythmTask,
  type Tag,
} from '@/engine/core/rhythm';
import { terbilang } from '@/games/numbers';

/**
 * "Irama Kembar" (SD Kelas 5 & 6, `sd3`, Matematika) — KPK & FPB lewat persiapan
 * pentas seni sekolah (docs/rencana-game-sd-kelas-5-6.md bagian 4 no. 9).
 * Rancangan 10 slot disetujui pemilik 2026-12-31. Dicocokkan dengan dokumen resmi:
 * - CP (Keputusan BSKAP 046/H/KR/2025): Fase B "mengenal kelipatan dan faktor",
 *   Fase C "menyelesaikan masalah yang berkaitan dengan KPK dan FPB";
 * - pengayaan (berlabel "Tantangan"): pohon faktor (l9) dan KPK tiga bilangan
 *   (langkah terakhir l10). CP tidak menyebut keduanya.
 *
 * SLOT (urutan TETAP, tanpa `sessionLevels`: sulitnya bertahap)
 *   l1 tandai semua ketukan satu alat musik (kelipatan)
 *   l2 ketukan pertama saat dua lampu menyala bersama
 *   l3 dua deret kelipatan → istilah KPK, lalu KPK tanpa deret
 *   l4 jadwal latihan: berapa hari lagi, lalu tanggal berapa
 *   l5 semua panjang potongan pita yang pas → istilah faktor
 *   l6 dua pita sama panjang, sepanjang mungkin → istilah FPB
 *   l7 bingkisan: sebanyak mungkin kantong, lalu isi tiap kantong
 *   l8 cerita: KPK atau FPB?
 *   l9 pohon faktor → FPB → KPK
 *   l10 MISI BESAR malam pentas: pita → bingkisan → tiga irama
 *
 * - "KPK" baru disebut di l3 dan "FPB" di l6, sesudah anak mengalaminya
 *   (permintaan yang disetujui pemilik).
 * - Narasi TANPA digit dan tidak pernah memuat jawabannya.
 */

type Level = GameLevel<'rhythm-twin'>;
type Step = RhythmStep & { say: string };

const STAMP: Record<string, LevelStamp> = {
  l1: { emoji: '🥁', label: 'Gendang' },
  l2: { emoji: '💡', label: 'Lampu' },
  l3: { emoji: '🎵', label: 'Irama' },
  l4: { emoji: '📅', label: 'Jadwal' },
  l5: { emoji: '✂️', label: 'Potong' },
  l6: { emoji: '🎀', label: 'Pita' },
  l7: { emoji: '🎁', label: 'Bingkisan' },
  l8: { emoji: '📜', label: 'Acara' },
  l9: { emoji: '🌳', label: 'Pohon' },
  l10: { emoji: '🎭', label: 'Pentas' },
};

function fail(msg: string): never {
  throw new Error(`Irama Kembar: ${msg}`);
}

const w = terbilang;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Batas yang disetujui: KPK ≤ 60 (pohon faktor ≤ 72), FPB dari bilangan ≤ 60. */
function legal(op: Op, nums: number[], max = 60) {
  if (op === 'kpk' && kpkOf(nums) > max) fail(`KPK ${nums} = ${kpkOf(nums)} terlalu besar`);
  if (Math.max(...nums) > 60) fail(`${nums} di atas 60`);
  if (new Set(nums).size !== nums.length) fail(`bilangan kembar ${nums}`);
  // Kalau yang satu kelipatan yang lain, jawabannya sudah tertulis di soal.
  if (nums.includes(op === 'kpk' ? kpkOf(nums) : fpbOf(nums))) fail(`${op} dari ${nums} sudah tertulis di soal`);
  if (op === 'fpb' && fpbOf(nums) === 1) fail(`FPB ${nums} cuma satu`);
}

const lvl = (steps: Step[]): Level => {
  const [first, ...rest] = steps;
  const { say, ...step } = first!;
  return { id: '', narration: say, data: { steps: [step, ...rest] } };
};

function slot(id: string, ...variants: Step[][]): Level[] {
  if (variants.length !== 6) fail(`${id} harus 6 varian, ada ${variants.length}`);
  return variants.map((v) => ({ ...lvl(v), id, stamp: STAMP[id] }));
}

/* ---------- irama ---------- */

const NAMES: Record<Player, string> = { gong: 'gong', kendang: 'kendang', rebana: 'rebana', lampu: 'lampu' };

function mark(who: Player, every: number): Step {
  if (every < 3 || every > 8) fail(`ketukan tiap ${every}`);
  return { task: { kind: 'mark', tool: who, every, beats: 24 }, say: `${cap(NAMES[who])} berbunyi tiap ${w(every)} ketuk. Tandai semua ketukannya!` };
}

/** Papan 24 ketuk; 30 kalau pertemuannya di atas 24. Pertemuan kedua boleh ikut terlihat. */
function meetTask(who: Player[], every: number[]): RhythmTask {
  legal('kpk', every, 30);
  return { kind: 'meet', tools: who, every, beats: kpkOf(every) > 24 ? 30 : 24 };
}
const lamps = (a: number, b: number): Step => ({
  task: meetTask(['lampu', 'lampu'], [a, b]),
  say: `Biru tiap ${w(a)} ketuk, jingga tiap ${w(b)}. Kapan pertama kali bersama?`,
});

/* ---------- KPK ---------- */

function chase(a: number, b: number): Step {
  legal('kpk', [a, b]);
  if (kpkOf([a, b]) / Math.min(a, b) > CHASE_MAX) fail(`deret ${a} dan ${b} kepanjangan`);
  return { task: { kind: 'chase', nums: [a, b] }, say: 'Cari KPK: bilangan terkecil yang ada di dua deret.' };
}

function ask(op: Op, a: number, b: number): Step {
  legal(op, [a, b]);
  return { task: { kind: 'type', op, nums: [a, b], named: true }, say: `Berapa ${op.toUpperCase()} dari ${w(a)} dan ${w(b)}?` };
}

function schedule(a: [string, number], b: [string, number], today: number): Step[] {
  legal('kpk', [a[1], b[1]]);
  const days = kpkOf([a[1], b[1]]);
  // Tanggalnya jangan melewati akhir bulan mana pun (Februari 28 hari).
  if (today + days > 28) fail(`tanggal ${today} + ${days}`);
  const say = `${a[0]} tiap ${w(a[1])} hari, ${b[0].toLowerCase()} tiap ${w(b[1])} hari. Berapa hari lagi bersama?`;
  return [
    {
      task: {
        kind: 'type',
        op: 'kpk',
        time: true,
        nums: [a[1], b[1]],
        unit: 'hari lagi',
        tags: [a, b].map(([label, n]): Tag => ({ label, text: `tiap ${n} hari` })),
      },
      say,
    },
    {
      task: {
        kind: 'calc',
        op: 'tanggal',
        a: today,
        b: days,
        prefix: 'tanggal',
        tags: [
          { label: 'Hari ini', text: `tanggal ${today}` },
          { label: 'Bersama lagi', text: `${days} hari lagi` },
        ],
      },
      say: `Hari ini tanggal ${w(today)}. Tanggal berapa latihan bersama lagi?`,
    },
  ];
}

/* ---------- FPB ---------- */

function cut(length: number, named = false): Step {
  if (length > 24 || factorsOf(length).length < 4) fail(`pita ${length}`);
  return {
    task: { kind: 'cut', length },
    say: named
      ? `Panjang yang pas namanya faktor. Cari semua faktor dari ${w(length)}!`
      : `Pita ${w(length)} meter dipotong sama panjang. Mana saja yang pas?`,
  };
}

function ribbons(a: number, b: number): Step {
  legal('fpb', [a, b]);
  if (Math.max(a, b) > 42) fail(`pita ${a} dan ${b}`);
  return { task: { kind: 'cuts', lengths: [a, b] }, say: 'Potong dua pita sama panjang, sepanjang mungkin, tanpa sisa.' };
}

const THINGS: Record<string, string> = {
  orange: 'Jeruk',
  apple: 'Apel',
  book: 'Buku',
  pencil: 'Pensil',
  mango: 'Mangga',
  bread: 'Roti',
  balloon: 'Balon',
  flower: 'Bunga',
};
const thing = (item: string, n: number): Tag => {
  if (!THINGS[item]) fail(`benda ${item}`);
  return { label: THINGS[item]!, text: String(n), item };
};

function bags(a: [string, number], b: [string, number]): Step {
  legal('fpb', [a[1], b[1]]);
  return {
    task: { kind: 'type', op: 'fpb', nums: [a[1], b[1]], unit: 'kantong', tags: [thing(...a), thing(...b)] },
    say: 'Bagi rata ke sebanyak mungkin kantong, tanpa sisa. Berapa kantong?',
  };
}
function gifts(a: [string, number], b: [string, number]): Step[] {
  const n = fpbOf([a[1], b[1]]);
  const fill = ([item, total]: [string, number]): Step => ({
    task: { kind: 'calc', op: 'bagi', a: total, b: n, tags: [thing(item, total), { label: 'Kantong', text: String(n) }], unit: 'di tiap kantong' },
    say: `Berapa ${THINGS[item]!.toLowerCase()} di tiap kantong?`,
  });
  return [bags(a, b), fill(a), fill(b)];
}

/* ---------- cerita ---------- */

function story(op: Op, say: string, a: [string, string], b: [string, string], unit: string, time?: true): Step {
  const tags = [a, b].map(([label, text]): Tag => ({ label, text }));
  const nums = tags.map((t) => Number(/\d+/.exec(t.text)?.[0]));
  if (nums.some((n) => !n)) fail(`cerita tanpa bilangan: ${say}`);
  if (/\b(KPK|FPB)\b/.test(say)) fail(`cerita membocorkan caranya: ${say}`);
  legal(op, nums);
  return { task: { kind: 'type', op, nums, tags, unit, named: true, choose: true, ...(time ? { time } : {}) }, say };
}

/* ---------- pohon faktor ---------- */

function trees(a: number, b: number): Step[] {
  legal('fpb', [a, b]);
  legal('kpk', [a, b], 72);
  for (const n of [a, b]) {
    const p = primesOf(n);
    if (p.length < 3 || p.length > 4 || p.some((x) => !isPrime(x) || !(SPLITTERS as readonly number[]).includes(x))) fail(`pohon ${n}`);
  }
  const tree = (n: number, say: string): Step => ({ task: { kind: 'tree', n }, say, hard: true });
  const combine = (op: Op, say: string): Step => ({ task: { kind: 'type', op, nums: [a, b], named: true, factors: true }, say, hard: true });
  return [
    tree(a, `Pecah ${w(a)} dengan bilangan prima, sampai semuanya prima.`),
    tree(b, `Sekarang pecah ${w(b)} sampai semuanya prima.`),
    combine('fpb', 'Lihat faktor prima yang sama di keduanya. Berapa FPB-nya?'),
    combine('kpk', 'Sekarang, berapa KPK-nya?'),
  ];
}

const mission = (cloth: [number, number], a: [string, number], b: [string, number], beats: [number, number, number]): Step[] => [
  ribbons(...cloth),
  bags(a, b),
  {
    task: meetTask(['gong', 'kendang', 'rebana'], beats),
    say: 'Terakhir, tiga alat musik. Kapan pertama kali berbunyi bersama?',
    hard: true,
  },
];

const config: GameConfig<'rhythm-twin'> = {
  id: 'irama-kembar',
  group: 'sd3',
  title: 'Irama Kembar',
  emoji: '🎶',
  template: 'rhythm-twin',
  hints: true,
  project: { title: 'Buku Acara Pentas Seni' },
  levels: [
    slot(
      'l1',
      [mark('gong', 4), mark('kendang', 6)],
      [mark('gong', 6), mark('kendang', 5)],
      [mark('gong', 5), mark('kendang', 3)],
      [mark('gong', 8), mark('kendang', 4)],
      [mark('gong', 7), mark('kendang', 4)],
      [mark('gong', 3), mark('kendang', 7)],
    ),
    slot(
      'l2',
      [lamps(4, 6), lamps(6, 9)],
      [lamps(6, 4), lamps(4, 10)],
      [lamps(2, 5), lamps(6, 8)],
      [lamps(3, 4), lamps(9, 6)],
      [lamps(3, 5), lamps(8, 6)],
      [lamps(5, 2), lamps(10, 4)],
    ),
    slot(
      'l3',
      [chase(8, 12), ask('kpk', 6, 10)],
      [chase(9, 12), ask('kpk', 4, 14)],
      [chase(10, 12), ask('kpk', 6, 8)],
      [chase(8, 10), ask('kpk', 9, 6)],
      [chase(12, 15), ask('kpk', 8, 12)],
      [chase(6, 10), ask('kpk', 9, 12)],
    ),
    slot(
      'l4',
      schedule(['Tari', 6], ['Musik', 8], 3),
      schedule(['Drama', 4], ['Silat', 6], 9),
      schedule(['Angklung', 6], ['Tari', 9], 7),
      schedule(['Musik', 4], ['Drama', 10], 5),
      schedule(['Silat', 3], ['Tari', 7], 6),
      schedule(['Drama', 8], ['Musik', 3], 2),
    ),
    slot(
      'l5',
      [cut(12), cut(18, true)],
      [cut(10), cut(24, true)],
      [cut(8), cut(20, true)],
      [cut(15), cut(12, true)],
      [cut(14), cut(16, true)],
      [cut(6), cut(18, true)],
    ),
    slot(
      'l6',
      [ribbons(18, 24), ask('fpb', 16, 40)],
      [ribbons(12, 18), ask('fpb', 20, 30)],
      [ribbons(16, 24), ask('fpb', 18, 30)],
      [ribbons(20, 30), ask('fpb', 24, 36)],
      [ribbons(18, 30), ask('fpb', 28, 42)],
      [ribbons(16, 40), ask('fpb', 15, 20)],
    ),
    slot(
      'l7',
      gifts(['orange', 24], ['bread', 36]),
      gifts(['book', 30], ['pencil', 45]),
      gifts(['apple', 32], ['bread', 40]),
      gifts(['balloon', 48], ['orange', 60]),
      gifts(['mango', 28], ['apple', 42]),
      gifts(['pencil', 54], ['book', 36]),
    ),
    slot(
      'l8',
      [
        story('kpk', 'Dua bus baru saja berangkat bersama. Kapan berangkat bersama lagi?', ['Bus kota', 'tiap 10 menit'], ['Bus sekolah', 'tiap 15 menit'], 'menit lagi', true),
        story('fpb', 'Dua papan dipotong sama panjang. Paling panjang berapa potongannya?', ['Papan satu', '24 cm'], ['Papan dua', '30 cm'], 'cm'),
      ],
      [
        story('fpb', 'Buku dan pensil dibagi rata ke kotak. Paling banyak berapa kotak?', ['Buku', '20'], ['Pensil', '50'], 'kotak'),
        story('kpk', 'Gelas dan sedotan harus sama banyak. Paling sedikit berapa buah?', ['Gelas', '6 sebungkus'], ['Sedotan', '8 sebungkus'], 'buah'),
      ],
      [
        story('kpk', 'Dua pelari mulai dari garis yang sama. Kapan bertemu di garis itu lagi?', ['Pelari satu', '8 menit seputar'], ['Pelari dua', '12 menit seputar'], 'menit lagi', true),
        story('fpb', 'Kertas ini dibagi jadi persegi sama besar. Paling besar berapa sisinya?', ['Panjang', '36 cm'], ['Lebar', '24 cm'], 'cm'),
      ],
      [
        story('fpb', 'Siswa dibagi rata ke beberapa regu. Paling banyak berapa regu?', ['Putra', '16 anak'], ['Putri', '40 anak'], 'regu'),
        story('kpk', 'Piket kelas dan piket taman hari ini bersamaan. Kapan bersamaan lagi?', ['Piket kelas', 'tiap 4 hari'], ['Piket taman', 'tiap 10 hari'], 'hari lagi', true),
      ],
      [
        story('kpk', 'Dua lampu baru saja berkedip bersama. Kapan berkedip bersama lagi?', ['Lampu taman', 'tiap 9 detik'], ['Lampu pagar', 'tiap 12 detik'], 'detik lagi', true),
        story('fpb', 'Dua jenis bunga dibagi rata ke vas. Paling banyak berapa vas?', ['Melati', '28 tangkai'], ['Mawar', '35 tangkai'], 'vas'),
      ],
      [
        story('fpb', 'Isi dua jeriken dituang ke botol sama besar. Paling besar berapa liter?', ['Jeriken satu', '12 liter'], ['Jeriken dua', '20 liter'], 'liter'),
        story('kpk', 'Dua roda mulai berputar bersama. Kapan di posisi awal bersama lagi?', ['Roda besar', '6 detik seputar'], ['Roda kecil', '4 detik seputar'], 'detik lagi', true),
      ],
    ),
    slot('l9', trees(24, 36), trees(12, 18), trees(20, 30), trees(16, 24), trees(18, 27), trees(12, 20)),
    slot(
      'l10',
      mission([24, 36], ['orange', 18], ['bread', 45], [4, 6, 8]),
      mission([28, 42], ['book', 24], ['pencil', 60], [2, 6, 9]),
      mission([15, 40], ['apple', 36], ['mango', 48], [5, 6, 10]),
      mission([20, 32], ['balloon', 30], ['flower', 48], [2, 3, 8]),
      mission([12, 30], ['bread', 40], ['orange', 56], [4, 5, 10]),
      mission([27, 36], ['pencil', 50], ['book', 30], [3, 4, 8]),
    ),
  ],
};

// Jaring terakhir: semua jawaban muat di papan angka dua digit.
for (const slotLevels of config.levels as Level[][])
  for (const l of slotLevels)
    for (const s of l.data.steps) {
      const t = s.task;
      if ((t.kind === 'type' || t.kind === 'calc' || t.kind === 'meet') && !(Number.isInteger(goalOf(t)) && goalOf(t) > 0 && goalOf(t) < 100)) fail(`jawaban ${goalOf(t)}`);
    }

export default config;
