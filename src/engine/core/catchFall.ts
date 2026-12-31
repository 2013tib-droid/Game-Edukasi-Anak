import { seeded } from '@/engine/core/random';
import type { SceneId } from '@/engine/core/types';

/**
 * TANGKAP BUAH (template `catch-fall`, 2026-12-31) — SATU sumber aturannya.
 *
 * Berkas ini memuat SELURUH permainannya tanpa DOM: jadwal jatuh dari benih,
 * gerak keranjang, aturan tangkap, ayam pemungut, hujan buah, kupu-kupu, dan
 * penyesuaian otomatis. `CatchFall.tsx` cuma memanggil `stepCatch()` tiap
 * bingkai lalu menggambar hasilnya; `scripts/check-catch-levels.mjs`
 * memanggil fungsi yang SAMA dengan pemain tiruan. Jadi yang diperiksa CI
 * persis yang dimainkan anak.
 *
 * SATUAN (tak pernah piksel, supaya sama di semua layar):
 *  - `x` = pecahan lebar daerah main, 0 (kiri) … 1 (kanan).
 *  - `y` = 0 di dahan/awan, 1 di bibir keranjang, 2 di rumput.
 *  - waktu = milidetik permainan (berhenti saat tab disembunyikan).
 *
 * Tidak ada kalah: tak ada nyawa, waktu habis, skor, maupun salah.
 */

export interface CatchFallData {
  /** Benih jadwal jatuhnya (acak-tetap). */
  seed: number;
  /** Banyak buah sampai keranjang penuh. */
  target: number;
  /** Id item registry semua buah yang bisa jatuh, termasuk yang bukan pesanan. */
  fruits: string[];
  /** Kalau diisi: hanya buah ini yang masuk keranjang, lainnya memantul. */
  wanted?: string[];
  /** Lama jatuh dari dahan sampai bibir keranjang. */
  fallMs: number;
  /** Jarak waktu tiba antara dua buah. */
  gapMs: number;
  /** Asal buah: dahan pohon, atau awan (buah yang tak tumbuh di pohon). */
  from: 'pohon' | 'awan';
  /** Sesekali buah emas → hujan buah yang masuk sendiri. */
  gold?: boolean;
  /** Angin: buah melayang miring, daun beterbangan. */
  wind?: boolean;
  /** Kupu-kupu yang diketuk melebarkan keranjang. */
  butterfly?: boolean;
  /** Sesekali dua buah berdekatan yang tiba nyaris bersamaan. */
  pairs?: boolean;
  scene?: SceneId;
}

/** Kalimat yang diucapkan ENGINE di tengah permainan (sekali per level). */
export const CATCH_LINES = {
  gold: 'Ada buah emas! Tangkap!',
  butterfly: 'Ada kupu-kupu! Ketuk, nanti keranjangmu melebar!',
} as const;

/** Id semu buah emas (digambar SVG engine, bukan item registry). */
export const GOLD = 'emas';

/* ---------- Tetapan ---------- */

export const POOL = 14;
export const FIRST_DROP_MS = 1200;
export const RUSTLE_MS = 550;
/** Jatuhan hujan buah. */
export const RAIN_MS = 5000;
const RAIN_COUNT = 6;
const RAIN_FALL_MS = 1200;
export const WIDE_MS = 6000;
export const WIDE_SCALE = 1.45;
/** Buah yang baru lewat bibir keranjang masih boleh ditangkap sebentar. */
const GRACE_MS = 130;
/** Dari bibir keranjang sampai rumput. */
const LAND_MS = 200;
const CAUGHT_MS = 220;
const BOING_MS = 520;
const PICK_MS = 320;
/** Keranjang mendatangi jari: pelan di ujung, tak pernah melompat. */
const FOLLOW_PER_MS = 0.013;
const BASKET_SPEED = 0.0017; // lebar layar per ms
const CHICKEN_SPEED = 0.00075;
const MAX_FALLING = 3;
/** Dua buah yang tibanya lebih rapat dari ini tak boleh berjauhan. */
export const CLOSE_MS = 900;
export const CLOSE_LANES = 2;
/** Penyesuaian otomatis: sesudah tiga buah lolos berturut-turut. */
const EASE_AFTER = 3;
const EASE_FALL = 1.4;
const EASE_GAP = 1.35;
/** `prefers-reduced-motion`: jatuhnya lebih lambat. */
const CALM = 1.25;
const BUTTERFLY_FIRST_MS = 4500;
const BUTTERFLY_AGAIN_MS = 6000;
export const BUTTERFLY_MS = 7000;

/* ---------- Ukuran ---------- */

export interface CatchLayout {
  lanes: number;
  /** Lebar daerah main (px) — di layar sangat lebar tak seluruh panggung. */
  play: number;
  /** Lebar keranjang & buah (px). */
  basketPx: number;
  fruitPx: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Ukuran dari besar panggung. Keranjang ≥ 92 px dan buah ≥ 54 px di mana pun. */
export function layoutFor(width: number, height: number): CatchLayout {
  const play = Math.min(width, 960);
  return {
    lanes: play >= 560 ? 6 : 4,
    play,
    basketPx: Math.round(clamp(Math.min(play * 0.29, height * 0.46), 92, 168)),
    fruitPx: Math.round(clamp(Math.min(play * 0.17, height * 0.2), 54, 92)),
  };
}

/** Tengah kolom ke-`lane` (pecahan lebar daerah main). */
export const laneX = (lane: number, lanes: number) => (lane + 0.5) / lanes;

/** Setengah daerah tangkap: setengah keranjang + setengah buah. */
export const catchHalf = (l: CatchLayout, wide = false) =>
  ((wide ? WIDE_SCALE : 1) * l.basketPx + l.fruitPx) / 2 / l.play;

/* ---------- Keadaan ---------- */

export type FruitPhase = 'idle' | 'rustle' | 'fall' | 'rain' | 'caught' | 'boing' | 'ground' | 'picked';

export interface Fruit {
  /** Tetap seumur level: tiap elemen layar selalu gambar yang sama. */
  item: string;
  phase: FruitPhase;
  /** Lama di fase ini (ms). */
  t: number;
  lane: number;
  /** Tempat mendarat & tempat lepas (beda kalau ada angin). */
  landX: number;
  fromX: number;
  x: number;
  y: number;
  fall: number;
  /** Waktu tiba di bibir keranjang (jam permainan). */
  due: number;
  dir: number;
}

export interface CatchState {
  data: CatchFallData;
  layout: CatchLayout;
  calm: boolean;
  now: number;
  fruits: Fruit[];
  caught: number;
  streak: number;
  misses: number;
  basket: number;
  /** Sisa waktu keranjang lebar (ms). */
  wide: number;
  /** Sisa waktu hujan buah (ms), dan berapa buah hujan yang belum lepas. */
  rain: number;
  rainLeft: number;
  rainDone: boolean;
  chicken: { x: number; dir: number; busy: number; goal: number };
  butterfly: { on: boolean; t: number; dir: number; next: number; x: number; y: number };
  spawned: number;
  goldAt: number;
  lastDue: number;
  lastLane: number;
  lastItem: string;
  /** Jenis buah yang sudah jatuh di putaran ini. */
  used: string[];
  /** Urutan buah kembar terakhir: paling rapat tiap empat buah. */
  lastPair: number;
  wantedSpawned: number;
  decoyRun: number;
  wantedRun: number;
  windDir: number;
  rnd: () => number;
  draw: number[];
  done: boolean;
}

export type CatchEvent =
  | { type: 'spawn'; slot: number; lane: number; due: number; wanted: boolean; fall: number; start: number; eased: boolean }
  | { type: 'catch'; slot: number; item: string; streak: number; rain: boolean }
  | { type: 'gold' }
  | { type: 'gold-seen' }
  | { type: 'boing'; slot: number }
  | { type: 'miss'; slot: number }
  | { type: 'butterfly' }
  | { type: 'rain-end' }
  | { type: 'wide-end' }
  | { type: 'done' };

/**
 * Isi kolam elemen: tiap slot memegang SATU gambar seumur level, jadi buah
 * baru tak pernah perlu mengganti gambar (= tak ada render React per buah).
 * Pesanan mendapat jatah slot terbanyak.
 */
export function poolItems(data: CatchFallData): string[] {
  const out: string[] = data.gold ? [GOLD] : [];
  const wanted = data.wanted ?? [];
  const decoys = data.fruits.filter((f) => !wanted.includes(f));
  const nWanted = wanted.length ? 7 : 0;
  for (let i = 0; i < nWanted; i += 1) out.push(wanted[i % wanted.length]!);
  for (let i = 0; out.length < POOL; i += 1) out.push(decoys[i % decoys.length]!);
  return out;
}

export const isWanted = (data: CatchFallData, item: string) =>
  item === GOLD || !data.wanted || data.wanted.includes(item);

function drawSix(rnd: () => number) {
  return [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];
}

export function createCatch(data: CatchFallData, layout: CatchLayout, calm = false): CatchState {
  const rnd = seeded(data.seed);
  const windDir = rnd() < 0.5 ? -1 : 1;
  // Buah emas = buah keenam, jadi hujannya menutup permainan (8 buah).
  const goldAt = data.gold ? 5 : -1;
  return {
    data,
    layout,
    calm,
    now: 0,
    fruits: poolItems(data).map((item) => ({
      item,
      phase: 'idle',
      t: 0,
      lane: 0,
      landX: 0.5,
      fromX: 0.5,
      x: 0.5,
      y: 0,
      fall: 0,
      due: 0,
      dir: 1,
    })),
    caught: 0,
    streak: 0,
    misses: 0,
    basket: 0.5,
    wide: 0,
    rain: 0,
    rainLeft: 0,
    rainDone: false,
    chicken: { x: 0.08, dir: 1, busy: 0, goal: -1 },
    butterfly: { on: false, t: 0, dir: 1, next: BUTTERFLY_FIRST_MS, x: -1, y: 0.4 },
    spawned: 0,
    goldAt,
    lastDue: -Infinity,
    lastLane: -1,
    lastItem: '',
    used: [],
    lastPair: 0,
    wantedSpawned: 0,
    decoyRun: 0,
    wantedRun: 0,
    windDir,
    rnd,
    draw: drawSix(rnd),
    done: false,
  };
}

const falling = (s: CatchState) => s.fruits.filter((f) => f.phase === 'rustle' || f.phase === 'fall').length;

/** Slot kosong untuk `item`; kalau habis, pinjam yang paling lama di rumput. */
function freeSlot(s: CatchState, item: string): number {
  let ground = -1;
  for (let i = 0; i < s.fruits.length; i += 1) {
    const f = s.fruits[i]!;
    if (f.item !== item) continue;
    if (f.phase === 'idle') return i;
    if (f.phase === 'ground' && (ground < 0 || f.t > s.fruits[ground]!.t)) ground = i;
  }
  return ground;
}

/** Buah apa yang jatuh berikutnya. */
function pickItem(s: CatchState, eased: boolean): string {
  const { data } = s;
  if (data.gold && !s.rainDone && s.spawned >= s.goldAt && data.target - s.caught >= 2) return GOLD;
  const r = s.draw[0]!;
  const r2 = s.draw[1]!;
  const from = (list: string[]) => {
    const fresh = list.length > 1 ? list.filter((x) => x !== s.lastItem) : list;
    return fresh[Math.floor(r2 * fresh.length)]!;
  };
  if (!data.wanted) {
    // Kantong acak: semua jenis buah kebagian dulu sebelum ada yang berulang.
    const fresh = data.fruits.filter((x) => !s.used.includes(x));
    return from(fresh.length ? fresh : data.fruits);
  }
  const decoys = data.fruits.filter((f) => !data.wanted!.includes(f));
  // Pesanan ≥ 60%: buah lain tak pernah dua kali berturut-turut, dan hitungan
  // berjalannya dijaga. Sebaliknya paling lama tiga pesanan berturut-turut,
  // supaya anak benar-benar memilih, bukan menangkap semuanya.
  const share = s.wantedSpawned / (s.spawned + 1);
  const mustWant = eased || s.spawned === 0 || s.decoyRun >= 1 || share < 0.62;
  const want = mustWant || (s.wantedRun < 3 && r < 0.6);
  return want ? from(data.wanted) : from(decoys);
}

/** Kolom tempat buah berikutnya mendarat. `gap` = jarak tiba dari buah sebelumnya. */
function pickLane(s: CatchState, gap: number, eased: boolean): number {
  const n = s.layout.lanes;
  if (eased) {
    // Penyesuaian otomatis: kolom terdekat dengan keranjang.
    return clamp(Math.floor(s.basket * n), 0, n - 1);
  }
  if (s.lastLane < 0) return s.draw[2]! < 0.5 ? n / 2 - 1 : n / 2;
  // Yang jauh hanya boleh kalau waktunya cukup.
  const far = gap < CLOSE_MS ? 1 : gap < 1700 ? Math.min(CLOSE_LANES + 1, n - 1) : Math.min(4, n - 1);
  const options: number[] = [];
  for (let l = 0; l < n; l += 1) {
    const d = Math.abs(l - s.lastLane);
    if (d >= 1 && d <= far) options.push(l);
  }
  // Lebih sering jatuh di LUAR jangkauan keranjang saat ini, supaya anak
  // punya alasan bergerak (keranjang di tengah saja sudah menutup dua kolom).
  const half = catchHalf(s.layout, s.wide > 0);
  const away = options.filter((l) => Math.abs(laneX(l, n) - s.basket) > half);
  const pick = away.length && s.draw[5]! < 0.75 ? away : options;
  return pick[Math.floor(s.draw[2]! * pick.length)]!;
}

function trySpawn(s: CatchState, out: CatchEvent[]): void {
  const { data } = s;
  if (s.rain > 0 || falling(s) >= MAX_FALLING) return;
  const eased = s.misses >= EASE_AFTER;
  const slow = (s.calm ? CALM : 1) * (eased ? EASE_FALL : 1);
  const fall = data.fallMs * slow;
  const pair = !!data.pairs && !eased && s.spawned - s.lastPair >= 4 && s.draw[3]! < 0.3;
  const gap = (pair ? 600 : data.gapMs * (0.92 + s.draw[4]! * 0.16)) * (s.calm ? CALM : 1) * (eased ? EASE_GAP : 1);
  const start = Math.max(FIRST_DROP_MS - RUSTLE_MS, s.lastDue + gap - fall - RUSTLE_MS);
  if (s.now < start) return;

  let item = pickItem(s, eased);
  let slot = freeSlot(s, item);
  if (slot < 0) {
    // Semua elemen buah itu sedang terpakai: ambil buah sejenis lain dulu.
    slot = s.fruits.findIndex((f) => f.phase === 'idle' && f.item !== GOLD && isWanted(data, f.item) === isWanted(data, item));
    if (slot < 0) return;
    item = s.fruits[slot]!.item;
  }
  const due = s.now + RUSTLE_MS + fall;
  const lane = pickLane(s, due - s.lastDue, eased);
  const f = s.fruits[slot]!;
  const x = laneX(lane, s.layout.lanes);
  const drift = data.wind && !s.calm ? 0.17 * s.windDir : 0;
  Object.assign(f, {
    phase: 'rustle',
    t: 0,
    lane,
    landX: x,
    fromX: clamp(x - drift, 0.06, 0.94),
    x: clamp(x - drift, 0.06, 0.94),
    y: 0,
    fall,
    due,
    dir: s.draw[1]! < 0.5 ? -1 : 1,
  });
  const wanted = isWanted(data, item);
  if (item === GOLD) {
    // Kalau yang ini lolos, buah emas datang lagi beberapa buah kemudian.
    s.goldAt = s.spawned + 4;
    out.push({ type: 'gold-seen' });
  }
  if (pair) s.lastPair = s.spawned;
  s.spawned += 1;
  if (wanted) {
    s.wantedSpawned += 1;
    s.wantedRun += 1;
    s.decoyRun = 0;
  } else {
    s.decoyRun += 1;
    s.wantedRun = 0;
  }
  s.lastDue = due;
  s.lastLane = lane;
  s.lastItem = item;
  if (item !== GOLD) s.used = s.used.length >= data.fruits.length ? [item] : [...s.used, item];
  s.draw = drawSix(s.rnd);
  out.push({ type: 'spawn', slot, lane, due, wanted, fall, start: s.now, eased });
}

function stepRain(s: CatchState, dt: number, out: CatchEvent[]): void {
  if (s.rain <= 0) return;
  s.rain -= dt;
  const gap = (RAIN_MS - RAIN_FALL_MS - 200) / RAIN_COUNT;
  const released = RAIN_COUNT - s.rainLeft;
  if (s.rainLeft > 0 && RAIN_MS - s.rain >= 200 + released * gap) {
    let slot = s.fruits.findIndex((f, i) => f.phase === 'idle' && f.item !== GOLD && i % 5 === released % 5);
    if (slot < 0) slot = s.fruits.findIndex((f) => f.phase === 'idle' && f.item !== GOLD);
    if (slot < 0) slot = s.fruits.findIndex((f) => f.phase === 'ground' && f.item !== GOLD);
    if (slot >= 0) {
      const x = 0.08 + 0.84 * s.rnd();
      Object.assign(s.fruits[slot]!, { phase: 'rain', t: 0, fromX: x, x, landX: x, y: 0, fall: RAIN_FALL_MS, due: s.now + RAIN_FALL_MS });
      s.rainLeft -= 1;
    }
  }
  if (s.rain <= 0) {
    s.rain = 0;
    s.lastDue = s.now + 900;
    out.push({ type: 'rain-end' });
    finishIfFull(s, out);
  }
}

function land(s: CatchState, i: number, out: CatchEvent[], rain: boolean): void {
  const f = s.fruits[i]!;
  f.phase = 'caught';
  f.t = 0;
  s.caught += 1;
  if (!rain) {
    s.streak += 1;
    s.misses = 0;
  }
  out.push({ type: 'catch', slot: i, item: f.item, streak: rain ? s.streak + (RAIN_COUNT - s.rainLeft) : s.streak, rain });
  if (f.item === GOLD) {
    s.rain = RAIN_MS;
    s.rainLeft = RAIN_COUNT;
    s.rainDone = true;
    out.push({ type: 'gold' });
  }
  finishIfFull(s, out);
}

/** Keranjang penuh = selesai — tapi hujan buahnya dibiarkan habis dulu. */
function finishIfFull(s: CatchState, out: CatchEvent[]): void {
  if (s.done || s.rain > 0 || s.caught < s.data.target) return;
  s.done = true;
  out.push({ type: 'done' });
}

function stepFruit(s: CatchState, i: number, dt: number, out: CatchEvent[]): void {
  const f = s.fruits[i]!;
  if (f.phase === 'idle') return;
  f.t += dt;
  if (f.phase === 'rustle') {
    if (f.t < RUSTLE_MS) return;
    f.phase = 'fall';
    f.t -= RUSTLE_MS;
  }
  if (f.phase === 'fall') {
    const u = f.t / f.fall;
    if (u < 1) {
      // Sedikit dipercepat: lepas pelan, tiba lebih cepat.
      f.y = 0.55 * u + 0.45 * u * u;
      const e = 1 - (1 - u) * (1 - u);
      const sway = s.calm ? 0 : Math.sin(u * Math.PI * 3) * 0.012 * f.dir * (1 - u * 0.6);
      f.x = f.fromX + (f.landX - f.fromX) * e + sway;
      return;
    }
    f.x = f.landX;
    f.y = 1 + (f.t - f.fall) / LAND_MS;
    const near = Math.abs(f.landX - s.basket) <= catchHalf(s.layout, s.wide > 0);
    if (near && !s.done) {
      if (isWanted(s.data, f.item)) {
        land(s, i, out, false);
      } else {
        f.phase = 'boing';
        f.t = 0;
        f.fromX = f.landX;
        const away = Math.abs(f.landX - s.basket) < 0.02 ? f.dir : Math.sign(f.landX - s.basket);
        f.landX = clamp(f.fromX + away * 0.2, 0.05, 0.95);
        // Di tepi layar pantulannya berbalik ke arah tengah.
        if (Math.abs(f.landX - f.fromX) < 0.1) f.landX = clamp(f.fromX - away * 0.24, 0.05, 0.95);
        out.push({ type: 'boing', slot: i });
      }
      return;
    }
    if (f.t < f.fall + Math.max(GRACE_MS, LAND_MS)) return;
    f.phase = 'ground';
    f.t = 0;
    f.y = 2;
    if (isWanted(s.data, f.item)) {
      s.misses += 1;
      s.streak = 0;
      out.push({ type: 'miss', slot: i });
    }
    return;
  }
  if (f.phase === 'rain') {
    const u = Math.min(1, f.t / f.fall);
    f.y = u;
    f.x = f.fromX + (s.basket - f.fromX) * u * u;
    if (u >= 1) {
      if (s.done) f.phase = 'idle';
      else land(s, i, out, true);
    }
    return;
  }
  if (f.phase === 'caught') {
    if (f.t >= CAUGHT_MS) f.phase = 'idle';
    return;
  }
  if (f.phase === 'boing') {
    const total = BOING_MS + LAND_MS;
    const k = Math.min(1, f.t / total);
    f.x = f.fromX + (f.landX - f.fromX) * k;
    if (f.t < BOING_MS) {
      const v = f.t / BOING_MS;
      f.y = 1 - 0.9 * v * (1 - v);
    } else f.y = 1 + (f.t - BOING_MS) / LAND_MS;
    if (k >= 1) {
      f.phase = 'ground';
      f.t = 0;
      f.y = 2;
    }
    return;
  }
  if (f.phase === 'picked' && f.t >= PICK_MS) f.phase = 'idle';
}

/** Ayam berlari ke buah yang paling lama tergeletak, lalu memungutnya. */
function stepChicken(s: CatchState, dt: number): void {
  const c = s.chicken;
  if (c.busy > 0) {
    c.busy = Math.max(0, c.busy - dt);
    return;
  }
  if (c.goal < 0 || s.fruits[c.goal]!.phase !== 'ground') {
    c.goal = -1;
    let oldest = 400; // biarkan buahnya memantul dulu
    s.fruits.forEach((f, i) => {
      if (f.phase === 'ground' && f.t > oldest) {
        oldest = f.t;
        c.goal = i;
      }
    });
    if (c.goal < 0) return;
  }
  const f = s.fruits[c.goal]!;
  const gap = f.x - c.x;
  if (Math.abs(gap) > 0.005) c.dir = Math.sign(gap);
  const move = CHICKEN_SPEED * dt;
  if (Math.abs(gap) <= move) {
    c.x = f.x;
    c.busy = PICK_MS + 120;
    f.phase = 'picked';
    f.t = 0;
    c.goal = -1;
  } else c.x += Math.sign(gap) * move;
}

function stepButterfly(s: CatchState, dt: number, out: CatchEvent[]): void {
  if (s.wide > 0) {
    s.wide -= dt;
    if (s.wide <= 0) {
      s.wide = 0;
      s.butterfly.next = s.now + BUTTERFLY_AGAIN_MS;
      out.push({ type: 'wide-end' });
    }
  }
  if (!s.data.butterfly) return;
  const b = s.butterfly;
  if (!b.on) {
    if (s.wide > 0 || s.rain > 0 || s.now < b.next) return;
    b.on = true;
    b.t = 0;
    b.dir = -b.dir;
    out.push({ type: 'butterfly' });
  }
  b.t += dt;
  const u = b.t / BUTTERFLY_MS;
  b.x = b.dir > 0 ? -0.1 + 1.2 * u : 1.1 - 1.2 * u;
  b.y = 0.42 + (s.calm ? 0 : Math.sin(u * Math.PI * 5) * 0.09);
  if (u >= 1) {
    b.on = false;
    b.next = s.now + BUTTERFLY_AGAIN_MS;
  }
}

/** Kupu-kupu diketuk: keranjang melebar. `false` kalau tak ada kupu-kupu. */
export function tapButterfly(s: CatchState): boolean {
  if (!s.butterfly.on || s.done) return false;
  s.butterfly.on = false;
  s.wide = WIDE_MS;
  return true;
}

/**
 * Majukan permainan `dt` ms. `finger` = tempat jari (pecahan lebar daerah
 * main), `null` kalau belum pernah menyentuh. `speed` cuma untuk pemain
 * tiruan di pemeriksa CI.
 */
export function stepCatch(s: CatchState, dt: number, finger: number | null, speed = 1): CatchEvent[] {
  const out: CatchEvent[] = [];
  s.now += dt;
  if (finger !== null) {
    const half = ((s.wide > 0 ? WIDE_SCALE : 1) * s.layout.basketPx) / 2 / s.layout.play;
    const goal = clamp(finger, half, 1 - half);
    const step = (goal - s.basket) * (1 - Math.exp(-dt * FOLLOW_PER_MS * speed));
    const max = BASKET_SPEED * speed * dt;
    s.basket += clamp(step, -max, max);
  }
  stepRain(s, dt, out);
  if (!s.done) {
    stepButterfly(s, dt, out);
    trySpawn(s, out);
  }
  for (let i = 0; i < s.fruits.length; i += 1) stepFruit(s, i, dt, out);
  stepChicken(s, dt);
  return out;
}

/* ---------- Aturan isi (dipakai config & pemeriksa CI) ---------- */

/** Buah yang mirip warna atau bentuknya di HP: tak boleh satu layar saat ada pesanan. */
export const LOOK_ALIKE: [string, string][] = [
  ['orange', 'lemon'],
  ['apple', 'cherry'],
  ['apple', 'strawberry'],
  ['cherry', 'strawberry'],
  ['mango', 'pear'],
  ['watermelon', 'avocado'],
  // Tambahan sesudah melihat seninya berdampingan (sama-sama kuning / hijau).
  ['banana', 'lemon'],
  ['mango', 'lemon'],
  ['pear', 'avocado'],
  ['mango', 'avocado'],
];

/** Buah yang di dunia nyata tak tumbuh di pohon: hanya boleh datang dari awan. */
export const NOT_ON_TREE = ['watermelon', 'pineapple', 'strawberry'];
