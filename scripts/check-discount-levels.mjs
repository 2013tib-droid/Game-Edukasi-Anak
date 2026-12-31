/**
 * Periksa semua varian template `discount-shop` (Toko Diskon).
 *
 *     node scripts/check-discount-levels.mjs
 *
 * Membundel config ASLI dan `src/engine/core/discount.ts`, lalu menghitung ulang
 * jawabannya dengan cara LAIN (mencoba semua angka yang bisa diketik / semua
 * letak gunting, dalam bilangan bulat), bukan memakai rumus engine:
 *  1. 9 slot × 6 varian, jenis langkahnya sesuai rancangan, label Tantangan benar.
 *  2. Tiap isian punya tepat SATU jawaban Rp1.000–Rp100.000, dan = jawaban engine.
 *  3. Kesalahan khas (persen jadi ribuan rupiah, potongan ↔ harga bayar, tambah
 *     persen ke harga sekarang, …) tidak pernah kebetulan benar & dikenali.
 *  4. Berat: salah kalau cuma melihat angka di belakang koma.
 *  5. Promo: "persen terbesar" dan "harga coret termurah" sama-sama bukan kunci.
 *  6. Untung & rugi seimbang; diskon terbaik misi tidak selalu di letak yang sama.
 *  7. Narasi tanpa digit, ≤ 70 karakter, dan persen di kalimat = persen di soal.
 *
 * Kalau gagal: ubah soalnya, jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => JSON.stringify(path.resolve(f).replaceAll('\\', '/'));
const out = await build({
  stdin: {
    contents: `export { default as config } from ${spec('src/games/sd3/toko-diskon.ts')};\nexport * from ${spec('src/engine/core/discount.ts')};\nexport { terbilang, pecahan } from ${spec('src/games/numbers.ts')};`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'neutral',
  alias: { '@': path.resolve('src') },
  define: { 'import.meta.env.BASE_URL': '"/"' },
});
const M = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);

let problems = 0;
const fail = (where, msg) => {
  problems += 1;
  console.error(`✗ ${where}: ${msg}`);
};

const KINDS = [
  ['cut:frac', 'cut:frac'],
  ['cut:pct', 'bill:cut'],
  ['bill:cut', 'bill:pay'],
  ['order', 'weigh'],
  ['bill:pay', 'bill:pay', 'pick'],
  ['sell:sales', 'sell:verdict', 'sell:net'],
  ['cut:to', 'cut:to'],
  ['bill:first', 'bill:first'],
  ['promo', 'sell:sales', 'sell:net'],
];
const kindOf = (t) => (t.kind === 'cut' ? `cut:${Object.keys(t.goal)[0]}` : t.ask ? `${t.kind}:${t.ask}` : t.kind);
const HARD = [6, 7]; // l7 & l8 berlabel "Tantangan"
const PCTS = [10, 20, 25, 30, 40, 50, 60, 75];

/** Semua yang bisa diketik anak (dalam ribuan), disaring dengan aturan soalnya. */
const typable = Array.from({ length: 999 }, (_, i) => (i + 1) * 1000);
const T10 = (kg) => Math.round(kg * 10);
function answers(t) {
  if (t.kind === 'weigh') return typable.filter((v) => v * 10 === t.price * T10(t.kg));
  if (t.kind === 'sell') {
    let sales = 0;
    let modal = t.each ? 0 : t.modal;
    for (let i = 0; i < t.count; i += 1) {
      sales += t.price;
      if (t.each) modal += t.modal;
    }
    return typable.filter((v) => (t.ask === 'sales' ? v === sales : v + Math.min(sales, modal) === Math.max(sales, modal)));
  }
  if (t.ask === 'cut') return typable.filter((v) => v * 100 === t.price * t.pct);
  if (t.ask === 'pay') return typable.filter((v) => v * 100 === t.price * (100 - t.pct));
  const now = (t.price * (100 - t.pct)) / 100;
  return typable.filter((v) => v * (100 - t.pct) === now * 100);
}

if (M.config.levels.length !== 9) fail('config', `${M.config.levels.length} slot`);
let variants = 0;
let up = 0;
let bigWins = 0;
let lowTagWins = 0;
const bestAt = new Set();
const cheapSide = new Set();
M.config.levels.forEach((slot, si) => {
  if (slot.length !== 6) fail(`slot ${si + 1}`, `${slot.length} varian`);
  if (new Set(slot.map((l) => JSON.stringify(l.data))).size !== slot.length) fail(`slot ${si + 1}`, 'varian kembar');
  slot.forEach((lvl, vi) => {
    variants += 1;
    const at = `${lvl.id} v${vi}`;
    const { steps, challenge } = lvl.data;
    if (lvl.id !== `l${si + 1}`) fail(at, 'id level salah');
    if (steps.map((s) => kindOf(s.task)).join() !== KINDS[si].join()) fail(at, `langkah ${steps.map((s) => kindOf(s.task))}`);
    if (!!challenge !== HARD.includes(si)) fail(at, 'label Tantangan salah');
    steps.forEach((st, k) => {
      const w = `${at} langkah ${k + 1}`;
      const t = st.task;
      const say = k === 0 ? lvl.narration : st.say;
      for (const text of [say, ...M.shopLines(t)]) {
        if (!text) fail(w, 'tanpa kalimat');
        else if (/\d/.test(text)) fail(w, `narasi berangka "${text}"`);
        else if (text.length > 70) fail(w, `narasi ${text.length} karakter "${text}"`);
      }
      if (t.price !== undefined && (t.price <= 0 || t.price > 100000 || t.price % 500 !== 0)) fail(w, `harga ${t.price}`);
      if (t.pct !== undefined && !PCTS.includes(t.pct)) fail(w, `diskon ${t.pct}%`);

      if (t.kind === 'cut') {
        // Letak gunting yang memenuhi soal, dicoba satu per satu.
        const ok = [];
        for (let p = 5; p <= 95; p += 5) {
          const g = t.goal;
          if (g.frac ? p * g.frac.d === 100 * g.frac.n : g.pct ? p === g.pct : t.price * (100 - p) === g.to * 100) ok.push(p);
        }
        if (ok.length !== 1 || ok[0] !== M.cutTarget(t)) fail(w, `gunting ${ok}, engine ${M.cutTarget(t)}`);
        if (!PCTS.includes(ok[0])) fail(w, `diskon ${ok[0]}%`);
        if (t.goal.pct && !say.includes(`diskon ${M.terbilang(t.goal.pct)} persen`)) fail(w, `"${say}" bukan ${t.goal.pct}%`);
        if (t.goal.frac && !say.includes(`${M.pecahan(t.goal.frac.n, t.goal.frac.d)} harga`)) fail(w, `"${say}" bukan ${t.goal.frac.n}/${t.goal.frac.d}`);
        if (t.goal.to && (t.price - t.goal.to) / 1000 === ok[0]) fail(w, 'potongan ribuan = persennya');
      } else if (t.kind === 'bill' || t.kind === 'weigh' || (t.kind === 'sell' && t.ask !== 'verdict')) {
        const a = answers(t);
        if (a.length !== 1 || a[0] !== M.fillAnswer(t)) {
          fail(w, `jawaban ${a}, engine ${M.fillAnswer(t)}`);
          return;
        }
        if (a[0] > 100000) fail(w, `jawaban ${a[0]} terlalu besar`);
        const traps =
          t.kind === 'weigh' ? { oneKg: t.price }
          : t.kind === 'sell' ? (t.ask === 'sales' ? { oneSold: t.price } : t.each ? { gotSales: t.price * t.count, oneModal: t.price * t.count - t.modal } : { gotSales: t.price * t.count })
          : t.ask === 'cut' ? { notRp: t.pct * 1000, gotPay: (t.price * (100 - t.pct)) / 100 }
          : t.ask === 'pay' ? { notRp: t.price - t.pct * 1000, ...(t.pct === 50 ? {} : { gotCut: (t.price * t.pct) / 100 }), notDown: t.price }
          : { addBack: (((t.price * (100 - t.pct)) / 100) * (100 + t.pct)) / 100, notUp: (t.price * (100 - t.pct)) / 100 };
        for (const [id, v] of Object.entries(traps)) {
          if (v === a[0]) fail(w, `kesalahan "${id}" (${v}) malah benar`);
          else if (v > 0 && v % 1000 === 0 && !(id in M.SHOP_LINES)) fail(w, `kalimat ${id} tidak ada`);
          else if (v > 0 && v % 1000 === 0 && !M.shopLines(t).includes(M.SHOP_LINES[M.fillFault(t, v)])) fail(w, `kalimat untuk ${v} tidak direkam`);
          else if (v > 0 && v % 1000 === 0 && M.fillFault(t, v) === 'fill') fail(w, `kesalahan "${id}" (${v}) tidak dikenali`);
        }
        // Semua yang bisa diketik mendapat kalimat yang memang direkam.
        for (const v of typable) if (v !== a[0] && !M.shopLines(t).includes(M.SHOP_LINES[M.fillFault(t, v)])) fail(w, `kalimat untuk ${v} tidak direkam`);
        if (t.kind === 'sell' && t.ask === 'net') {
          const gain = t.price * t.count > (t.each ? t.modal * t.count : t.modal);
          if (!say.includes(gain ? 'untung' : 'rugi')) fail(w, `"${say}" salah arah`);
          if (!t.each && gain) up += 1;
        }
        if (t.kind === 'sell' && t.ask === 'sales' && !say.toLowerCase().includes(M.terbilang(t.count))) fail(w, `"${say}" bukan ${t.count}`);
      } else if (t.kind === 'order') {
        const g = t.kg.map(T10);
        const light = [...g].sort((a, b) => a - b).join();
        if (g.some((v, i) => Math.abs(v / 10 - t.kg[i]) > 1e-9)) fail(w, `berat ${t.kg} lebih dari satu desimal`);
        if (new Set(g).size !== 3 || g.join() === light) fail(w, `berat ${t.kg}`);
        if ([...g].sort((a, b) => (a % 10) - (b % 10)).join() === light) fail(w, `berat ${t.kg} benar tanpa melihat angka di depan koma`);
        if (!t.kg.includes(steps[1].task.kg)) fail(w, 'yang dihitung bukan yang tadi ditimbang');
      } else if (t.kind === 'pick') {
        const pay = (o) => (o.price * (100 - o.pct)) / 100;
        if (pay(t.a) === pay(t.b)) fail(w, 'sama murah');
        const ans = pay(t.a) < pay(t.b) ? 'a' : 'b';
        if (M.cheaper(t) !== ans) fail(w, 'engine salah pilih');
        cheapSide.add(ans);
        const other = ans === 'a' ? 'b' : 'a';
        if (t[ans].pct > t[other].pct) bigWins += 1;
        if (t[ans].price < t[other].price) lowTagWins += 1;
        for (const [i, o] of [[0, t.a], [1, t.b]]) if (steps[i].task.price !== o.price || steps[i].task.pct !== o.pct) fail(w, 'toko tidak sama dengan yang dihitung');
      } else if (t.kind === 'promo') {
        const left = t.options.map((p) => (t.price * (100 - p)) / 100 - t.modal);
        if (left.includes(0)) fail(w, 'ada diskon yang impas');
        if (new Set(t.options).size !== 4 || t.options.some((p) => !PCTS.includes(p))) fail(w, `stiker ${t.options}`);
        const best = Math.max(...t.options.filter((_, i) => left[i] > 0));
        if (best !== M.bestPromo(t)) fail(w, `terbaik ${best}, engine ${M.bestPromo(t)}`);
        bestAt.add(t.options.indexOf(best));
        const s = steps[1].task;
        if (s.price * 100 !== t.price * (100 - best) || s.modal !== t.modal || !s.each) fail(w, 'penjualannya tidak memakai harga diskon');
      }
    });
  });
});
if (up !== 3) fail('l6', `${up} untung dari 6`);
if (bigWins === 0 || bigWins > 3) fail('l5', `diskon terbesar menang ${bigWins}×`);
if (lowTagWins > 4) fail('l5', `harga coret termurah menang ${lowTagWins}×`);
if (cheapSide.size !== 2) fail('l5', 'toko termurah selalu di sisi yang sama');
if (bestAt.size < 3) fail('l9', `stiker terbaik cuma di letak ${[...bestAt]}`);

if (problems) {
  console.error(`\n${problems} masalah di Toko Diskon.`);
  process.exit(1);
}
console.log(`Toko Diskon: ${variants} varian sah.`);
