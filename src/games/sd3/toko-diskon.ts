import type { Frac, GameConfig, GameLevel, LevelStamp } from '@/engine/core/types';
import {
  PERCENTS,
  bestPromo,
  cheaper,
  cutOf,
  cutTarget,
  fillAnswer,
  lightFirst,
  netOf,
  payOf,
  salesOf,
  tenths,
  type Offer,
  type ShopStep,
  type ShopTask,
} from '@/engine/core/discount';
import { ITEMS } from '@/engine/ui/items';
import { capitalize, pecahan, terbilang } from '@/games/numbers';

/**
 * "Toko Diskon" (SD Kelas 5 & 6, `sd3`, Matematika): persen, desimal, untung dan
 * rugi (docs/rencana-game-sd-kelas-5-6.md bagian 4 no. 8). Rancangan 9 slot
 * disetujui pemilik 2026-12-31; dicocokkan dengan dokumen resmi:
 * - CP (Keputusan BSKAP 046/H/KR/2025): pecahan sebagai persen = Fase B (l1);
 *   "masalah yang berkaitan dengan uang", pecahan × bilangan asli, dan mengurutkan
 *   desimal satu angka = Fase C (l4, dasar l2–l6 & l9);
 * - DISKON dan UNTUNG-RUGI tidak disebut di CP SD: penerapan soal uang, jangan
 *   ditulis "sesuai Kurikulum Merdeka". l7 & l8 pengayaan;
 * - Singapura P5 (percentage part, discount) & P6 (finding the whole); Inggris
 *   Year 5–6; California 6.RP.3.c, 7.RP.3.
 *
 * SLOT (urutan TETAP, tanpa `sessionLevels`: sulitnya bertahap)
 *   l1 pecahan → persen di pita       l6 untung atau rugi
 *   l2 pasang diskon, isi potongan    l7 berapa persen?   (Tantangan)
 *   l3 potongan → harga bayar         l8 harga awal       (Tantangan)
 *   l4 urutkan berat, lalu harganya   l9 MISI buka toko: diskon terbesar yang
 *   l5 promo dua toko                    masih untung → hasil jual → untung
 *
 * - Pengecoh = kesalahan khas: persen dikira ribuan rupiah, potongan dikira harga
 *   bayar, persen besar dikira pasti murah, 0,9 dikira lebih berat dari 1,2, harga
 *   awal dicari dengan menambah persen ke harga sekarang.
 * - Bedanya dengan Toko Kembalian (`sd2`): di sana menghitung lembar uang.
 * - Narasi TANPA digit; angkanya ada di label harga.
 */

type Level = GameLevel<'discount-shop'>;
type Step = ShopStep & { say: string };

const STAMP: Record<string, LevelStamp> = {
  l1: { emoji: '✂️', label: 'Persen' },
  l2: { emoji: '🏷️', label: 'Label' },
  l3: { emoji: '🧾', label: 'Struk' },
  l4: { emoji: '⚖️', label: 'Timbang' },
  l5: { emoji: '🏪', label: 'Promo' },
  l6: { emoji: '📒', label: 'Buku kas' },
  l7: { emoji: '🔍', label: 'Selidik' },
  l8: { emoji: '⏪', label: 'Harga awal' },
  l9: { emoji: '🎉', label: 'Buka toko' },
};

function fail(msg: string): never {
  throw new Error(`Toko Diskon: ${msg}`);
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

/* ---------- penjaga ---------- */

/** Harga ditulis dalam ribuan: 40 → Rp40.000. */
const rb = (n: number) => Math.round(n * 1000);
const name = (item: string) => ITEMS[item]?.label ?? fail(`item ${item}`);

/** Yang diketik anak selalu ribuan bulat, dan tidak lebih dari Rp100.000. */
function typed(v: number, where: string) {
  if (!Number.isInteger(v / 1000) || v <= 0 || v > 100_000) fail(`${where}: jawaban ${v}`);
}
function offer(price: number, pct: number): Offer {
  if (price > 100) fail(`harga ${price} ribu`);
  if (!(PERCENTS as readonly number[]).includes(pct)) fail(`diskon ${pct}%`);
  const o = { price: rb(price), pct };
  typed(cutOf(o), 'potongan');
  typed(payOf(o), 'harga bayar');
  // Kalau kebetulan sama, kesalahan khasnya malah jadi benar.
  if (cutOf(o) === rb(pct)) fail(`${pct}% dari ${price} ribu = ${pct} ribu`);
  return o;
}

/* ---------- langkah ---------- */

function cutFrac(item: string, price: number, n: number, d: number, again = false): Step {
  const task = { kind: 'cut' as const, item, price: rb(price), goal: { frac: { n, d } as Frac } };
  if (!(PERCENTS as readonly number[]).includes(cutTarget(task))) fail(`pecahan ${n}/${d}`);
  return { task, say: again ? `Sekarang potong ${pecahan(n, d)} harganya.` : `Diskonnya ${pecahan(n, d)} harga. Geser guntingnya!` };
}

const cutPct = (item: string, price: number, pct: number): Step => ({
  task: { kind: 'cut', item, price: offer(price, pct).price, goal: { pct } },
  say: `Pasang diskon ${terbilang(pct)} persen.`,
});

function cutTo(item: string, price: number, to: number, say: string): Step {
  const task = { kind: 'cut' as const, item, price: rb(price), goal: { to: rb(to) } };
  offer(price, cutTarget(task));
  return { task, say };
}

function bill(item: string, price: number, pct: number, ask: 'cut' | 'pay' | 'first', say: string, more: { shop?: 'A' | 'B'; knowCut?: true } = {}): Step {
  const o = offer(price, pct);
  if (cutOf(o) === payOf(o) && ask !== 'first' && !more.shop) fail(`${price} ribu −${pct}%: potongan = harga bayar`);
  return { task: { kind: 'bill', item, ...o, ask, ...more }, say };
}

function order(item: string, ...kg: number[]): Step {
  const byTail = [...kg].sort((a, b) => (tenths(a) % 10) - (tenths(b) % 10));
  if (new Set(kg.map(tenths)).size !== 3) fail(`berat ${kg} kembar`);
  if (byTail.join() === lightFirst(kg).join()) fail(`berat ${kg} tanpa jebakan angka di belakang koma`);
  if (kg.join() === lightFirst(kg).join()) fail(`berat ${kg} sudah urut`);
  return { task: { kind: 'order', item, kg }, say: 'Sentuh berurutan, dari yang paling ringan.' };
}

function weigh(item: string, price: number, kg: number): Step {
  const task = { kind: 'weigh' as const, item, price: rb(price), kg };
  typed(fillAnswer(task), `${kg} kg ${item}`);
  if (kg === 1 || tenths(kg) > 25) fail(`${kg} kg`);
  return { task, say: `Berapa harga ${name(item)} yang ini?` };
}

/** Buku kas l6: `price` harga jual satu barang, `modal` untuk semuanya. */
function cash(item: string, modal: number, count: number, price: number): Level {
  const t = { kind: 'sell' as const, item, modal: rb(modal), count, price: rb(price) };
  const net = netOf({ ...t, ask: 'net' });
  if (net === 0) fail(`${item}: impas`);
  typed(salesOf({ ...t, ask: 'sales' }), 'hasil jual');
  typed(Math.abs(net), 'untung/rugi');
  return lvl([
    { task: { ...t, ask: 'sales' }, say: `${capitalize(terbilang(count))} ${name(item)} laku semua. Berapa hasil jualnya?` },
    { task: { ...t, ask: 'verdict' }, say: 'Jadi, untung atau rugi?' },
    { task: { ...t, ask: 'net' }, say: net > 0 ? 'Berapa untungnya?' : 'Berapa ruginya?' },
  ]);
}

/** Misi l9: `modal` & `price` untuk SATU barang. */
function openShop(item: string, modal: number, price: number, options: number[], count: number): Level {
  const promo: Extract<ShopTask, { kind: 'promo' }> = { kind: 'promo', item, modal: rb(modal), price: rb(price), options };
  for (const pct of options) if (payOf(offer(price, pct)) === promo.modal) fail(`${item} −${pct}%: impas`);
  const best = bestPromo(promo);
  if (!Number.isFinite(best)) fail(`${item}: semua diskon rugi`);
  const t = { kind: 'sell' as const, item, modal: rb(modal), each: true as const, price: payOf({ price: rb(price), pct: best }), count };
  typed(salesOf({ ...t, ask: 'sales' }), 'hasil jual');
  typed(netOf({ ...t, ask: 'net' }), 'untung');
  return lvl([
    { task: promo, say: 'Pasang diskon terbesar yang masih untung.' },
    { task: { ...t, ask: 'sales' }, say: `Laku ${terbilang(count)} ${name(item)}! Berapa hasil jualnya?` },
    { task: { ...t, ask: 'net' }, say: 'Berapa untung tokomu hari ini?' },
  ]);
}

/* ---------- level ---------- */

const tag = (item: string, price: number, pct: number): Level =>
  lvl([cutPct(item, price, pct), bill(item, price, pct, 'cut', 'Berapa rupiah potongannya?')]);

const receipt = (item: string, price: number, pct: number): Level =>
  lvl([
    bill(item, price, pct, 'cut', `Harga ${name(item)} ini didiskon. Berapa potongannya?`),
    bill(item, price, pct, 'pay', 'Jadi, berapa yang harus dibayar?', { knowCut: true }),
  ]);

function duel(item: string, a: [number, number], b: [number, number]): Level {
  const pick = { kind: 'pick' as const, item, a: offer(...a), b: offer(...b) };
  if (payOf(pick.a) === payOf(pick.b)) fail(`${item}: dua toko sama murah`);
  if (pick.a.pct === pick.b.pct || pick.a.price === pick.b.price) fail(`${item}: terjawab tanpa menghitung`);
  cheaper(pick);
  return lvl([
    bill(item, ...a, 'pay', 'Hitung dulu harga bayar di Toko A.', { shop: 'A' }),
    bill(item, ...b, 'pay', 'Sekarang harga bayar di Toko B.', { shop: 'B' }),
    { task: pick, say: 'Toko mana yang lebih murah?' },
  ]);
}

const detect = (one: [string, number, number], two: [string, number, number]): Level =>
  lvl([cutTo(...one, 'Harganya turun. Berapa persen diskonnya?'), cutTo(...two, 'Kalau yang ini, berapa persen?')], true);

const origin = (one: [string, number, number], two: [string, number, number]): Level =>
  lvl([bill(...one, 'first', 'Ini harga sesudah diskon. Berapa harga awalnya?'), bill(...two, 'first', 'Kalau yang ini, berapa harga awalnya?')], true);

const config: GameConfig<'discount-shop'> = {
  id: 'toko-diskon',
  group: 'sd3',
  title: 'Toko Diskon',
  emoji: '🏷️',
  template: 'discount-shop',
  hints: true,
  project: { title: 'Buku Kas Toko' },
  levels: [
    slot(
      'l1',
      lvl([cutFrac('cap', 40, 1, 4), cutFrac('ball', 60, 3, 10, true)]),
      lvl([cutFrac('book', 20, 1, 2), cutFrac('umbrella', 50, 1, 5, true)]),
      lvl([cutFrac('shoe', 80, 3, 4), cutFrac('teddy', 50, 2, 5, true)]),
      lvl([cutFrac('umbrella', 40, 1, 5), cutFrac('backpack', 80, 1, 4, true)]),
      lvl([cutFrac('ball', 70, 1, 10), cutFrac('cap', 20, 3, 4, true)]),
      lvl([cutFrac('teddy', 60, 3, 5), cutFrac('shoe', 90, 1, 2, true)]),
    ),
    slot('l2', tag('cap', 40, 30), tag('ball', 60, 20), tag('shoe', 80, 25), tag('umbrella', 50, 10), tag('backpack', 70, 40), tag('book', 20, 75)),
    slot('l3', receipt('teddy', 65, 20), receipt('shoe', 90, 30), receipt('umbrella', 44, 25), receipt('ball', 75, 40), receipt('backpack', 80, 60), receipt('cap', 35, 20)),
    slot(
      'l4',
      lvl([order('orange', 1.2, 0.9, 1.5), weigh('orange', 20, 1.5)]),
      lvl([order('mango', 2, 0.8, 1.7), weigh('mango', 30, 0.8)]),
      lvl([order('apple', 1.2, 2.1, 0.7), weigh('apple', 40, 1.2)]),
      lvl([order('avocado', 1.4, 1, 0.6), weigh('avocado', 30, 1.4)]),
      lvl([order('grapes', 1.1, 0.6, 0.8), weigh('grapes', 60, 0.6)]),
      lvl([order('pear', 2.5, 1.8, 3), weigh('pear', 20, 2.5)]),
    ),
    slot(
      'l5',
      duel('ball', [60, 30], [50, 20]),
      duel('umbrella', [40, 10], [80, 50]),
      duel('shoe', [90, 40], [60, 20]),
      duel('cap', [30, 10], [40, 25]),
      duel('teddy', [50, 50], [30, 10]),
      duel('book', [40, 20], [60, 50]),
    ),
    slot('l6', cash('pencil', 20, 10, 2.5), cash('book', 50, 8, 6), cash('bread', 36, 9, 5), cash('cap', 90, 4, 20), cash('balloon', 24, 12, 1.5), cash('milk', 40, 8, 6.5)),
    slot(
      'l7',
      detect(['shoe', 80, 60], ['ball', 60, 42]),
      detect(['teddy', 50, 40], ['umbrella', 40, 10]),
      detect(['cap', 30, 27], ['backpack', 80, 48]),
      detect(['umbrella', 40, 20], ['shoe', 90, 72]),
      detect(['ball', 70, 49], ['book', 20, 15]),
      detect(['backpack', 90, 36], ['teddy', 60, 54]),
    ),
    slot(
      'l8',
      origin(['teddy', 50, 20], ['cap', 40, 30]),
      origin(['umbrella', 50, 40], ['shoe', 60, 10]),
      origin(['shoe', 80, 50], ['ball', 40, 25]),
      origin(['backpack', 80, 75], ['umbrella', 60, 20]),
      origin(['ball', 60, 40], ['teddy', 50, 10]),
      origin(['cap', 20, 50], ['backpack', 90, 30]),
    ),
    slot(
      'l9',
      openShop('cap', 14, 20, [10, 25, 40, 50], 4),
      openShop('ball', 35, 60, [10, 20, 40, 50], 2),
      openShop('umbrella', 22, 40, [10, 20, 40, 50], 3),
      openShop('book', 12, 20, [25, 30, 50, 60], 5),
      openShop('teddy', 43, 50, [10, 20, 30, 40], 2),
      openShop('chair', 11, 30, [10, 20, 40, 60], 5),
    ),
  ],
};

export default config;
