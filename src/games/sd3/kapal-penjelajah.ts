import type { GameConfig, GameLevel, LevelStamp } from '@/engine/core/types';
import {
  FLOOR,
  STEP_M,
  TOP,
  deepFirst,
  gapAnswer,
  inside,
  letter,
  mirrorPt,
  same,
  solutions,
  type Mirror,
  type Pt,
  type SeaGrid,
  type SeaMark,
  type SeaStep,
} from '@/engine/core/sea';
import { terbilang } from '@/games/numbers';

/**
 * "Kapal Penjelajah" (SD Kelas 5 & 6, `sd3`, Matematika): lokasi di peta
 * berpetak → titik koordinat → bilangan negatif (docs/rencana-game-sd-kelas-5-6.md
 * bagian 4 no. 4). Rancangan 9 slot disetujui pemilik 2026-12-31; dicocokkan
 * dengan dokumen resmi:
 * - CP Fase C (Keputusan BSKAP 046/H/KR/2025): "menentukan lokasi pada peta yang
 *   menggunakan sistem berpetak" = l1 & l2. Bilangan bulat dan bidang Kartesius
 *   baru disebut di Fase D, jadi l3–l9 PENGAYAAN;
 * - Inggris: Year 4 titik di kuadran pertama, Year 5–6 bilangan negatif, Year 6
 *   empat kuadran & pencerminan. California: 5.G.1–2, 6.NS.5, 6.NS.6, 6.NS.8.
 * - Singapura P1–P6 TIDAK memuat koordinat maupun bilangan negatif.
 *
 * SLOT (urutan TETAP, tanpa `sessionLevels`: sulitnya bertahap)
 *   l1 kirim kapal ke petak C4        l6 empat penjuru laut   (Tantangan)
 *   l2 tulis petak, lalu geser        l7 cermin pelabuhan     (Tantangan)
 *   l3 titik (3, 2), angka positif    l8 kemudi otomatis      (Tantangan)
 *   l4 menyelam & kait derek          l9 MISI: cermin → karang → peti
 *   l5 urutkan kedalaman, lalu jarak
 *
 * - Titik dibacakan "mendatar negatif tiga, tegak dua" (keputusan pemilik):
 *   "tiga koma dua" terdengar seperti desimal. Hanya titik PERTAMA l3 & l6 yang
 *   dibacakan; berikutnya anak membaca kartunya sendiri.
 * - Narasi TANPA digit dan dibangun dari datanya, tidak ditulis tangan.
 * - Tanpa arah mata angin: itu Kurir Kompas (`sd2`).
 */

type Level = GameLevel<'sea-chart'>;
type Step = SeaStep & { say: string };

const STAMP: Record<string, LevelStamp> = {
  l1: { emoji: '🗺️', label: 'Peta' },
  l2: { emoji: '📓', label: 'Buku log' },
  l3: { emoji: '📍', label: 'Titik temu' },
  l4: { emoji: '🌊', label: 'Selam' },
  l5: { emoji: '📏', label: 'Kedalaman' },
  l6: { emoji: '🧭', label: 'Empat laut' },
  l7: { emoji: '🪞', label: 'Cermin' },
  l8: { emoji: '🚢', label: 'Kemudi' },
  l9: { emoji: '💰', label: 'Harta' },
};

function fail(msg: string): never {
  throw new Error(`Kapal Penjelajah: ${msg}`);
}

function lvl(steps: Step[], challenge?: true): Level {
  const [first, ...rest] = steps;
  for (const s of steps) {
    if (/\d/.test(s.say)) fail(`narasi berangka "${s.say}"`);
    if (s.say.length > 70) fail(`narasi ${s.say.length} karakter "${s.say}"`);
  }
  const { say, ...step } = first!;
  return { id: '', narration: say, data: { steps: [step, ...rest], ...(challenge ? { challenge } : {}) } };
}

function slot(id: string, ...variants: Level[]): Level[] {
  if (variants.length !== 6) fail(`${id} harus 6 varian, ada ${variants.length}`);
  return variants.map((v) => ({ ...v, id, stamp: STAMP[id] }));
}

/* ---------- kata ---------- */

const signed = (n: number) => (n < 0 ? `negatif ${terbilang(-n)}` : terbilang(n));
const pointWords = ([x, y]: Pt) => `mendatar ${signed(x)}, tegak ${signed(y)}`;
const petakWords = ([x, y]: Pt) => `${letter(x)} ${terbilang(y)}`;
const moveWords = ([dx, dy]: Pt) =>
  `${terbilang(Math.abs(dx))} petak ke ${dx > 0 ? 'kanan' : 'kiri'}, ${terbilang(Math.abs(dy))} petak ke ${dy > 0 ? 'atas' : 'bawah'}`;
const axisWords: Record<Mirror, string> = { tegak: 'garis tegak', datar: 'garis mendatar' };

/** Titik bersoal: di dalam peta, dan kalau tertukar jadi titik lain. */
function check(grid: SeaGrid, p: Pt, where: string): Pt {
  if (!inside(grid, p)) fail(`${where}: ${p} di luar peta`);
  if (Math.abs(p[0]) === Math.abs(p[1])) fail(`${where}: ${p} tetap benar walau tertukar`);
  return p;
}

/* ---------- langkah ---------- */

function place(grid: SeaGrid, start: Pt, target: Pt, say: string, marks: SeaMark[] = []): Step {
  check(grid, target, 'place');
  if (same(start, target)) fail(`kapal sudah di ${target}`);
  // Benda di titik tujuan membocorkan jawabannya; di titik awal tertutup kapal.
  for (const m of marks) if (same(m.at, target) || same(m.at, start)) fail(`${m.id} menempati ${m.at}`);
  return { task: { kind: 'place', grid, start, target, marks }, say };
}

const read = (grid: SeaGrid, id: SeaMark['id'], at: Pt, say: string): Step => ({
  task: { kind: 'write', grid, target: check(grid, at, 'write'), marks: [{ id, at }] },
  say,
});

function shift(from: Pt, by: Pt): Step {
  if (by.some((d) => Math.abs(d) < 2)) fail(`geser ${by} terlalu pendek untuk salah hitung petak awal`);
  const target = check('petak', [from[0] + by[0], from[1] + by[1]], 'geser');
  return {
    task: { kind: 'write', grid: 'petak', target, marks: [{ id: 'pulau', at: from }], shift: { from, by } },
    say: `Dari pulau, ${moveWords(by)}. Petak mana?`,
  };
}

function twin(kind: 'place' | 'write', axis: Mirror, from: Pt, say: string, shows: 'pelampung' | 'kunci' = 'pelampung'): Step {
  check('empat', from, 'cermin');
  if (from.includes(0)) fail(`cermin ${from} ada di garisnya`);
  const base = { grid: 'empat' as const, target: mirrorPt(axis, from), marks: [{ id: 'pelampung' as const, at: from }], mirror: { axis, from, shows } };
  return { task: kind === 'place' ? { kind, start: [0, 0], ...base } : { kind, ...base }, say };
}

function route(turns: 1 | 2, start: Pt, goal: Pt, reefs: Pt[], say: string): Step {
  const task = { kind: 'route' as const, start, goal, reefs, turns };
  if (reefs.some((r) => same(r, start) || same(r, goal))) fail('karang menutup kapal atau tujuan');
  if (reefs.length > 10) fail(`${reefs.length} karang`);
  const one = solutions(task, 1);
  if (turns === 1 && one.length !== 1) fail(`rute ${start} → ${goal} punya ${one.length} titik belok`);
  if (turns === 2 && (one.length > 0 || solutions(task, 2).length === 0)) fail(`rute ${start} → ${goal} tidak butuh dua titik belok`);
  return { task, say };
}

const depth = (m: number, where: string) => {
  if (m > TOP || m < FLOOR || m % STEP_M !== 0) fail(`${where}: ${m} meter`);
  return m;
};

const submarine = (target: number): Step => {
  if (target > -20) fail(`selam ${target} sudah tertulis di skala`);
  return {
    task: { kind: 'dive', tool: 'selam', start: 0, target: depth(target, 'selam') },
    say: `Bawa kapal selam ke ${signed(target)} meter.`,
  };
};

function hook(start: number, by: number, chest?: true): Step {
  const target = depth(depth(start, 'kait') + by, 'kait');
  if (start * target >= 0) fail(`kait ${start} → ${target} tidak melewati nol`);
  return {
    task: { kind: 'dive', tool: 'kait', start, target, by, ...(chest ? { chest } : {}) },
    say: `Kait ada di ${signed(start)} meter. ${by < 0 ? 'Turunkan' : 'Naikkan'} ${terbilang(Math.abs(by))} meter.`,
  };
}

function order(...levels: number[]): Step {
  if (new Set(levels).size !== 3) fail(`urutan ${levels}`);
  // Jebakan: bilangan yang KELIHATANNYA terbesar tanpa tanda bukan yang teratas.
  const bySize = [...levels].sort((a, b) => Math.abs(b) - Math.abs(a));
  if (bySize[bySize.length - 1] === deepFirst(levels)[0]) fail(`urutan ${levels} tanpa jebakan`);
  return { task: { kind: 'order', levels }, say: 'Urutkan dari yang paling dalam.' };
}

function gap(top: number, bottom: number): Step {
  if (top <= 0 || bottom >= 0) fail(`jarak ${top} ke ${bottom} tidak melewati nol`);
  const task = { kind: 'gap' as const, top: depth(top, 'jarak'), bottom: depth(bottom, 'jarak'), choices: [] as number[] };
  const right = gapAnswer(task);
  // Dikurangi tanpa tanda · ikut menghitung garis awalnya.
  task.choices = [right, Math.abs(top + bottom), right + STEP_M];
  if (new Set(task.choices).size !== 3 || task.choices.includes(0)) fail(`jarak ${top} ke ${bottom}: kartu ${task.choices}`);
  return { task, say: 'Berapa meter jarak lampu ke peti?' };
}

/* ---------- level ---------- */

const petakTwo = (a: Pt, b: Pt, isle: Pt, tower: Pt): Level =>
  lvl([
    place('petak', [1, 1], a, `Kirim kapal ke petak ${petakWords(a)}.`, [{ id: 'pulau', at: isle }, { id: 'mercusuar', at: tower }]),
    place('petak', a, b, `Lanjut ke petak ${petakWords(b)}.`, [{ id: 'pulau', at: isle }, { id: 'mercusuar', at: tower }]),
  ]);

const petakLog = (from: Pt, by: Pt): Level => lvl([read('petak', 'pulau', from, 'Pulau ini ada di petak mana? Tulis di buku log.'), shift(from, by)]);

const points = (grid: 'satu' | 'empat', a: Pt, b: Pt, c: Pt): Level =>
  lvl(
    [
      place(grid, [0, 0], a, `Bawa kapal ke titik ${pointWords(a)}.`),
      place(grid, a, b, 'Sekarang bawa kapal ke titik di kartu.'),
      read(grid, 'pelampung', c, 'Pelampung itu ada di titik mana? Tulis!'),
    ],
    grid === 'empat' ? true : undefined,
  );

const twins = (axis: Mirror, a: Pt, b: Pt): Level => {
  const other: Mirror = axis === 'tegak' ? 'datar' : 'tegak';
  return lvl(
    [
      twin('place', axis, a, `Pasang pelampung kembar di seberang ${axisWords[axis]}.`),
      twin('write', other, b, `Tulis titik kembarannya di seberang ${axisWords[other]}.`),
    ],
    true,
  );
};

type Leg = [start: Pt, goal: Pt, reefs: Pt[]];
const pilot = (one: Leg, two: Leg): Level =>
  lvl([route(1, ...one, 'Tulis titik belok supaya kapal tidak kena karang.'), route(2, ...two, 'Yang ini perlu dua titik belok.')], true);

const mission = (axis: Mirror, buoy: Pt, leg: Leg, from: number, by: number): Level =>
  lvl([
    twin('place', axis, buoy, `Kunci peti ada di seberang ${axisWords[axis]} dari pelampung.`, 'kunci'),
    route(1, ...leg, 'Sekarang tulis titik belok menuju peti.'),
    hook(from, by, true),
  ]);

const config: GameConfig<'sea-chart'> = {
  id: 'kapal-penjelajah',
  group: 'sd3',
  title: 'Kapal Penjelajah',
  emoji: '🚢',
  template: 'sea-chart',
  hints: true,
  project: { title: 'Buku Log Penjelajah' },
  levels: [
    slot(
      'l1',
      petakTwo([3, 4], [5, 2], [2, 6], [6, 4]),
      petakTwo([2, 5], [6, 3], [4, 4], [5, 1]),
      petakTwo([4, 1], [2, 6], [5, 5], [2, 3]),
      petakTwo([5, 3], [1, 4], [3, 2], [6, 6]),
      petakTwo([6, 2], [3, 5], [1, 6], [4, 3]),
      petakTwo([2, 3], [4, 6], [6, 5], [4, 2]),
    ),
    slot(
      'l2',
      petakLog([2, 1], [3, 2]),
      petakLog([5, 2], [-3, 3]),
      petakLog([1, 5], [4, -3]),
      petakLog([6, 4], [-2, -3]),
      petakLog([3, 6], [3, -4]),
      petakLog([4, 2], [-3, 2]),
    ),
    slot(
      'l3',
      points('satu', [3, 2], [5, 1], [2, 4]),
      points('satu', [1, 4], [6, 2], [4, 0]),
      points('satu', [5, 3], [0, 4], [3, 6]),
      points('satu', [2, 5], [4, 1], [6, 3]),
      points('satu', [6, 1], [3, 5], [0, 2]),
      points('satu', [4, 6], [5, 0], [1, 3]),
    ),
    slot(
      'l4',
      lvl([submarine(-40), hook(20, -50)]),
      lvl([submarine(-50), hook(-30, 50)]),
      lvl([submarine(-30), hook(10, -50)]),
      lvl([submarine(-60), hook(-40, 60)]),
      lvl([submarine(-20), hook(30, -50)]),
      lvl([submarine(-40), hook(-20, 40)]),
    ),
    slot(
      'l5',
      lvl([order(-40, -15, 5), gap(20, -30)]),
      lvl([order(-25, -50, 10), gap(10, -40)]),
      lvl([order(-5, -35, -20), gap(30, -20)]),
      lvl([order(-55, -10, 20), gap(20, -50)]),
      lvl([order(-30, -45, 15), gap(10, -30)]),
      lvl([order(-10, -60, 0), gap(30, -50)]),
    ),
    slot(
      'l6',
      points('empat', [-3, 2], [2, -4], [-1, -3]),
      points('empat', [4, -1], [-2, 3], [-4, -2]),
      points('empat', [-2, -4], [-4, 1], [3, -2]),
      points('empat', [1, -3], [-3, -1], [-2, 4]),
      points('empat', [-4, 3], [3, -2], [-1, -4]),
      points('empat', [-1, -2], [-3, 0], [4, -3]),
    ),
    slot(
      'l7',
      twins('tegak', [-3, 2], [-2, -4]),
      twins('datar', [4, 3], [2, -1]),
      twins('tegak', [1, -4], [-4, 2]),
      twins('datar', [-2, -3], [-3, 4]),
      twins('tegak', [4, 1], [3, -2]),
      twins('datar', [-1, 2], [4, -3]),
    ),
    slot(
      'l8',
      pilot(
        [[3, -2], [-1, 4], [[-3, 0], [-2, 0], [-1, 0], [0, 3], [1, 3], [2, 3], [-2, 3], [-2, 4]]],
        [[0, 2], [-4, -3], [[-1, 0], [0, 0], [1, 0], [-2, 0], [-2, 1], [-2, 2], [1, 2], [2, 2], [-1, -2], [-1, -1]]],
      ),
      pilot(
        [[-3, -2], [4, 4], [[0, 3], [0, 4], [0, -3], [1, -3], [2, -3], [1, 3], [2, 3]]],
        [[-3, -3], [1, 3], [[2, 0], [3, 0], [-1, -3], [0, -3], [-3, 1], [-2, 1], [-2, 0]]],
      ),
      pilot(
        [[2, -4], [-2, 0], [[-2, 2], [-1, 2], [0, 0], [1, 0], [2, 0], [1, 3], [1, 4]]],
        [[-4, -2], [1, 3], [[2, -3], [3, -3], [1, 0], [1, 1], [-3, 2], [-3, 3], [-3, 4], [0, 3], [0, 4]]],
      ),
      pilot(
        [[-3, 1], [2, -4], [[-2, -1], [-2, 0], [-2, 1], [0, -2], [0, -1], [0, 0], [0, 2], [1, 2], [2, 2]]],
        [[1, 2], [-3, -3], [[1, 3], [2, 3], [-3, 2], [-3, 3], [-1, -1], [-1, 0], [0, 1], [1, 1], [2, 1]]],
      ),
      pilot(
        [[-1, -1], [3, 3], [[-3, 0], [-3, 1], [-3, 2], [-3, -3], [-2, -3], [-2, 1], [-1, 1], [0, 1]]],
        [[0, 2], [-4, -3], [[-1, -3], [0, -3], [-2, 1], [-2, 2], [-2, 3], [1, 2], [0, -2], [1, -2], [2, -2]]],
      ),
      pilot(
        [[-4, 2], [4, -3], [[-3, -2], [-2, -2], [1, 1], [2, 1], [3, 1], [-3, 2], [-3, 3]]],
        [[-2, -1], [4, 4], [[-3, 3], [-2, 3], [-1, 3], [-1, 2], [2, -1], [3, -1], [4, -1], [-1, 4]]],
      ),
    ),
    slot(
      'l9',
      mission('tegak', [-4, 2], [[4, -3], [-2, 3], [[0, 3], [0, 4], [-1, -2], [0, -2], [1, 1], [2, 1], [3, 1]]], 10, -50),
      mission('datar', [3, 2], [[3, 2], [-4, -3], [[0, 1], [1, 1], [2, 0], [3, 0], [4, 0], [0, -3], [0, -2]]], 20, -50),
      mission('tegak', [2, -3], [[4, 4], [-2, -1], [[-3, -1], [2, 2], [2, 3], [2, 4], [-2, 1], [-2, 2], [-2, 3]]], 30, -60),
      mission('datar', [-3, 4], [[-3, -3], [4, 4], [[1, -2], [1, -1], [-1, 1], [0, 1], [1, 1], [-2, -3], [-1, -3]]], 10, -40),
      mission('tegak', [3, 4], [[-4, -4], [2, 2], [[1, 1], [1, 2], [-2, -2], [-1, -2], [-2, -3], [-1, -3], [0, -3], [-4, 1]]], 20, -60),
      mission('datar', [-1, -3], [[3, -3], [-4, 2], [[0, 0], [0, 1], [-1, -3], [0, -3], [-1, -1], [0, -1], [1, -1]]], 30, -50),
    ),
  ],
};

export default config;
