import type { GameConfig, GameLevel } from '@/engine/core/types';
import {
  allPicks,
  cardText,
  gateLines,
  parseRule,
  parseVisitor,
  passes,
  THINGS,
  wanted,
  type CardId,
  type Gate,
  type GateStep,
} from '@/engine/core/gate';

/**
 * "Gerbang Logika" (SD Kelas 5 & 6, 2026-12-31): DAN, ATAU, BUKAN. Anak mengatur
 * pintu museum, lalu pengunjungnya lewat satu per satu. `draft`, bukan gratis.
 *
 * SLOT (urutan tetap, 6 varian per slot; disetujui pemilik 2026-12-31):
 *   l1 satu syarat                    l6 aturan rusak: cari buktinya, perbaiki
 *   l2 DAN                            l7 tabel kebenaran
 *   l3 ATAU (punya dua-duanya boleh)  l8 dua gerbang bertingkat (Tantangan)
 *   l4 BUKAN                          l9 MISI BESAR: tiga pintu museum
 *   l5 cari aturan dari catatan kemarin
 *
 * Papan l2–l4 SENGAJA tidak memakai kata "dan"/"atau"/"bukan": kalau ditulis,
 * kartunya tinggal dicocokkan. Di l6 kata "dan" malah berarti ATAU.
 *
 * Pengunjung tiap soal dipilih supaya memuat semua kombinasi dan SEMUA aturan
 * keliru ketahuan. Mengubah pilihan kartunya berarti memeriksa ulang daftar
 * itu (`scripts/check-gate-levels.mjs`).
 */

const MAX_LINE = 70;
/** Peluang menebak asal paling besar, dihitung per level. */
const MAX_LUCK = 0.12;

const bad = (where: string, msg: string): never => {
  throw new Error(`gerbang-logika ${where}: ${msg}`);
};

function checkPeople(step: GateStep) {
  const where = step.goal;
  const people = step.people.map(parseVisitor);
  if (new Set(people.map((p) => THINGS.filter((t) => p.includes(t)).join())).size !== people.length) bad(where, 'pengunjung kembar');
  if (people.length < 4 || people.length > 8) bad(where, `${people.length} pengunjung`);
  if (people.some((p) => p.length > 3)) bad(where, 'lebih dari tiga barang');
  const inside = wanted(step).filter(Boolean).length;
  if (inside === 0 || inside === people.length) bad(where, 'pintunya selalu terbuka / tertutup');
  return step;
}

const plain = (kind: 'mark' | 'table') => (goal: string, people: string[], say?: string): GateStep =>
  checkPeople({ kind, goal, people, gates: parseRule(goal), slots: [], solution: [], ...(say ? { say } : {}) });
/** Aturannya jadi, anak memilih siapa yang boleh masuk. */
const mark = plain('mark');
/** Aturannya jadi, anak mengisi tabel buka/tutup. */
const table = plain('table');

/** Anak memasang aturannya sendiri. `cards` = pilihan untuk tiap kotak syarat. */
function rule(
  goal: string,
  cards: string,
  people: string[],
  more: { say?: string; show?: 'log' | 'table'; given?: string } = {},
): GateStep {
  const options = cards.split(' ');
  const slots: CardId[][] = [];
  const blank = (set: CardId[]) => ({ slot: slots.push(set) - 1 });
  const ops: CardId[] = ['dan', 'atau'];
  const blanked = (g: Gate): Gate => ({
    a: g.a === 'lolos' ? g.a : blank(options),
    ...(g.op ? { op: blank(ops), b: blank(options) } : {}),
  });
  /** Isi kotak-kotaknya, dibaca dari tulisan aturannya. */
  const fill = (text: string) => parseRule(text).flatMap((g) => [g.a, g.op, g.b].filter((c): c is CardId => typeof c === 'string' && c !== 'lolos'));

  const step = checkPeople({
    kind: 'build',
    goal,
    people,
    gates: parseRule(goal).map(blanked),
    slots,
    solution: fill(goal),
    ...(more.say ? { say: more.say } : {}),
    ...(more.show ? { show: more.show } : {}),
    ...(more.given ? { given: fill(more.given) } : {}),
  });
  if (new Set(options.map(cardText)).size !== options.length || options.length > 4) bad(goal, `kartu: ${options}`);
  if (!passes(step, step.solution)) bad(goal, 'jawaban contoh gagal');
  if (step.given && passes(step, step.given)) bad(goal, 'aturan yang harus diperbaiki sudah benar');
  return step;
}

/** Peluang menyelesaikan satu langkah dengan menebak. */
function luck(step: GateStep): number {
  if (step.kind !== 'build') return 0.5 ** step.people.length;
  const all = allPicks(step);
  return all.filter((p) => passes(step, p)).length / all.length;
}

let count = 0;
function level(id: string, narration: string, stamp: [string, string], steps: GateStep[], challenge?: boolean): GameLevel<'logic-gate'> {
  for (const text of [narration, ...steps.flatMap((s) => [s.say ?? '', ...gateLines(s)])]) {
    if (/\d/.test(text)) bad(id, `narasi memuat angka: "${text}"`);
    if (text.length > MAX_LINE) bad(id, `narasi ${text.length} karakter: "${text}"`);
  }
  if (['l2', 'l3', 'l4'].includes(id)) {
    for (const s of steps) {
      const board = s.say ?? narration;
      if (s.kind === 'build' && /\b(dan|atau|bukan)\b/i.test(board)) bad(id, `papannya membocorkan kartu: "${board}"`);
    }
  }
  const chance = steps.reduce((p, s) => p * luck(s), 1);
  if (chance > MAX_LUCK) bad(id, `peluang tebak ${(chance * 100).toFixed(0)}%`);
  count += 1;
  return { id, narration, stamp: { emoji: stamp[0], label: stamp[1] }, data: { steps, ...(challenge ? { challenge } : {}) } };
}

const CHECK = 'Baca aturan pintunya, lalu sentuh semua yang boleh masuk!';
const LOG = 'Ini catatan pintu kemarin. Cari aturan yang dipakai!';
const TABLE = 'Lengkapi tabelnya: kapan pintunya terbuka?';
const MATCH = 'Sekarang cari aturan yang hasilnya sama dengan tabel ini!';
const TWO = 'Gerbang kedua memakai hasil gerbang pertama. Siapa boleh masuk?';

const ONE: [string, string] = ['🖼️', 'Lukisan'];
const BOTH: [string, string] = ['⛏️', 'Tambang'];
const EITHER: [string, string] = ['📚', 'Ruang baca'];
const NOT: [string, string] = ['🏺', 'Tembikar'];
const CLUE: [string, string] = ['🔍', 'Arsip'];
const FIX: [string, string] = ['🔧', 'Bengkel'];
const GRID: [string, string] = ['📋', 'Ruang data'];
const TIER: [string, string] = ['🔭', 'Menara'];
const MISSION: [string, string] = ['🏆', 'Juara'];

const config: GameConfig<'logic-gate'> = {
  id: 'gerbang-logika',
  group: 'sd3',
  title: 'Gerbang Logika',
  emoji: '🚪',
  template: 'logic-gate',
  project: { title: 'Museum Kita' },
  hints: true,
  levels: [
    [
      level('l1', CHECK, ONE, [
        mark('gelang', ['-', 'gelang helm', 'kamera', 'tiket makanan', 'tiket', 'tiket gelang kamera']),
        rule('tiket', 'tiket helm kamera gelang', ['tiket tas makanan', 'helm tas', 'tiket kamera', 'tiket gelang', '-', 'tas'], { say: 'Pameran lukisan: yang boleh masuk hanya pemilik tiket.' }),
      ]),
      level('l1', CHECK, ONE, [
        mark('tiket', ['tiket gelang kamera', 'anggota', 'tiket makanan', 'tiket anggota kamera', 'tiket', 'kamera']),
        rule('anggota', 'anggota tiket gelang senter', ['anggota gelang kamera', 'senter makanan', 'anggota gelang', 'anggota makanan', '-', 'tiket gelang'], { say: 'Ruang baca: yang boleh masuk hanya pemilik kartu anggota.' }),
      ]),
      level('l1', CHECK, ONE, [
        mark('senter', ['anggota senter', 'anggota', 'helm', 'helm senter', 'gelang helm senter', 'gelang helm']),
        rule('gelang', 'gelang tiket anggota helm', ['gelang helm tas', 'anggota gelang', 'payung', '-', 'anggota', 'gelang'], { say: 'Taman dalam: yang boleh masuk hanya pemakai gelang.' }),
      ]),
      level('l1', CHECK, ONE, [
        mark('anggota', ['-', 'anggota gelang kamera', 'anggota makanan', 'anggota kamera', 'gelang senter', 'anggota senter makanan']),
        rule('helm', 'helm gelang senter tiket', ['makanan', 'senter makanan', 'tiket helm kamera', 'helm senter makanan', 'gelang makanan', 'tiket helm senter'], { say: 'Ruang tambang: yang boleh masuk hanya pembawa helm.' }),
      ]),
      level('l1', CHECK, ONE, [
        mark('kamera', ['kamera payung', 'tiket anggota', 'kamera', 'senter payung', 'senter kamera payung', 'senter']),
        rule('senter', 'senter helm kamera anggota', ['tiket helm', '-', 'anggota senter payung', 'anggota', 'kamera payung', 'senter'], { say: 'Gua buatan: yang boleh masuk hanya pembawa senter.' }),
      ]),
      level('l1', CHECK, ONE, [
        mark('helm', ['anggota tas', 'helm senter', '-', 'helm', 'anggota helm kamera', 'gelang senter']),
        rule('kamera', 'kamera senter tiket gelang', ['tiket kamera', 'tiket', 'tas', 'senter kamera', 'tiket anggota kamera', 'gelang tas'], { say: 'Lomba foto: yang boleh masuk hanya pembawa kamera.' }),
      ]),
    ],
    [
      level('l2', 'Tiket saja belum cukup. Pengunjung juga wajib memakai gelang.', BOTH, [
        rule('tiket dan gelang', 'tiket gelang kamera tas', ['tiket gelang', 'gelang kamera tas', 'tiket', 'gelang kamera', 'tiket gelang tas', '-']),
      ]),
      level('l2', 'Ruang tambang gelap. Helm wajib, senter juga wajib.', BOTH, [
        rule('helm dan senter', 'helm senter tiket makanan', ['helm senter makanan', 'helm senter', 'tiket helm makanan', 'helm makanan', 'senter', 'tiket makanan']),
      ]),
      level('l2', 'Malam khusus: kartu anggota wajib, tiketnya juga wajib.', BOTH, [
        rule('tiket dan anggota', 'tiket anggota kamera helm', ['anggota helm', 'anggota helm kamera', 'tiket helm', '-', 'tiket anggota helm', 'tiket anggota kamera']),
      ]),
      level('l2', 'Lomba foto: kamera wajib dibawa, tiketnya juga wajib.', BOTH, [
        rule('kamera dan tiket', 'kamera tiket senter tas', ['kamera', '-', 'tiket kamera tas', 'tiket tas', 'tiket senter tas', 'tiket senter kamera']),
      ]),
      level('l2', 'Kartu anggota saja belum cukup. Gelang juga wajib.', BOTH, [
        rule('anggota dan gelang', 'anggota gelang tiket payung', ['gelang', 'anggota gelang payung', 'anggota', '-', 'tiket anggota payung', 'tiket anggota gelang']),
      ]),
      level('l2', 'Naik menara: tiket saja belum cukup, helm juga wajib.', BOTH, [
        rule('helm dan tiket', 'helm tiket gelang senter', ['tiket helm senter', 'tiket', 'gelang helm', 'tiket helm', 'gelang', 'tiket gelang senter']),
      ]),
    ],
    [
      level('l3', CHECK, EITHER, [
        mark('helm atau senter', ['anggota', 'tiket anggota senter', 'tiket senter', 'tiket anggota helm', 'tiket anggota', 'tiket helm senter']),
        rule('tiket atau anggota', 'tiket anggota gelang kamera', ['anggota kamera', 'tiket', '-', 'gelang kamera', 'tiket anggota kamera', 'tiket gelang kamera'], { say: 'Yang punya tiket boleh masuk. Pemilik kartu anggota juga boleh.' }),
      ]),
      level('l3', CHECK, EITHER, [
        mark('tiket atau kamera', ['-', 'tiket gelang helm', 'tiket helm kamera', 'helm', 'gelang helm kamera', 'tiket']),
        rule('gelang atau tiket', 'gelang tiket helm tas', ['tiket', 'gelang', 'helm tas', 'tas', 'gelang tas', 'tiket gelang tas'], { say: 'Pemakai gelang boleh masuk. Pemilik tiket juga boleh.' }),
      ]),
      level('l3', CHECK, EITHER, [
        mark('anggota atau gelang', ['anggota gelang helm', 'gelang senter', 'anggota', 'anggota gelang', 'senter', '-']),
        rule('senter atau helm', 'senter helm tiket kamera', ['tiket kamera', '-', 'tiket helm senter', 'tiket helm', 'helm senter', 'senter'], { say: 'Pembawa senter boleh masuk. Pembawa helm juga boleh.' }),
      ]),
      level('l3', CHECK, EITHER, [
        mark('tiket atau gelang', ['anggota kamera', 'tiket', 'tiket gelang kamera', 'anggota gelang kamera', 'tiket anggota kamera', '-']),
        rule('kamera atau anggota', 'kamera anggota senter payung', ['anggota kamera payung', 'kamera', 'anggota payung', 'kamera payung', 'payung', '-'], { say: 'Pembawa kamera boleh masuk. Pemilik kartu anggota juga boleh.' }),
      ]),
      level('l3', CHECK, EITHER, [
        mark('kamera atau helm', ['helm kamera', 'anggota gelang helm', '-', 'anggota gelang kamera', 'anggota gelang', 'kamera']),
        rule('gelang atau anggota', 'gelang anggota tiket makanan', ['tiket gelang makanan', 'gelang', 'tiket makanan', '-', 'anggota gelang makanan', 'tiket anggota'], { say: 'Pemakai gelang boleh masuk. Pemilik kartu anggota juga boleh.' }),
      ]),
      level('l3', CHECK, EITHER, [
        mark('gelang atau senter', ['senter', 'tiket gelang helm', 'tiket helm', 'gelang helm senter', '-', 'tiket helm senter']),
        rule('tiket atau helm', 'tiket helm anggota kamera', ['anggota kamera', 'anggota helm kamera', 'tiket', 'tiket anggota helm', '-', 'helm'], { say: 'Yang punya tiket boleh masuk. Pembawa helm juga boleh.' }),
      ]),
    ],
    [
      level('l4', CHECK, NOT, [
        mark('!makanan', ['tiket makanan', 'tiket tas makanan', 'tiket makanan payung', 'tas payung', 'tiket payung', 'makanan']),
        rule('!payung', 'payung !payung tas !tas', ['tiket tas', 'tiket tas payung', 'tiket payung', 'tas payung', 'tas', '-'], { say: 'Lantainya licin. Payung basah harus ditinggal di luar.' }),
      ]),
      level('l4', CHECK, NOT, [
        mark('!tas', ['tiket', 'tiket tas', '-', 'tiket kamera', 'tas', 'kamera tas']),
        rule('!kamera', 'kamera !kamera payung !payung', ['tiket kamera', 'payung', 'kamera', 'kamera payung', 'tiket payung', '-'], { say: 'Lukisannya tua. Kamera tidak boleh masuk.' }),
      ]),
      level('l4', CHECK, NOT, [
        mark('!kamera', ['tiket kamera', 'tiket makanan', 'kamera', 'makanan', 'tiket kamera makanan', '-']),
        rule('!makanan', 'makanan !makanan kamera !kamera', ['tiket', 'makanan', 'tiket makanan', '-', 'tiket kamera', 'kamera makanan'], { say: 'Banyak semut! Makanan tidak boleh masuk.' }),
      ]),
      level('l4', CHECK, NOT, [
        mark('!payung', ['tiket payung', 'tiket', 'tiket makanan', 'tas makanan', 'payung', 'tas makanan payung']),
        rule('!tas', 'tas !tas makanan !makanan', ['tiket tas', '-', 'tas', 'tiket tas makanan', 'tiket', 'tiket makanan'], { say: 'Ruangannya sempit. Tas besar harus ditinggal di luar.' }),
      ]),
      level('l4', CHECK, NOT, [
        mark('!makanan', ['senter kamera makanan', 'tiket senter makanan', 'tiket makanan', 'tiket senter', 'kamera makanan', '-']),
        rule('!senter', 'senter !senter kamera !kamera', ['tiket kamera', '-', 'kamera', 'tiket senter kamera', 'senter', 'tiket senter'], { say: 'Ruang bintang harus gelap. Senter tidak boleh masuk.' }),
      ]),
      level('l4', CHECK, NOT, [
        mark('!tas', ['tiket tas', 'tiket', 'tas', 'tiket helm tas', 'helm tas', 'helm']),
        rule('!helm', 'helm !helm tas !tas', ['tiket helm', '-', 'helm', 'tiket helm tas', 'tiket tas', 'tiket'], { say: 'Ruang topi kuno: helm harus ditinggal di luar.' }),
      ]),
    ],
    [
      level('l5', LOG, CLUE, [
        rule('tiket dan !makanan', 'tiket !tiket makanan !makanan', ['tiket anggota', 'tiket', 'anggota makanan', '-', 'tiket makanan', 'makanan'], { show: 'log' }),
      ]),
      level('l5', LOG, CLUE, [
        rule('anggota atau !tas', 'anggota !anggota tas !tas', ['anggota tas', '-', 'tiket tas', 'tas', 'anggota', 'tiket anggota'], { show: 'log' }),
      ]),
      level('l5', LOG, CLUE, [
        rule('!payung dan !makanan', 'payung !payung makanan !makanan', ['gelang payung', 'makanan payung', 'gelang makanan', 'gelang', 'gelang makanan payung', '-'], { show: 'log' }),
      ]),
      level('l5', LOG, CLUE, [
        rule('helm dan !tas', 'helm !helm tas !tas', ['tas', '-', 'senter tas', 'helm senter tas', 'helm', 'helm senter'], { show: 'log' }),
      ]),
      level('l5', LOG, CLUE, [
        rule('gelang atau !kamera', 'gelang !gelang kamera !kamera', ['kamera', '-', 'tiket kamera', 'tiket', 'gelang', 'tiket gelang kamera'], { show: 'log' }),
      ]),
      level('l5', LOG, CLUE, [
        rule('!senter dan !kamera', 'senter !senter kamera !kamera', ['anggota kamera', 'anggota senter', '-', 'senter kamera', 'anggota', 'anggota senter kamera'], { show: 'log' }),
      ]),
    ],
    [
      level('l6', 'Pemilik tiket boleh masuk, dan pemilik kartu anggota juga boleh.', FIX, [
        rule('tiket atau anggota', 'tiket anggota gelang kamera', ['gelang', 'anggota gelang', 'tiket gelang', 'anggota', 'tiket anggota kamera', 'kamera'], { given: 'tiket dan anggota' }),
      ]),
      level('l6', 'Pemakai gelang boleh masuk, dan pemilik tiket juga boleh.', FIX, [
        rule('gelang atau tiket', 'gelang tiket helm senter', ['tiket gelang senter', 'senter', 'tiket gelang helm', 'gelang helm senter', 'tiket helm', 'helm'], { given: 'gelang dan tiket' }),
      ]),
      level('l6', 'Dilarang membawa makanan atau tas besar.', FIX, [
        rule('!makanan dan !tas', 'makanan !makanan tas !tas', ['tiket gelang tas', 'tas makanan', 'gelang', 'tiket gelang makanan', 'tiket gelang', 'makanan'], { given: '!makanan atau !tas' }),
      ]),
      level('l6', 'Dilarang membawa payung basah atau kamera.', FIX, [
        rule('!payung dan !kamera', 'payung !payung kamera !kamera', ['kamera', 'gelang', 'tiket gelang', 'tiket gelang payung', 'tiket kamera payung', 'tiket payung'], { given: '!payung atau !kamera' }),
      ]),
      level('l6', 'Masuk gua: helm wajib, senter juga wajib.', FIX, [
        rule('helm dan senter', 'helm senter tiket kamera', ['senter', 'tiket helm senter', '-', 'tiket helm kamera', 'senter kamera', 'helm senter kamera'], { given: 'helm atau senter' }),
      ]),
      level('l6', 'Harus punya tiket, tapi makanan tidak boleh masuk.', FIX, [
        rule('tiket dan !makanan', 'tiket !tiket makanan !makanan', ['tiket', 'tiket helm makanan', 'tiket gelang makanan', '-', 'tiket gelang helm', 'makanan'], { given: 'tiket dan makanan' }),
      ]),
    ],
    [
      level('l7', TABLE, GRID, [
        table('tiket dan helm', ['-', 'helm', 'tiket', 'tiket helm']),
        rule('gelang atau !tas', 'gelang !gelang tas !tas', ['-', 'tas', 'gelang', 'gelang tas'], { say: MATCH, show: 'table' }),
      ]),
      level('l7', TABLE, GRID, [
        table('anggota atau gelang', ['-', 'gelang', 'anggota', 'anggota gelang']),
        rule('tiket dan !makanan', 'tiket !tiket makanan !makanan', ['-', 'makanan', 'tiket', 'tiket makanan'], { say: MATCH, show: 'table' }),
      ]),
      level('l7', TABLE, GRID, [
        table('tiket dan !payung', ['-', 'payung', 'tiket', 'tiket payung']),
        rule('helm atau senter', 'helm !helm senter !senter', ['-', 'senter', 'helm', 'helm senter'], { say: MATCH, show: 'table' }),
      ]),
      level('l7', TABLE, GRID, [
        table('kamera atau !tas', ['-', 'tas', 'kamera', 'kamera tas']),
        rule('!makanan dan !payung', 'makanan !makanan payung !payung', ['-', 'payung', 'makanan', 'makanan payung'], { say: MATCH, show: 'table' }),
      ]),
      level('l7', TABLE, GRID, [
        table('!senter dan !kamera', ['-', 'kamera', 'senter', 'senter kamera']),
        rule('tiket atau anggota', 'tiket !tiket anggota !anggota', ['-', 'anggota', 'tiket', 'tiket anggota'], { say: MATCH, show: 'table' }),
      ]),
      level('l7', TABLE, GRID, [
        table('gelang atau !makanan', ['-', 'makanan', 'gelang', 'gelang makanan']),
        rule('helm dan senter', 'helm !helm senter !senter', ['-', 'senter', 'helm', 'helm senter'], { say: MATCH, show: 'table' }),
      ]),
    ],
    [
      level('l8', TWO, TIER, [
        mark('(helm dan senter) atau anggota', ['helm senter', 'helm', 'anggota helm', 'anggota senter', 'senter', 'anggota', 'anggota helm senter', '-']),
        rule('(tiket atau anggota) dan gelang', 'tiket anggota gelang', ['tiket anggota gelang', 'gelang', '-', 'anggota', 'tiket', 'anggota gelang', 'tiket gelang', 'tiket anggota'], { say: 'Gelang wajib. Selain itu, tunjukkan tiket atau kartu anggota.' }),
      ], true),
      level('l8', TWO, TIER, [
        mark('(tiket atau gelang) dan helm', ['gelang', '-', 'tiket gelang helm', 'helm', 'gelang helm', 'tiket', 'tiket gelang', 'tiket helm']),
        rule('(tiket dan helm) atau anggota', 'tiket helm anggota', ['anggota', 'tiket anggota helm', 'anggota helm', 'tiket', 'helm', 'tiket helm', '-', 'tiket anggota'], { say: 'Anggota bebas masuk. Yang lain wajib membawa tiket dan helm.' }),
      ], true),
      level('l8', TWO, TIER, [
        mark('(tiket dan gelang) atau kamera', ['gelang', 'tiket gelang', 'gelang kamera', 'kamera', 'tiket', 'tiket kamera', 'tiket gelang kamera', '-']),
        rule('(helm atau senter) dan tiket', 'helm senter tiket', ['senter', '-', 'tiket helm', 'tiket helm senter', 'helm senter', 'tiket', 'helm', 'tiket senter'], { say: 'Tiket wajib. Selain itu, bawa helm atau senter.' }),
      ], true),
      level('l8', TWO, TIER, [
        mark('(tiket atau anggota) dan !tas', ['tas', 'tiket tas', '-', 'tiket anggota', 'anggota tas', 'anggota', 'tiket anggota tas', 'tiket']),
        rule('(kamera dan tiket) atau gelang', 'kamera tiket gelang', ['gelang', 'tiket kamera', 'kamera', '-', 'gelang kamera', 'tiket gelang kamera', 'tiket', 'tiket gelang'], { say: 'Pemakai gelang bebas masuk. Yang lain wajib membawa kamera dan tiket.' }),
      ], true),
      level('l8', TWO, TIER, [
        mark('(anggota dan senter) atau tiket', ['senter', 'tiket senter', 'tiket', 'anggota', '-', 'tiket anggota', 'anggota senter', 'tiket anggota senter']),
        rule('(gelang atau tiket) dan !makanan', 'gelang tiket makanan !makanan', ['tiket gelang makanan', '-', 'tiket', 'gelang', 'makanan', 'tiket makanan', 'gelang makanan', 'tiket gelang'], { say: 'Makanan dilarang. Selain itu, tunjukkan gelang atau tiket.' }),
      ], true),
      level('l8', TWO, TIER, [
        mark('(gelang atau anggota) dan senter', ['gelang', 'anggota', 'anggota gelang', 'gelang senter', 'senter', 'anggota senter', '-', 'anggota gelang senter']),
        rule('(helm dan gelang) atau !tas', 'helm gelang tas !tas', ['gelang helm tas', 'gelang tas', 'gelang helm', 'helm tas', 'gelang', 'helm', '-', 'tas'], { say: 'Tanpa tas besar: bebas masuk. Yang lain wajib bawa helm dan gelang.' }),
      ], true),
    ],
    [
      level('l9', 'Lobi: pemilik tiket boleh masuk, pemilik kartu anggota juga boleh.', MISSION, [
        rule('tiket atau anggota', 'tiket anggota kamera tas', ['tiket anggota', 'tiket', 'tiket anggota tas', 'tas', 'anggota', 'kamera tas']),
        rule('gelang dan !makanan', 'gelang !gelang makanan !makanan', ['tiket helm', 'gelang', 'tiket gelang makanan', 'helm makanan', 'tiket gelang helm', 'helm'], { say: 'Ruang pameran: gelang wajib, makanan dilarang.' }),
        rule('(helm atau senter) dan anggota', 'helm senter anggota', ['helm', 'senter', 'anggota', 'anggota senter', 'anggota helm senter', '-', 'anggota helm', 'helm senter'], { say: 'Ruang harta: kartu anggota wajib, ditambah helm atau senter.' }),
      ]),
      level('l9', 'Lobi: tiket wajib, gelang juga wajib.', MISSION, [
        rule('tiket dan gelang', 'tiket gelang helm kamera', ['gelang helm', 'tiket helm kamera', 'helm', 'gelang', 'tiket gelang helm', 'tiket gelang kamera']),
        rule('anggota atau !tas', 'anggota !anggota tas !tas', ['anggota gelang tas', 'tiket', 'anggota tas', 'tiket gelang tas', 'gelang tas', 'tiket anggota gelang'], { say: 'Ruang pameran: tas besar dilarang, kecuali untuk anggota.' }),
        rule('(tiket dan senter) atau helm', 'tiket senter helm', ['-', 'helm senter', 'tiket helm', 'tiket helm senter', 'tiket senter', 'tiket', 'helm', 'senter'], { say: 'Ruang harta: pembawa helm bebas. Yang lain wajib tiket dan senter.' }),
      ]),
      level('l9', 'Lobi: pemakai gelang boleh masuk, pembawa kamera juga boleh.', MISSION, [
        rule('gelang atau kamera', 'gelang kamera tiket payung', ['tiket kamera payung', 'tiket gelang kamera', 'tiket kamera', '-', 'tiket payung', 'tiket gelang']),
        rule('!payung dan !makanan', 'payung !payung makanan !makanan', ['tiket gelang', 'tiket gelang payung', 'tiket makanan payung', 'makanan payung', 'gelang makanan', 'gelang'], { say: 'Ruang pameran: payung basah dan makanan dilarang.' }),
        rule('(tiket atau gelang) dan senter', 'tiket gelang senter', ['gelang senter', 'tiket senter', 'tiket', 'gelang', 'senter', 'tiket gelang', '-', 'tiket gelang senter'], { say: 'Ruang harta: senter wajib, ditambah tiket atau gelang.' }),
      ]),
      level('l9', 'Lobi: kartu anggota wajib, tiket juga wajib.', MISSION, [
        rule('anggota dan tiket', 'anggota tiket gelang senter', ['anggota senter', 'tiket anggota senter', 'gelang senter', 'tiket', 'anggota gelang', 'tiket anggota']),
        rule('tiket atau !kamera', 'tiket !tiket kamera !kamera', ['gelang', 'gelang helm kamera', 'helm', 'tiket gelang helm', 'tiket gelang kamera', 'kamera'], { say: 'Ruang pameran: kamera dilarang, kecuali untuk pemilik tiket.' }),
        rule('(helm dan gelang) atau anggota', 'helm gelang anggota', ['anggota gelang', '-', 'gelang', 'gelang helm', 'anggota gelang helm', 'anggota helm', 'anggota', 'helm'], { say: 'Ruang harta: anggota bebas masuk. Yang lain wajib helm dan gelang.' }),
      ]),
      level('l9', 'Lobi: pembawa helm boleh masuk, pemilik tiket juga boleh.', MISSION, [
        rule('helm atau tiket', 'helm tiket kamera makanan', ['-', 'kamera makanan', 'tiket makanan', 'helm makanan', 'tiket helm makanan', 'helm kamera']),
        rule('anggota dan !payung', 'anggota !anggota payung !payung', ['anggota', 'tiket anggota', 'tiket', 'payung', 'gelang', 'tiket anggota payung'], { say: 'Ruang pameran: kartu anggota wajib, payung basah dilarang.' }),
        rule('(kamera atau tiket) dan gelang', 'kamera tiket gelang', ['gelang kamera', '-', 'tiket kamera', 'kamera', 'tiket gelang kamera', 'tiket gelang', 'gelang', 'tiket'], { say: 'Ruang harta: gelang wajib, ditambah kamera atau tiket.' }),
      ]),
      level('l9', 'Lobi: gelang wajib, kartu anggota juga wajib.', MISSION, [
        rule('gelang dan anggota', 'gelang anggota tiket tas', ['anggota', 'tiket anggota gelang', 'tiket gelang tas', 'tiket tas', 'anggota gelang', 'gelang']),
        rule('gelang atau !makanan', 'gelang !gelang makanan !makanan', ['helm', 'makanan', 'helm makanan', 'tiket gelang', 'gelang helm', 'gelang makanan'], { say: 'Ruang pameran: makanan dilarang, kecuali untuk pemakai gelang.' }),
        rule('(kamera dan senter) atau tiket', 'kamera senter tiket', ['tiket senter', '-', 'senter', 'tiket senter kamera', 'tiket kamera', 'kamera', 'tiket', 'senter kamera'], { say: 'Ruang harta: pemilik tiket bebas. Yang lain wajib kamera dan senter.' }),
      ]),
    ],
  ],
};

if (count !== 54) throw new Error(`gerbang-logika: ${count} varian, harusnya 54`);

export default config;
