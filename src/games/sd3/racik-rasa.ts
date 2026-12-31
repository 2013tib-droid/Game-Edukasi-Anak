import type { Frac, GameConfig, GameLevel, LevelStamp } from '@/engine/core/types';
import {
  compareAnswer,
  DRINKS,
  fixTarget,
  partsOf,
  readAnswer,
  sameRatio,
  splitAnswer,
  sweeter,
  totalOf,
  unitAnswer,
  type DrinkId,
  type Mix,
  type RatioStep,
} from '@/engine/core/ratio';
import { capitalize, pecahan, terbilang } from '@/games/numbers';

/**
 * "Racik Rasa" (SD Kelas 5 & 6, `sd3`, Matematika) — rasio & proporsi di kedai
 * minuman (docs/rencana-game-sd-kelas-5-6.md bagian 4 no. 3). Rancangan 9 slot
 * disetujui pemilik 2026-12-31; dicocokkan dengan dokumen resmi:
 * - CP Fase C (Keputusan BSKAP 046/H/KR/2025): "bernalar secara proporsional …
 *   dengan rasio satuan", masalah proporsi, pecahan × bilangan asli;
 * - pengayaan: lambang a : b, membagi jumlah menurut rasio, tiga bahan
 *   (Singapura P6 1.1–1.6; Inggris Year 6 "ratio and proportion").
 *
 * SLOT (urutan TETAP, tanpa `sessionLevels`: sulitnya bertahap)
 *   l1 baca racikan jadi rasio (juga dibalik: air terhadap sirup)
 *   l2 racik sesuai resep — berapa pun asal senilai
 *   l3 racik untuk beberapa gelas — harus tepat
 *   l4 teko mana yang rasanya sama (rasio senilai)
 *   l5 rasio satuan, lalu mana yang lebih manis / tawar
 *   l6 betulkan racikan yang keliru (hanya bisa menambah)
 *   l7 resep pecahan: ¼ liter × 3 teko
 *   l8 bagi jumlah takaran menurut rasio
 *   l9 MISI BESAR pesta sekolah: tiga bahan → betulkan → bagi
 *
 * - Pengecoh dari kesalahan khas: urutan terbalik, bagian terhadap seluruhnya
 *   (1 : 5), kedua bahan sama-sama DITAMBAH (3 : 6 dari 1 : 4), satu bahan saja
 *   yang dikali, memilih teko yang sirupnya lebih banyak, penyebut ikut dikali.
 * - Narasi TANPA digit dan tidak pernah memuat jawabannya.
 */

type Level = GameLevel<'ratio-mix'>;

const STAMP: Record<string, LevelStamp> = {
  l1: { emoji: '📋', label: 'Resep' },
  l2: { emoji: '🍊', label: 'Es jeruk' },
  l3: { emoji: '🥤', label: 'Pesanan' },
  l4: { emoji: '😋', label: 'Cicip' },
  l5: { emoji: '🍯', label: 'Manis' },
  l6: { emoji: '🧊', label: 'Es batu' },
  l7: { emoji: '🥛', label: 'Susu' },
  l8: { emoji: '🍈', label: 'Es melon' },
  l9: { emoji: '🎉', label: 'Pesta' },
};

/** Paling banyak takar di satu teko — masih enak dituang satu per satu. */
const MAX_TOTAL = 18;

function fail(msg: string): never {
  throw new Error(`Racik Rasa: ${msg}`);
}

const mix = (sirup: number, air: number): Mix => ({ sirup, air });
const words = (m: Mix) => partsOf(m).map((p) => terbilang(m[p]!)).join(' banding ');

const level = (first: RatioStep & { say: string }, ...rest: (RatioStep & { say: string })[]): Level => {
  const { say, ...step } = first;
  return { id: '', narration: say, data: { steps: [step, ...rest] } };
};

function slot(id: string, ...variants: Level[]): Level[] {
  if (variants.length !== 6) fail(`${id} harus 6 varian, ada ${variants.length}`);
  return variants.map((v) => ({ ...v, id, stamp: STAMP[id] }));
}

type Step = RatioStep & { say: string };

/* ---------- l1: baca rasio ---------- */

function read(drink: DrinkId, sirup: number, air: number, from: 'sirup' | 'air' = 'sirup'): Level {
  const task = { kind: 'read' as const, mix: mix(sirup, air), from, choices: [] as [number, number][] };
  const [a, b] = readAnswer(task);
  if (a === b) fail('l1: rasio 1 : 1 tidak punya pengecoh terbalik');
  // Terbalik; dan bagian terhadap SELURUHNYA (1 sirup dari 5 takar).
  task.choices = [[a, b], [b, a], [a, a + b]];
  return level({
    drink,
    task,
    say: from === 'sirup' ? 'Lihat takarannya. Berapa rasio sirup terhadap air?' : 'Lihat takarannya. Berapa rasio air terhadap sirup?',
  });
}

/* ---------- l2, l3, l6: menuang ---------- */

const brew = (drink: DrinkId, sirup: number, air: number): Level =>
  level({
    drink,
    task: { kind: 'pour', recipe: mix(sirup, air), goal: 'rasa' },
    say: `Racik ${DRINKS[drink].name}. Sirup dan airnya ${words(mix(sirup, air))}.`,
  });

function glassesStep(drink: DrinkId, recipe: Mix, glasses: number): Step {
  if (glasses < 2 || glasses > 4) fail(`${glasses} gelas`);
  if (totalOf(recipe) * glasses > MAX_TOTAL) fail(`${totalOf(recipe) * glasses} takar terlalu banyak dituang`);
  const list = partsOf(recipe).map((p) => `${terbilang(recipe[p]!)} ${p}`).join(', ');
  return {
    drink,
    task: { kind: 'pour', recipe, goal: 'gelas', glasses },
    say: `Satu gelas perlu ${list}. Buat ${terbilang(glasses)} gelas!`,
  };
}

function fixStep(drink: DrinkId, start: [number, number], recipe: [number, number]): Step {
  const s = mix(...start);
  const r = mix(...recipe);
  if (sameRatio(s, r)) fail(`racikan ${start} sudah benar sejak awal`);
  const task = { kind: 'pour' as const, recipe: r, goal: 'rasa' as const, start: s };
  const g = fixTarget(task);
  if (g.sirup !== s.sirup && g.air !== s.air) fail(`racikan ${start} harus menambah dua bahan sekaligus`);
  return {
    drink,
    task,
    say: `Ini ${sweeter(s, r) > 0 ? 'terlalu' : 'kurang'} manis. Betulkan jadi ${words(r)}!`,
  };
}

/* ---------- l4: rasa yang sama ---------- */

function same(drink: DrinkId, sample: [number, number], right: [number, number], ...wrong: [number, number][]): Level {
  const s = mix(...sample);
  if (!sameRatio(s, mix(...right))) fail(`l4: ${right} tidak senilai ${sample}`);
  for (const w of wrong) if (sameRatio(s, mix(...w))) fail(`l4: pengecoh ${w} senilai ${sample}`);
  if (!wrong.some((w) => w[0] - sample[0] === w[1] - sample[1])) fail(`l4: ${sample} tanpa pengecoh "sama-sama ditambah"`);
  return level({
    drink,
    task: { kind: 'same', sample: s, choices: [right, ...wrong].map((c) => mix(...c)) },
    say: 'Teko mana yang rasanya sama dengan contoh?',
  });
}

/* ---------- l5: rasio satuan ---------- */

function unit(drink: DrinkId, a: [number, number], b: [number, number], ask: 'manis' | 'tawar', decoys: [number, number]): Level {
  const A = mix(...a);
  const B = mix(...b);
  const right = unitAnswer(A);
  if (!Number.isInteger(right) || !Number.isInteger(unitAnswer(B))) fail(`l5: rasio satuan ${a} / ${b} tidak bulat`);
  if (new Set([right, ...decoys]).size !== 3) fail(`l5: kartu kembar ${a}`);
  const cmp = { kind: 'compare' as const, a: A, b: B, ask };
  const ans = compareAnswer(cmp);
  const more = ask === 'manis' ? A.sirup - B.sirup : A.air - B.air;
  if (ans !== 'sama' && more > 0 === (ans === 'a')) fail(`l5: ${a} vs ${b} terjawab benar hanya dengan melihat yang lebih banyak`);
  return level(
    { drink, task: { kind: 'unit', mix: A, choices: [right, ...decoys] }, say: 'Satu takar sirup dicampur berapa takar air?' },
    { drink, task: cmp, say: ask === 'manis' ? 'Sekarang bandingkan. Teko mana yang lebih manis?' : 'Sekarang bandingkan. Teko mana yang lebih tawar?' },
  );
}

/* ---------- l7: pecahan × bilangan asli ---------- */

const eq = (a: Frac, b: Frac) => a.n * b.d === b.n * a.d;

function milk(n: number, d: number, jugs: number): Level {
  const ans: Frac = { n: n * jugs, d };
  if (ans.n >= d) fail(`l7: ${ans.n}/${d} tidak muat di gelas takar satu liter`);
  // Penyebut ikut dikali · hanya penyebut yang dikali · pembilang dijumlah.
  const cands: Frac[] = [{ n: n * jugs, d: d * jugs }, { n, d: d * jugs }, { n: n + jugs, d }];
  const wrong = cands.filter((c, i) => !eq(c, ans) && !cands.slice(0, i).some((x) => eq(x, c))).slice(0, 2);
  if (wrong.length < 2) fail(`l7: pengecoh ${n}/${d} × ${jugs} kurang`);
  return level({
    drink: 'melon',
    task: { kind: 'fraction', part: { n, d }, jugs, choices: [ans, ...wrong], question: 'Berapa liter susu semuanya?' },
    say: `Satu teko perlu ${pecahan(n, d)} liter susu. Tuang untuk ${terbilang(jugs)} teko!`,
  });
}

/* ---------- l8: membagi jumlah ---------- */

function splitStep(drink: DrinkId, sirup: number, air: number, total: number): Step {
  const task = { kind: 'split' as const, recipe: mix(sirup, air), total };
  if (!Number.isInteger(splitAnswer(task)) || total === sirup + air) fail(`l8: ${total} takar tak terbagi ${sirup} : ${air}`);
  if (total > 21) fail(`l8: ${total} takar terlalu sempit digeser di HP 320 px`);
  return {
    drink,
    task,
    say: `${capitalize(terbilang(total))} takar ${DRINKS[drink].name}, ${words(mix(sirup, air))}. Geser batasnya!`,
  };
}

const m3 = (sirup: number, susu: number, air: number): Mix => ({ sirup, susu, air });

const config: GameConfig<'ratio-mix'> = {
  id: 'racik-rasa',
  group: 'sd3',
  title: 'Racik Rasa',
  emoji: '🥤',
  template: 'ratio-mix',
  hints: true,
  project: { title: 'Menu Kedai Racik Rasa' },
  levels: [
    slot(
      'l1',
      read('cocopandan', 1, 4),
      read('jeruk', 2, 3),
      read('melon', 1, 5, 'air'),
      read('jeruk', 3, 4),
      read('cocopandan', 2, 5, 'air'),
      read('melon', 3, 5),
    ),
    slot(
      'l2',
      brew('jeruk', 2, 3),
      brew('cocopandan', 1, 4),
      brew('melon', 3, 4),
      brew('cocopandan', 2, 5),
      brew('jeruk', 1, 3),
      brew('melon', 3, 5),
    ),
    slot(
      'l3',
      level(glassesStep('cocopandan', mix(1, 4), 3)),
      level(glassesStep('jeruk', mix(2, 3), 3)),
      level(glassesStep('melon', mix(1, 5), 3)),
      level(glassesStep('jeruk', mix(2, 5), 2)),
      level(glassesStep('cocopandan', mix(3, 4), 2)),
      level(glassesStep('melon', mix(1, 3), 4)),
    ),
    slot(
      'l4',
      same('cocopandan', [1, 4], [2, 8], [3, 6], [1, 8]),
      same('jeruk', [2, 3], [4, 6], [4, 5], [2, 6]),
      same('melon', [1, 3], [3, 9], [3, 5], [1, 9]),
      same('jeruk', [4, 10], [2, 5], [2, 8], [4, 5]),
      same('cocopandan', [3, 12], [1, 4], [1, 10], [3, 4]),
      same('melon', [3, 4], [6, 8], [6, 7], [3, 8]),
    ),
    slot(
      'l5',
      unit('cocopandan', [2, 6], [3, 12], 'manis', [4, 6]),
      unit('jeruk', [4, 20], [2, 8], 'manis', [16, 20]),
      unit('melon', [3, 12], [2, 10], 'tawar', [9, 12]),
      unit('jeruk', [2, 8], [3, 12], 'manis', [6, 8]),
      unit('cocopandan', [3, 9], [4, 16], 'manis', [6, 9]),
      unit('melon', [4, 12], [2, 10], 'tawar', [8, 12]),
    ),
    slot(
      'l6',
      level(fixStep('cocopandan', [2, 5], [1, 4])),
      level(fixStep('jeruk', [1, 8], [1, 4])),
      level(fixStep('melon', [3, 6], [1, 3])),
      level(fixStep('cocopandan', [2, 9], [1, 3])),
      level(fixStep('jeruk', [4, 5], [2, 3])),
      level(fixStep('melon', [2, 10], [2, 5])),
    ),
    slot('l7', milk(1, 4, 3), milk(1, 3, 2), milk(1, 5, 4), milk(2, 5, 2), milk(1, 6, 5), milk(3, 10, 3)),
    slot(
      'l8',
      level(splitStep('cocopandan', 1, 4, 20)),
      level(splitStep('jeruk', 2, 3, 20)),
      level(splitStep('melon', 1, 3, 16)),
      level(splitStep('jeruk', 2, 5, 14)),
      level(splitStep('jeruk', 3, 4, 21)),
      level(splitStep('melon', 1, 5, 18)),
    ),
    slot(
      'l9',
      level(glassesStep('jeruk', m3(1, 2, 3), 2), fixStep('cocopandan', [2, 5], [1, 4]), splitStep('melon', 1, 3, 16)),
      level(glassesStep('melon', m3(1, 1, 3), 3), fixStep('jeruk', [1, 8], [1, 4]), splitStep('cocopandan', 1, 4, 20)),
      level(glassesStep('cocopandan', m3(2, 1, 4), 2), fixStep('melon', [3, 6], [1, 3]), splitStep('jeruk', 2, 5, 14)),
      level(glassesStep('jeruk', m3(1, 1, 2), 4), fixStep('cocopandan', [2, 9], [1, 3]), splitStep('melon', 1, 5, 18)),
      level(glassesStep('melon', m3(1, 2, 2), 3), fixStep('cocopandan', [4, 5], [2, 3]), splitStep('jeruk', 3, 4, 21)),
      level(glassesStep('cocopandan', m3(2, 3, 4), 2), fixStep('melon', [2, 10], [2, 5]), splitStep('jeruk', 2, 3, 20)),
    ),
  ],
};

export default config;
