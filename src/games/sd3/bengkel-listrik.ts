import type { GameConfig, GameLevel, LevelStamp } from '@/engine/core/types';
import type { Circuit, CircuitPart, DiagramSpec, Wire, WireArt, WireGoal, WireStep, WireTask, WireThing } from '@/engine/core/circuit';
import { taskProblems } from '@/engine/core/circuit';

/**
 * "Bengkel Listrik" (SD Kelas 5 & 6, `sd3`, IPAS) — game pertama kelompok
 * `sd3`. Template `wire-lab`; terang lampu dihitung `simulate()`.
 *
 * Rancangan disetujui pemilik 2026-12-31. Sumber materi (dicek di dokumennya):
 * - Singapura, Science Syllabus P3–P6 (Jan 2026), "Electrical System" P5:
 *   rangkaian tertutup, penghantar & penyekat, jumlah baterai, lampu seri &
 *   paralel, merakit dari diagram;
 * - Inggris KS2 kelas 4 & 6: saklar, penghantar, terang lampu, lambang baku
 *   (HANYA seri — paralel di sana belum diajarkan);
 * - Kurikulum Merdeka Fase C: upaya penghematan energi (slot l9). Seri/paralel
 *   = PENGAYAAN; jangan ditulis "sesuai Kurikulum Merdeka" di halaman jualan.
 *
 * SLOT (urutan TETAP, makin sulit; 6 varian tiap slot)
 *   l1 nyalakan: rangkaian tertutup + aturan aman (hanya baterai)
 *   l2 cari yang rusak: baterai habis, lampu putus, kabel lepas, saklar terbuka
 *   l3 saklar: mengatur satu alat, dua lampu, atau satu lampu saja
 *   l4 penghantar & penyekat
 *   l5 terang & redup: tebak dulu, lalu buktikan
 *   l6 seri & paralel
 *   l7 satu lampu dicopot
 *   l8 baca diagram berlambang
 *   l9 MISI: terangi rumah (paralel), lalu hemat energi
 *
 * Narasi TANPA digit dan tidak memuat jawabannya.
 */

type Level = GameLevel<'wire-lab'>;

const STAMP: Record<string, LevelStamp> = {
  l1: { emoji: '💡', label: 'Nyala' },
  l2: { emoji: '🔧', label: 'Perbaiki' },
  l3: { emoji: '🎛️', label: 'Saklar' },
  l4: { emoji: '🥄', label: 'Bahan' },
  l5: { emoji: '🔆', label: 'Terang' },
  l6: { emoji: '🔗', label: 'Jalur' },
  l7: { emoji: '🔌', label: 'Copot' },
  l8: { emoji: '📐', label: 'Diagram' },
  l9: { emoji: '🏠', label: 'Rumah' },
};

/* ---------- pemeriksa ---------- */

const MAX_TEXT = 70;

function text(where: string, t: string): string {
  if (/\d/.test(t)) throw new Error(`bengkel-listrik ${where}: digit di narasi "${t}"`);
  if (t.length > MAX_TEXT) throw new Error(`bengkel-listrik ${where}: ${t.length} karakter "${t}"`);
  return t;
}

function level(id: string, ...steps: { say: string; task: WireTask }[]): Level {
  for (const { task } of steps) {
    const bad = taskProblems(task);
    if (bad.length) throw new Error(`bengkel-listrik ${id} (${task.kind}): ${bad.join('; ')}`);
  }
  const [first, ...rest] = steps;
  return {
    id,
    narration: text(id, first!.say),
    stamp: STAMP[id],
    data: { steps: [{ task: first!.task }, ...rest.map((s): WireStep => ({ say: text(id, s.say), task: s.task }))] },
  };
}

/* ---------- komponen ---------- */

const bat = (x = 150, y = 205, cells = 1): CircuitPart => ({ id: 'bat', kind: 'baterai', x, y, cells });
const lamp = (id: 'la' | 'lb' | 'lc', x: number, y: number, label = id[1]!.toUpperCase()): CircuitPart => ({ id, kind: 'lampu', x, y, label });
const fan = (x: number, y: number): CircuitPart => ({ id: 'kp', kind: 'kipas', x, y });
const bell = (x: number, y: number): CircuitPart => ({ id: 'bl', kind: 'bel', x, y });
const sw = (id: 's1' | 's2', x: number, y: number, dir: 'h' | 'v' = 'h'): CircuitPart => ({ id, kind: 'saklar', x, y, dir });
const lone = (p: CircuitPart): CircuitPart => ({ ...p, label: undefined });
const on = (p: CircuitPart): CircuitPart => ({ ...p, closed: true });

const PAIR = [lamp('la', 88, 75), lamp('lb', 212, 75)];
const PAIR_SERI: Wire[] = [
  ['bat.a', 'la.a'],
  ['la.b', 'lb.a'],
  ['lb.b', 'bat.b'],
];
/** Dua lampu bertumpuk: jalur paralelnya terlihat seperti tangga. */
const STACK = [lamp('la', 150, 56), lamp('lb', 150, 130)];
const STACK_PARALEL: Wire[] = [
  ['bat.a', 'lb.a'],
  ['lb.a', 'la.a'],
  ['la.b', 'lb.b'],
  ['lb.b', 'bat.b'],
];
const STACK_SERI: Wire[] = [
  ['bat.a', 'la.a'],
  ['la.b', 'lb.b'],
  ['lb.a', 'bat.b'],
];

function build(parts: CircuitPart[], goal: WireGoal, solution: Wire[], extra: { fixed?: Wire[]; auto?: boolean; house?: boolean } = {}): WireTask {
  return { kind: 'rakit', parts, goal, solution, ...extra };
}

type Choice = string | WireThing;
/** Jawaban benar ditulis PERTAMA; layar mengacak urutannya. */
function pick(choices: [Choice, Choice, Choice], cue?: WireArt): WireTask {
  return {
    kind: 'pick',
    ...(cue ? { cue: { label: '', art: cue } } : {}),
    choices: choices.map((c, i) => ({ ...(typeof c === 'string' ? { label: c } : c), ...(i === 0 ? { correct: true } : {}) })),
  };
}

/* ---------- l1 nyalakan ---------- */

const BATERAI: WireThing = { label: 'Baterai kecil', art: 'baterai' };
const STOPKONTAK: WireThing = { label: 'Stop kontak', art: 'stopkontak' };
const TIANG: WireThing = { label: 'Tiang listrik', art: 'tiang' };
const SENTER: WireThing = { label: 'Senter', emoji: '🔦' };

const SAFE = [
  { say: 'Di rumah, percobaan seperti ini aman memakai apa?', task: pick([BATERAI, STOPKONTAK, TIANG]) },
  { say: 'Mana yang berbahaya kalau dipakai untuk percobaan?', task: pick([STOPKONTAK, BATERAI, SENTER]) },
  {
    say: 'Tanganmu basah dan kamu mau menyalakan lampu. Apa yang benar?',
    task: pick(['Keringkan tangan dulu', 'Sentuh saklar cepat-cepat', 'Pakai satu jari saja']),
  },
];

const RING: Wire[] = [
  ['bat.a', 'la.a'],
  ['la.b', 'bat.b'],
];

function light(say: string, parts: CircuitPart[], solution: Wire[], safe: number): Level {
  return level('l1', { say, task: build(parts, { type: 'nyala' }, solution, { auto: true }) }, SAFE[safe]!);
}

const l1: Level[] = [
  light('Tarik kabel dari baterai ke lampu sampai lampunya menyala!', [lone(lamp('la', 150, 80)), bat()], RING, 0),
  light(
    'Tarik kabel dari baterai ke kipas sampai kipasnya berputar!',
    [fan(150, 80), bat()],
    [
      ['bat.a', 'kp.a'],
      ['kp.b', 'bat.b'],
    ],
    1,
  ),
  light(
    'Tarik kabel dari baterai ke bel sampai belnya berbunyi!',
    [bell(150, 80), bat()],
    [
      ['bat.a', 'bl.a'],
      ['bl.b', 'bat.b'],
    ],
    2,
  ),
  light('Pasang kabelnya sampai kedua lampu menyala!', [...PAIR, bat()], PAIR_SERI, 0),
  light(
    'Pasang kabelnya sampai lampu dan kipas sama-sama hidup!',
    [lone(lamp('la', 88, 80)), fan(212, 80), bat()],
    [
      ['bat.a', 'la.a'],
      ['la.b', 'kp.a'],
      ['kp.b', 'bat.b'],
    ],
    1,
  ),
  light(
    'Ada saklar di mejamu. Pasang kabel sampai lampunya menyala!',
    [lone(lamp('la', 150, 80)), bat(85), on(sw('s1', 215, 205))],
    [
      ['bat.a', 'la.a'],
      ['bat.b', 's1.a'],
      ['s1.b', 'la.b'],
    ],
    2,
  ),
];

/* ---------- l2 cari yang rusak ---------- */

const REPAIR_ONE = 'Lampunya tidak mau menyala. Sentuh bagian yang rusak!';
const REPAIR_TWO = 'Sekarang ada dua masalah. Temukan dan perbaiki semuanya!';

const oneLamp = (): Circuit => ({
  parts: [lone(lamp('la', 150, 80)), bat(85), on(sw('s1', 215, 205))],
  wires: [
    ['bat.a', 'la.a'],
    ['bat.b', 's1.a'],
    ['s1.b', 'la.b'],
  ],
});
const twoLamps = (): Circuit => ({ parts: [...PAIR, bat()], wires: PAIR_SERI });
const twoLampsSwitch = (): Circuit => ({
  parts: [...PAIR, bat(85), on(sw('s1', 215, 205))],
  wires: [
    ['bat.a', 'la.a'],
    ['la.b', 'lb.a'],
    ['bat.b', 's1.a'],
    ['s1.b', 'lb.b'],
  ],
});

function broken(c: Circuit, ...faults: string[]): WireTask {
  const parts = c.parts.map((p) => {
    if (!faults.includes(p.id)) return p;
    if (p.kind === 'baterai') return { ...p, dead: true };
    if (p.kind === 'saklar') return { ...p, closed: false };
    return { ...p, broken: true };
  });
  return { kind: 'cari', circuit: { ...c, parts }, faults };
}

const fix = (a: WireTask, b: WireTask) => level('l2', { say: REPAIR_ONE, task: a }, { say: REPAIR_TWO, task: b });

const l2: Level[] = [
  fix(broken(oneLamp(), 'bat'), broken(twoLamps(), 'lb', 'kabel:0')),
  fix(broken(oneLamp(), 'la'), broken(twoLampsSwitch(), 'bat', 's1')),
  fix(broken(oneLamp(), 'kabel:0'), broken(twoLamps(), 'bat', 'la')),
  fix(broken(twoLamps(), 'la'), broken(oneLamp(), 'bat', 'kabel:2')),
  fix(broken(twoLamps(), 'bat'), broken(twoLampsSwitch(), 'la', 'kabel:3')),
  fix(broken(twoLamps(), 'kabel:2'), broken(twoLampsSwitch(), 'lb', 's1')),
];

/* ---------- l3 saklar ---------- */

const control = (say: string, parts: CircuitPart[], off: { saklar: string; alat: string[] }[], solution: Wire[], fixed?: Wire[]): Level =>
  level('l3', { say, task: build(parts, { type: 'saklar', off }, solution, fixed ? { fixed } : {}) });

const l3: Level[] = [
  control(
    'Pasang saklar supaya lampunya bisa dinyalakan dan dimatikan!',
    [lone(lamp('la', 150, 80)), bat(85), sw('s1', 215, 205)],
    [{ saklar: 's1', alat: ['la'] }],
    [
      ['bat.a', 'la.a'],
      ['bat.b', 's1.a'],
      ['s1.b', 'la.b'],
    ],
  ),
  control(
    'Pasang saklar supaya kipasnya bisa dinyalakan dan dimatikan!',
    [fan(120, 80), sw('s1', 250, 125, 'v'), bat(120)],
    [{ saklar: 's1', alat: ['kp'] }],
    [
      ['bat.a', 'kp.a'],
      ['kp.b', 's1.a'],
      ['s1.b', 'bat.b'],
    ],
  ),
  control(
    'Buat bel rumah! Belnya berbunyi hanya saat saklar ditutup.',
    [bell(180, 80), sw('s1', 50, 125, 'v'), bat(180)],
    [{ saklar: 's1', alat: ['bl'] }],
    [
      ['bat.a', 's1.b'],
      ['s1.a', 'bl.a'],
      ['bl.b', 'bat.b'],
    ],
  ),
  control(
    'Satu saklar harus mengatur kedua lampu sekaligus!',
    [...STACK, bat(85, 210), sw('s1', 215, 210)],
    [{ saklar: 's1', alat: ['la', 'lb'] }],
    [
      ['bat.a', 'lb.a'],
      ['bat.b', 's1.a'],
      ['s1.b', 'lb.b'],
    ],
    [
      ['la.a', 'lb.a'],
      ['la.b', 'lb.b'],
    ],
  ),
  control(
    'Saklar hanya mengatur lampu A. Lampu B harus tetap menyala!',
    [lamp('la', 90, 56), sw('s1', 210, 56), lamp('lb', 150, 132), bat(150, 210)],
    [{ saklar: 's1', alat: ['la'] }],
    [
      ['la.b', 's1.a'],
      ['la.a', 'lb.a'],
      ['s1.b', 'lb.b'],
    ],
    [
      ['lb.a', 'bat.a'],
      ['lb.b', 'bat.b'],
    ],
  ),
  control(
    'Tiap lampu harus punya saklarnya sendiri!',
    [lamp('la', 90, 56), sw('s1', 210, 56), lamp('lb', 90, 130), sw('s2', 210, 130), bat(150, 210)],
    [
      { saklar: 's1', alat: ['la'] },
      { saklar: 's2', alat: ['lb'] },
    ],
    [
      ['la.b', 's1.a'],
      ['lb.b', 's2.a'],
      ['s1.b', 's2.b'],
      ['s2.b', 'bat.b'],
    ],
    [
      ['la.a', 'lb.a'],
      ['lb.a', 'bat.a'],
    ],
  ),
];

/* ---------- l4 penghantar & penyekat ---------- */

const M = {
  sendok: { label: 'Sendok logam', art: 'sendok-logam' },
  klip: { label: 'Klip kertas', art: 'klip' },
  foil: { label: 'Aluminium foil', art: 'foil' },
  paku: { label: 'Paku besi', eco: 'paku' },
  kunci: { label: 'Kunci', item: 'key' },
  koin: { label: 'Koin', item: 'koin500' },
} satisfies Record<string, WireThing>;
const N = {
  sendok: { label: 'Sendok plastik', art: 'sendok-plastik' },
  penghapus: { label: 'Penghapus', art: 'penghapus' },
  penggaris: { label: 'Penggaris plastik', art: 'penggaris' },
  sedotan: { label: 'Sedotan', eco: 'sedotan' },
  kardus: { label: 'Kardus', lab: 'kardus' },
  kayu: { label: 'Papan kayu', lab: 'kayu' },
  kaca: { label: 'Kaca', lab: 'kaca' },
} satisfies Record<string, WireThing>;

const SORT_TEXT = ['Uji tiap benda di celah rangkaian. Lalu masukkan ke kotaknya!', 'Benda mana yang bisa dilewati listrik? Uji dulu, lalu pilah!'];
const WHY = [
  { say: 'Kenapa kabel dibungkus plastik?', task: pick(['Supaya aman disentuh', 'Supaya arusnya lebih deras', 'Supaya lampunya redup']) },
  { say: 'Bagian dalam kabel dibuat dari apa?', task: pick(['Tembaga', 'Karet', 'Kayu']) },
  { say: 'Pegangan obeng tukang listrik sebaiknya dari apa?', task: pick(['Plastik', 'Besi', 'Tembaga']) },
];

function materials(t: number, yes: WireThing[], no: WireThing[], why: number): Level {
  return level(
    'l4',
    { say: SORT_TEXT[t]!, task: { kind: 'bahan', items: [...yes.map((x) => ({ ...x, conducts: true })), ...no.map((x) => ({ ...x, conducts: false }))] } },
    WHY[why]!,
  );
}

const l4: Level[] = [
  materials(0, [M.sendok, M.kunci, M.klip], [N.sendok, N.penghapus, N.kayu], 0),
  materials(1, [M.koin, M.paku], [N.penggaris, N.kardus, N.sedotan, N.kaca], 1),
  materials(0, [M.foil, M.sendok, M.paku, M.koin], [N.sendok, N.penggaris], 2),
  materials(1, [M.kunci, M.foil, M.paku], [N.kaca, N.penghapus, N.sedotan], 0),
  materials(0, [M.klip, M.sendok], [N.sendok, N.kayu, N.kardus, N.penggaris], 1),
  materials(1, [M.klip, M.koin, M.foil], [N.kaca, N.kayu, N.penghapus], 2),
];

/* ---------- l5 terang & redup ---------- */

const single = (cells: number): Circuit => ({
  parts: [lamp('la', 88, 75), bat(150, 205, cells)],
  wires: [
    ['bat.a', 'la.a'],
    ['la.b', 'bat.b'],
  ],
});
const row = (cells: number): Circuit => ({ parts: [...PAIR, bat(150, 205, cells)], wires: PAIR_SERI });

const guess = (say: string, before: Circuit, after: Circuit, change: string) => ({
  say,
  task: { kind: 'tebak', before, after, lamp: 'la', change } as WireTask,
});
const G = {
  baterai: guess('Baterainya ditambah satu. Nyala lampunya jadi bagaimana?', single(1), single(2), 'Tambah baterai'),
  lampu: guess('Lampu B ditambahkan di jalur yang sama. Lampu A jadi bagaimana?', single(1), row(1), 'Tambah lampu B'),
  baterai2: guess('Dua lampu, satu baterai. Kalau baterainya ditambah satu?', row(1), row(2), 'Tambah baterai'),
  kabel: guess('Lampu B diganti kabel biasa. Lampu A jadi bagaimana?', row(1), single(1), 'Ganti lampu B'),
  kurang: guess('Tiga baterai dikurangi jadi satu. Nyala lampunya bagaimana?', single(3), single(1), 'Kurangi baterai'),
  keduanya: guess('Lampu dan baterainya sama-sama ditambah satu. Lampu A bagaimana?', single(1), row(2), 'Tambah keduanya'),
};

const l5: Level[] = [
  level('l5', G.baterai, G.lampu),
  level('l5', G.baterai2, G.keduanya),
  level('l5', G.kabel, G.kurang),
  level('l5', G.keduanya, G.baterai),
  level('l5', G.lampu, G.kabel),
  level('l5', G.kurang, G.baterai2),
];

/* ---------- l6 seri & paralel ---------- */

const SERI = 'Rakit rangkaian seri: kedua lampu berada di satu jalur!';
const PARALEL = 'Rakit rangkaian paralel: tiap lampu punya jalur sendiri!';
const seri = (parts: CircuitPart[], solution: Wire[], fixed?: Wire[]) => ({
  say: SERI,
  task: build(parts, { type: 'seri' }, solution, fixed ? { fixed } : {}),
});
const paralel = (parts: CircuitPart[], solution: Wire[], fixed?: Wire[]) => ({
  say: PARALEL,
  task: build(parts, { type: 'paralel' }, solution, fixed ? { fixed } : {}),
});

const C_SERI: WireThing = { label: 'Seri', art: 'mini-seri' };
const C_PARALEL: WireThing = { label: 'Paralel', art: 'mini-paralel' };
const COMPARE = [
  { say: 'Baterainya sama. Rangkaian mana yang lampunya lebih terang?', task: pick([C_PARALEL, C_SERI, { label: 'Sama saja', art: 'lampu-sama' }]) },
  { say: 'Baterainya sama. Rangkaian mana yang lampunya lebih redup?', task: pick([C_SERI, C_PARALEL, { label: 'Sama saja', art: 'lampu-sama' }]) },
];

const seriPair = seri([...PAIR, bat()], PAIR_SERI);
const seriStack = seri([...STACK, bat(150, 210)], STACK_SERI);
const paralelStack = paralel([...STACK, bat(150, 210)], STACK_PARALEL);

const l6: Level[] = [
  level('l6', seriPair, paralelStack, COMPARE[0]!),
  level('l6', paralelStack, seriStack, COMPARE[1]!),
  level('l6', seriStack, paralel([...STACK, bat(150, 210)], STACK_PARALEL.slice(1, 3), [STACK_PARALEL[0]!, STACK_PARALEL[3]!]), COMPARE[1]!),
  level(
    'l6',
    paralel(
      [...STACK, bat(85, 210), on(sw('s1', 215, 210))],
      [
        ['bat.a', 'lb.a'],
        ['lb.a', 'la.a'],
        ['la.b', 'lb.b'],
        ['lb.b', 's1.b'],
      ],
      [['bat.b', 's1.a']],
    ),
    seriPair,
    COMPARE[0]!,
  ),
  level(
    'l6',
    seri(
      [...PAIR, bat(85), on(sw('s1', 215, 205))],
      [
        ['bat.a', 'la.a'],
        ['la.b', 'lb.a'],
        ['lb.b', 's1.b'],
      ],
      [['bat.b', 's1.a']],
    ),
    paralelStack,
    COMPARE[0]!,
  ),
  level('l6', paralel([...STACK, bat(150, 210, 2)], STACK_PARALEL), seri([...PAIR, bat(150, 205, 2)], PAIR_SERI), COMPARE[1]!),
];

/* ---------- l7 satu lampu dicopot ---------- */

const NET: Record<string, Circuit> = {
  seri2: row(1),
  seri3: {
    parts: [lamp('la', 50, 80), lamp('lb', 150, 80), lamp('lc', 250, 80), bat(150, 205, 2)],
    wires: [
      ['bat.a', 'la.a'],
      ['la.b', 'lb.a'],
      ['lb.b', 'lc.a'],
      ['lc.b', 'bat.b'],
    ],
  },
  par2: { parts: [...STACK, bat(150, 210)], wires: STACK_PARALEL },
  par3: {
    parts: [lamp('la', 150, 44), lamp('lb', 150, 102), lamp('lc', 150, 160), bat(150, 216)],
    wires: [
      ['bat.a', 'lc.a'],
      ['lc.a', 'lb.a'],
      ['lb.a', 'la.a'],
      ['la.b', 'lb.b'],
      ['lb.b', 'lc.b'],
      ['lc.b', 'bat.b'],
    ],
  },
  /** Lampu A di jalur utama, B dan C bercabang. */
  campur: {
    parts: [lamp('lb', 150, 50), lamp('lc', 150, 118), bat(80, 210, 2), lamp('la', 220, 210)],
    wires: [
      ['bat.a', 'lc.a'],
      ['lc.a', 'lb.a'],
      ['lb.b', 'lc.b'],
      ['lc.b', 'la.b'],
      ['la.a', 'bat.b'],
    ],
  },
};

const remove = (net: keyof typeof NET, id: 'la' | 'lb' | 'lc') => ({
  say: `Lampu ${id[1]!.toUpperCase()} mau dicopot. Apa yang terjadi pada lampu lainnya?`,
  task: { kind: 'copot', circuit: NET[net]!, remove: id } as WireTask,
});

const l7: Level[] = [
  level('l7', remove('seri2', 'la'), remove('par2', 'lb')),
  level('l7', remove('par2', 'la'), remove('seri3', 'lb')),
  level('l7', remove('seri2', 'lb'), remove('par3', 'lc')),
  level('l7', remove('par3', 'la'), remove('seri3', 'lc')),
  level('l7', remove('par2', 'lb'), remove('campur', 'la')),
  level('l7', remove('seri3', 'la'), remove('campur', 'lb')),
];

/* ---------- l8 baca diagram ---------- */

const SYMBOL_TEXT = 'Di diagram listrik, gambar ini lambang apa?';
const DIAGRAM_TEXT = 'Rakit rangkaian yang sama dengan diagramnya!';
const symbol = (cue: WireArt, ...choices: [string, string, string]) => ({ say: SYMBOL_TEXT, task: pick(choices, cue) });
const draw = (spec: DiagramSpec, parts: CircuitPart[], solution: Wire[], fixed?: Wire[]) => ({
  say: DIAGRAM_TEXT,
  task: build(parts, { type: 'diagram', spec }, solution, fixed ? { fixed } : {}),
});

const l8: Level[] = [
  level(
    'l8',
    symbol('sim-lampu', 'Lampu', 'Saklar', 'Baterai'),
    draw(
      { main: ['saklar'], branches: [['lampu']] },
      [lone(lamp('la', 150, 80)), bat(85), sw('s1', 215, 205)],
      [
        ['bat.a', 'la.a'],
        ['bat.b', 's1.a'],
        ['s1.b', 'la.b'],
      ],
    ),
  ),
  level('l8', symbol('sim-baterai', 'Baterai', 'Kabel', 'Lampu'), draw({ main: [], branches: [['lampu', 'lampu']] }, [...STACK, bat(150, 210)], STACK_SERI)),
  level('l8', symbol('sim-saklar', 'Saklar', 'Kabel', 'Kipas'), draw({ main: [], branches: [['lampu'], ['lampu']] }, [...STACK, bat(150, 210)], STACK_PARALEL)),
  level(
    'l8',
    symbol('sim-kipas', 'Motor kipas', 'Lampu', 'Saklar'),
    draw(
      { main: ['saklar'], branches: [['kipas', 'lampu']] },
      [lone(lamp('la', 88, 80)), fan(212, 80), bat(85), sw('s1', 215, 205)],
      [
        ['bat.a', 'la.a'],
        ['la.b', 'kp.a'],
        ['bat.b', 's1.a'],
        ['s1.b', 'kp.b'],
      ],
    ),
  ),
  level(
    'l8',
    symbol('sim-saklar', 'Saklar', 'Baterai', 'Lampu'),
    draw(
      { main: ['saklar'], branches: [['lampu'], ['lampu']] },
      [...STACK, bat(85, 210), sw('s1', 215, 210)],
      [
        ['bat.a', 'lb.a'],
        ['lb.a', 'la.a'],
        ['la.b', 'lb.b'],
        ['bat.b', 's1.a'],
        ['s1.b', 'lb.b'],
      ],
    ),
  ),
  level(
    'l8',
    symbol('sim-lampu', 'Lampu', 'Motor kipas', 'Kabel'),
    draw(
      { main: [], branches: [['lampu', 'saklar'], ['lampu']] },
      [lamp('la', 90, 56), sw('s1', 210, 56), lamp('lb', 150, 132), bat(150, 210)],
      [
        ['la.b', 's1.a'],
        ['la.a', 'lb.a'],
        ['s1.b', 'lb.b'],
      ],
      [
        ['lb.a', 'bat.a'],
        ['lb.b', 'bat.b'],
      ],
    ),
  ),
];

/* ---------- l9 misi: terangi rumah ---------- */

const HOUSE_TEXT = 'Terangi rumah ini! Satu lampu putus, yang lain harus tetap menyala.';
const SAVE_TEXT = 'Hemat listrik, yuk! Matikan lampu di ruangan yang kosong.';

/** Kabel tiap ruangan ke jalur kiri (`a`) dan kanan (`b`) baterai. */
const HOUSE_WIRES: Record<'la' | 'lb' | 'lc', Wire[]> = {
  la: [
    ['la.a', 'bat.a'],
    ['la.b', 'bat.b'],
  ],
  lb: [
    ['lb.a', 'bat.a'],
    ['lb.b', 'bat.b'],
  ],
  lc: [
    ['lc.a', 'bat.a'],
    ['lc.b', 'bat.b'],
  ],
};

function mission(names: [string, string, string], ready: ('la' | 'lb' | 'lc')[], rooms: [string, string?][]): Level {
  const parts = [lamp('la', 78, 72, names[0]), lamp('lb', 222, 72, names[1]), lamp('lc', 78, 188, names[2]), bat(222, 190)];
  const rest = (['la', 'lb', 'lc'] as const).filter((id) => !ready.includes(id));
  return level(
    'l9',
    {
      say: HOUSE_TEXT,
      task: build(
        parts,
        { type: 'paralel' },
        rest.flatMap((id) => HOUSE_WIRES[id]),
        { fixed: ready.flatMap((id) => HOUSE_WIRES[id]), house: true },
      ),
    },
    { say: SAVE_TEXT, task: { kind: 'hemat', rooms: rooms.map(([label, person]) => (person ? { label, person } : { label })) } },
  );
}

const l9: Level[] = [
  mission(['Kamar', 'Dapur', 'Teras'], ['lb'], [['Kamar', '👧'], ['Dapur'], ['Ruang makan'], ['Ruang tamu', '👨'], ['Gudang'], ['Teras', '👵']]),
  mission(['Dapur', 'Kamar', 'Garasi'], ['lb'], [['Dapur', '👩'], ['Kamar'], ['Garasi'], ['Ruang tamu'], ['Ruang makan', '👦'], ['Kamar mandi']]),
  mission(['Ruang tamu', 'Teras', 'Kamar'], ['lc'], [['Ruang tamu', '👴'], ['Teras'], ['Kamar', '👧'], ['Dapur', '👩'], ['Gudang'], ['Ruang makan', '👦']]),
  mission(['Kamar', 'Ruang tamu', 'Gudang'], [], [['Kamar'], ['Ruang tamu', '👨'], ['Gudang'], ['Dapur', '👵'], ['Kamar mandi'], ['Teras', '👦']]),
  mission(['Teras', 'Dapur', 'Ruang tamu'], ['lb'], [['Teras'], ['Dapur'], ['Ruang tamu', '👧'], ['Kamar', '👴'], ['Ruang makan'], ['Garasi']]),
  mission(['Garasi', 'Kamar', 'Dapur'], ['lc'], [['Garasi', '👨'], ['Kamar', '👦'], ['Dapur'], ['Ruang tamu'], ['Ruang makan', '👩'], ['Gudang']]),
];

const config: GameConfig<'wire-lab'> = {
  id: 'bengkel-listrik',
  group: 'sd3',
  title: 'Bengkel Listrik',
  emoji: '💡',
  template: 'wire-lab',
  project: { title: 'Rumah Terang' },
  hints: true,
  levels: [l1, l2, l3, l4, l5, l6, l7, l8, l9],
};

export default config;
