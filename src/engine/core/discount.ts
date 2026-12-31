/**
 * Satu-satunya sumber logika template `discount-shop` (Toko Diskon, `sd3`):
 * persen dari harga, harga bayar, berat desimal, modal, untung, dan rugi.
 * Dipakai template, builder `games/sd3/toko-diskon.ts`,
 * `scripts/check-discount-levels.mjs` (CI), dan skrip narasi.
 *
 * Alatnya PITA HARGA: seluruh pita = 100% harga, bagian kiri gunting = potongan,
 * sisanya yang dibayar. Semua jawaban yang diketik kelipatan Rp1.000, jadi anak
 * cukup menulis ribuannya.
 *
 * Istilah untuk anak: modal, untung, rugi (BUKAN "laba").
 */
import type { Frac } from '@/engine/core/types';
import { formatRp } from '@/engine/core/money';

/** Persen yang dipakai di soal. Gunting berhenti tiap 5%. */
export const PERCENTS = [10, 20, 25, 30, 40, 50, 60, 75] as const;
export const SNAP = 5;
export const MAX_PCT = 95;

export interface Offer {
  price: number;
  pct: number;
}

export type ShopTask =
  /**
   * Geser gunting di pita. `frac` = "diskon ¼ harga" · `pct` = pasang persennya
   * (persen di gunting tidak ditulis, kalau tidak anak cuma menyamakan tulisan) ·
   * `to` = harga sesudah diskon diketahui, persennya dicari.
   */
  | { kind: 'cut'; item: string; price: number; goal: { frac: Frac } | { pct: number } | { to: number } }
  /**
   * Isi satu angka di struk. `knowCut` = potongannya sudah dihitung di langkah
   * sebelumnya. `first`: `price` (harga awal) disembunyikan.
   */
  | { kind: 'bill'; item: string; price: number; pct: number; ask: 'cut' | 'pay' | 'first'; shop?: 'A' | 'B'; knowCut?: true }
  /** Urutkan berat dari yang paling ringan (kg, paling banyak satu desimal). */
  | { kind: 'order'; item: string; kg: number[] }
  /** Harga `kg` kilogram; `price` = harga satu kilogram. */
  | { kind: 'weigh'; item: string; price: number; kg: number }
  /** Toko mana yang lebih murah? Harga bayarnya sudah dihitung. */
  | { kind: 'pick'; item: string; a: Offer; b: Offer }
  /** Buku kas. `modal` = seluruh modal, atau modal SATU barang kalau `each`. */
  | { kind: 'sell'; item: string; modal: number; each?: true; price: number; count: number; ask: 'sales' | 'verdict' | 'net' }
  /** Tempel stiker diskon terbesar yang masih untung. */
  | { kind: 'promo'; item: string; modal: number; price: number; options: number[] };

export interface ShopStep {
  task: ShopTask;
  /** Kalimat langkah ke-2 dst. (langkah pertama = `level.narration`). */
  say?: string;
}

export interface DiscountShopData {
  steps: ShopStep[];
  /** Level pengayaan: tanda "Tantangan" di layar. */
  challenge?: true;
}

export type Task<K extends ShopTask['kind']> = Extract<ShopTask, { kind: K }>;

/* ---------- hitungan ---------- */

export const cutOf = (o: Offer): number => (o.price * o.pct) / 100;
export const payOf = (o: Offer): number => o.price - cutOf(o);
export const salesOf = (t: Task<'sell'>): number => t.price * t.count;
export const modalOf = (t: Task<'sell'>): number => (t.each ? t.modal * t.count : t.modal);
/** > 0 untung, < 0 rugi. */
export const netOf = (t: Task<'sell'>): number => salesOf(t) - modalOf(t);
export const cheaper = (t: Task<'pick'>): 'a' | 'b' => (payOf(t.a) < payOf(t.b) ? 'a' : 'b');
export const lightFirst = (kg: readonly number[]): number[] => [...kg].sort((a, b) => a - b);
/** 1,2 kg = 12 persepuluhan (dibulatkan: 1.2 * 10 di komputer tidak persis 12). */
export const tenths = (kg: number): number => Math.round(kg * 10);
export const bestPromo = (t: Task<'promo'>): number =>
  Math.max(...t.options.filter((pct) => payOf({ price: t.price, pct }) > t.modal));

export function cutTarget(t: Task<'cut'>): number {
  if ('frac' in t.goal) return (100 * t.goal.frac.n) / t.goal.frac.d;
  if ('pct' in t.goal) return t.goal.pct;
  return (100 * (t.price - t.goal.to)) / t.price;
}

/** Jawaban soal yang diketik (rupiah). */
export type FillTask = Task<'bill'> | Task<'weigh'> | Task<'sell'>;
export function fillAnswer(t: FillTask): number {
  if (t.kind === 'weigh') return (t.price * tenths(t.kg)) / 10;
  if (t.kind === 'sell') return t.ask === 'sales' ? salesOf(t) : Math.abs(netOf(t));
  return t.ask === 'cut' ? cutOf(t) : t.ask === 'pay' ? payOf(t) : t.price;
}

/** Pita dibagi berapa: 25% & 75% paling enak dibaca sebagai perempatan. */
export const partsFor = (pct: number): number => (pct % 10 === 0 ? 10 : 4);

/* ---------- salahnya di mana ---------- */

/** Tulisan di layar = persis yang diucapkan. Tanpa hukuman, tanpa digit. */
export const SHOP_LINES = {
  less: 'Potongannya kurang besar. Geser lagi.',
  more: 'Potongannya terlalu besar. Geser balik.',
  dear: 'Masih terlalu mahal. Potong lebih banyak.',
  cheap: 'Jadi terlalu murah. Potong lebih sedikit.',
  notRp: 'Persen itu bagian dari harga, bukan ribuan rupiah.',
  over: 'Kok potongannya lebih besar dari harganya?',
  gotPay: 'Itu yang dibayar. Yang dicari potongannya.',
  gotCut: 'Itu potongannya. Berapa yang harus dibayar?',
  notDown: 'Sesudah diskon, harganya harus turun.',
  notUp: 'Harga awalnya harus lebih mahal.',
  addBack: 'Persennya dihitung dari harga awal, bukan harga sekarang.',
  oneKg: 'Itu harga satu kilogram.',
  oneSold: 'Itu baru satu barang yang laku.',
  gotSales: 'Itu hasil jualnya. Cari selisihnya dengan modal.',
  oneModal: 'Modalnya dihitung untuk semua barang yang laku.',
  fill: 'Belum pas. Coba hitung lagi pelan-pelan.',
  order: 'Masih ada yang lebih ringan dari itu.',
  loss: 'Wah, rugi! Harga jualnya di bawah modal.',
  small: 'Untung, tapi diskonnya masih bisa lebih besar.',
} as const;
export type LineId = keyof typeof SHOP_LINES;

export function cutFault(t: Task<'cut'>, pct: number): LineId {
  const less = pct < cutTarget(t);
  if ('to' in t.goal) return less ? 'dear' : 'cheap';
  return less ? 'less' : 'more';
}

/** Kesalahan khas yang cocok dengan `v` rupiah; hanya dipanggil kalau salah. */
export function fillFault(t: FillTask, v: number): LineId {
  if (t.kind === 'weigh') return v === t.price ? 'oneKg' : 'fill';
  if (t.kind === 'sell') {
    if (t.ask === 'sales') return v === t.price ? 'oneSold' : 'fill';
    if (v === salesOf(t)) return 'gotSales';
    return t.each && v === salesOf(t) - t.modal ? 'oneModal' : 'fill';
  }
  const asRp = t.pct * 1000;
  if (t.ask === 'cut') {
    if (v === payOf(t)) return 'gotPay';
    if (v === asRp) return 'notRp';
    return v > t.price ? 'over' : 'fill';
  }
  if (t.ask === 'pay') {
    if (v === cutOf(t)) return 'gotCut';
    if (v === t.price - asRp) return 'notRp';
    return v >= t.price ? 'notDown' : 'fill';
  }
  const now = payOf(t);
  if (v === now + (now * t.pct) / 100) return 'addBack';
  if (v === now + asRp) return 'notRp';
  return v <= now ? 'notUp' : 'fill';
}

export const promoFault = (t: Task<'promo'>, pct: number): LineId =>
  payOf({ price: t.price, pct }) < t.modal ? 'loss' : 'small';

/** Kalimat umpan balik yang mungkin terdengar di sebuah langkah. */
export function shopLines(t: ShopTask): string[] {
  const L = SHOP_LINES;
  switch (t.kind) {
    case 'cut':
      return 'to' in t.goal ? [L.dear, L.cheap] : [L.less, L.more];
    case 'bill':
      if (t.ask === 'cut') return [L.fill, L.gotPay, L.notRp, L.over];
      if (t.ask === 'pay') return [L.fill, L.gotCut, L.notRp, L.notDown];
      return [L.fill, L.addBack, L.notRp, L.notUp];
    case 'weigh':
      return [L.fill, L.oneKg];
    case 'sell':
      if (t.ask === 'verdict') return [];
      if (t.ask === 'sales') return [L.fill, L.oneSold];
      return t.each ? [L.fill, L.gotSales, L.oneModal] : [L.fill, L.gotSales];
    case 'order':
      return [L.order];
    case 'promo':
      return [L.loss, L.small];
    case 'pick':
      return [];
  }
}

/* ---------- petunjuk (P2): tingkat 1 cara menghitung, tingkat 2 satu langkah ---------- */

/** "10% = Rp4.000", atau "25% = Rp20.000" kalau pitanya dibagi empat. */
function unitTip(o: Offer): [string, string] {
  const n = partsFor(o.pct);
  const one = 100 / n;
  return [`${one}% = ${formatRp(o.price)} ÷ ${n}`, `${one}% = ${formatRp(o.price / n)}`];
}

export function tipOf(t: ShopTask, level: 1 | 2): string {
  const pick = (a: string, b: string) => (level === 1 ? a : b);
  switch (t.kind) {
    case 'cut':
      if ('frac' in t.goal) return pick(`Pitanya dibagi ${t.goal.frac.d}`, `100% ÷ ${t.goal.frac.d} = ${100 / t.goal.frac.d}%`);
      if ('pct' in t.goal) return pick('Satu kotak = 10%', 'Ikuti garis putus-putus');
      return pick(`Potongannya ${formatRp(t.price - t.goal.to)}`, unitTip({ price: t.price, pct: cutTarget(t) })[1]);
    case 'bill': {
      if (t.ask === 'first') {
        const n = partsFor(t.pct);
        const one = 100 / n;
        // Sisa satu bagian saja: petunjuk pertamanya sudah menyebut nilainya.
        const step = 100 - t.pct === one ? `${n} × ${formatRp(t.price / n)}` : `${one}% = ${formatRp(t.price / n)}`;
        return pick(`${100 - t.pct}% = ${formatRp(payOf(t))}`, step);
      }
      if (t.knowCut) return pick('Harga − potongan', `${formatRp(t.price)} − ${formatRp(cutOf(t))}`);
      return pick(unitTip(t)[0], t.ask === 'pay' ? `Potongannya ${formatRp(cutOf(t))}` : unitTip(t)[1]);
    }
    case 'weigh':
      return pick(`0,1 kg = ${formatRp(t.price / 10)}`, `${tenths(t.kg)} × ${formatRp(t.price / 10)}`);
    case 'sell':
      if (t.ask === 'sales') return pick(`2 barang = ${formatRp(t.price * 2)}`, `${t.count} × ${formatRp(t.price)}`);
      if (t.ask === 'verdict') return 'Bandingkan hasil jual dan modal';
      if (t.each) return pick('Hasil jual − semua modal', `Semua modal = ${formatRp(modalOf(t))}`);
      return netOf(t) > 0
        ? pick('Hasil jual − modal', `${formatRp(salesOf(t))} − ${formatRp(modalOf(t))}`)
        : pick('Modal − hasil jual', `${formatRp(modalOf(t))} − ${formatRp(salesOf(t))}`);
    case 'order':
      return pick('1 kg = 1.000 g (gram)', 'Mulai dari yang berkedip');
    case 'promo':
      return pick('Harga jual harus di atas modal', 'Lihat garis modal di pita');
    case 'pick':
      return '';
  }
}
