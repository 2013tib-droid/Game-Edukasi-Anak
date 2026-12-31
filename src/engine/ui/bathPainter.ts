import {
  BATH_BODY,
  CLEAN_AT,
  GRID,
  IDLE_MS,
  brushPx,
  faceSpots,
  mudBlobs,
  type BathStage,
  type BathWho,
  type MudBlob,
} from '@/engine/core/bath';
import { seeded } from '@/engine/core/random';

/**
 * PELUKIS MANDI BUSA — semua yang bergerak di panggung, di luar React.
 *
 * MENGGOSOK = MENGHAPUS SAJA. Tiap tahap punya dua lapis `<canvas>` sebesar
 * gambarnya: `under` (yang akan muncul) dan `cover` (yang digosok habis).
 *
 *   gosok : cover = hewan berlumpur · under = hewan penuh busa
 *   siram : cover = busa            · under = tetes air
 *   handuk: cover = tetes air       · under = kosong (hewannya sendiri)
 *
 * Semua isinya dilukis SEKALI saat gambar siap (`layout`), termasuk pemotongan
 * mengikuti badan hewan. Selama jari bergerak yang terjadi cuma satu goresan
 * `destination-out` per frame di `cover`. Versi pertama menumbuhkan busa
 * gelembung demi gelembung dan memotongnya satu-satu: ±29 salinan antar-canvas
 * per frame, dan di HP pemilik terasa tersendat (2026-12-31). JANGAN
 * mengembalikan `drawImage(canvas)` ke jalur gosok.
 *
 * Partikel (air jatuh, busa kecil, kilau) punya canvas sendiri sebesar
 * panggung. Denyut petunjuk & busa yang memudar = kelas CSS (kerja GPU).
 *
 * SATU loop `requestAnimationFrame`. Pointer event cuma mencatat posisi; garis
 * antar posisi digores utuh, jadi gosokan cepat tak berlubang. React baru
 * diberi tahu saat sebuah tahap selesai (`onDone`).
 *
 * Kemajuan = titik periksa yang sudah kena kuas (kisi ±16×16 di dalam badan),
 * BUKAN hasil membaca canvas: `getImageData` dipanggil sekali saat gambar siap.
 */

export type WashStage = Exclude<BathStage, 'hias'>;

export interface PainterHooks {
  /** Kemajuan tahap 0..1 (1 = selesai). */
  onProgress(p: number): void;
  /** Tahapnya selesai, sesudah sapuan kilau. */
  onDone(): void;
  /** Jari sedang bekerja / berhenti — untuk bunyi & goyang geli. */
  onRub(active: boolean): void;
  /** Alat (spons, pancuran, handuk) pindah; koordinat panggung. */
  onTool(x: number, y: number, held: boolean): void;
  /** Tangan petunjuk; `null` = sembunyikan. */
  onHint(at: { x: number; y: number } | null): void;
  /** Gelembung besar pecah disentuh; koordinat panggung. */
  onPop(x: number, y: number): void;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Point {
  nx: number;
  ny: number;
  hit: boolean;
}

interface Particle {
  on: boolean;
  kind: 'air' | 'busa' | 'bintang';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
}

const MAX_PARTICLES = 40;
/** Piksel tiap lapis paling banyak: tablet besar tak perlu lebih tajam dari ini. */
const MAX_PIXELS = 800_000;
/** Canvas partikel dibersihkan tiap frame, jadi sengaja lebih kasar. */
const MAX_SPARK_PIXELS = 420_000;
const FINISH_MS = 520;
const RUB_HOLD_MS = 130;

type Ctx = CanvasRenderingContext2D;

function layer(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')!];
}

/** Kuas bulat berpinggir lembut. */
function softSprite(core = 0.62): HTMLCanvasElement {
  const [c, g] = layer(128, 128);
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(core, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}

/** Gelembung busa: putih kebiruan, bertepi biru muda, bersorot. */
function bubbleSprite(): HTMLCanvasElement {
  const [c, g] = layer(96, 96);
  const grad = g.createRadialGradient(40, 36, 4, 48, 48, 45);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.62, 'rgba(244,251,255,0.98)');
  grad.addColorStop(0.88, 'rgba(206,234,250,0.98)');
  grad.addColorStop(1, 'rgba(150,204,236,0.95)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(48, 48, 45, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(122,186,224,0.75)';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  g.ellipse(34, 30, 11, 7, -0.7, 0, Math.PI * 2);
  g.fill();
  return c;
}

/** Setetes air menempel di badan. */
function dropSprite(): HTMLCanvasElement {
  const [c, g] = layer(64, 80);
  g.beginPath();
  g.moveTo(32, 4);
  g.bezierCurveTo(44, 26, 58, 38, 58, 52);
  g.arc(32, 52, 26, 0, Math.PI);
  g.bezierCurveTo(6, 38, 20, 26, 32, 4);
  g.closePath();
  const grad = g.createLinearGradient(0, 0, 0, 80);
  grad.addColorStop(0, 'rgba(200,238,255,0.92)');
  grad.addColorStop(1, 'rgba(84,178,236,0.95)');
  g.fillStyle = grad;
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(38,120,190,0.85)';
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  g.ellipse(22, 50, 6, 10, 0.35, 0, Math.PI * 2);
  g.fill();
  return c;
}

function starSprite(): HTMLCanvasElement {
  const [c, g] = layer(64, 64);
  g.translate(32, 32);
  g.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 ? 7 : 29;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fillStyle = '#fff';
  g.strokeStyle = 'rgba(255,196,60,0.95)';
  g.lineWidth = 4;
  g.lineJoin = 'round';
  g.stroke();
  g.fill();
  return c;
}

export class BathPainter {
  private spark: Ctx;
  private under: Ctx;
  private cover: Ctx;
  private raf = 0;
  private last = 0;
  /** Piksel canvas per piksel CSS: lapis gambar & partikel. */
  private dpr = 1;
  private sparkDpr = 1;
  private stageW = 0;
  private stageH = 0;
  /** Gambar utuh di panggung (piksel CSS). */
  rect: Rect = { x: 0, y: 0, w: 1, h: 1 };
  /** Kotak badan di dalam gambar (0..1). */
  private box: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private body: HTMLImageElement | HTMLCanvasElement | null = null;
  private alpha: { w: number; h: number; a: Uint8Array } | null = null;

  /** Lukisan jadi, dibuat sekali per ukuran layar. */
  private art: { dirty: HTMLCanvasElement; foam: HTMLCanvasElement; wet: HTMLCanvasElement } | null = null;
  private bubble = bubbleSprite();
  private drop = dropSprite();
  private star = starSprite();

  private stage: WashStage | null = null;
  private points: Point[] = [];
  private hits = 0;
  private r = 30;
  private phase: 'main' | 'finish' | 'idle' = 'idle';
  private finishAge = 0;
  private fade: { age: number; ms: number; done: () => void } | null = null;
  /** Titik garis gosokan yang belum digores ke `cover` (piksel panggung). */
  private trail: [number, number, number, number][] = [];
  private shown = -1;
  /** Jarak gosokan sejak tonjolan busa terakhir. */
  private gap = 0;
  private lastPuff = 0;

  private pointers = new Map<number, { x: number; y: number; queue: [number, number][] }>();
  private lastWork = 0;
  private rubbing = false;
  private sparked = false;
  private hinting = false;
  private parts: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
    on: false,
    kind: 'air',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: 0,
    age: 0,
    life: 1,
  }));
  private big = { on: false, x: 0, y: 0, r: 36, sway: 0, next: 0 };
  private rnd: () => number;
  private blobs: MudBlob[];

  constructor(
    layers: { under: HTMLCanvasElement; cover: HTMLCanvasElement; spark: HTMLCanvasElement },
    private who: BathWho,
    seed: number,
    private bigEl: HTMLElement | null,
    private reduced: boolean,
    /** Ruang kosong di atas kepala (piksel); lebih lega kalau nanti bertopi. */
    private headroom: number,
    private hooks: PainterHooks,
  ) {
    this.under = layers.under.getContext('2d')!;
    this.cover = layers.cover.getContext('2d')!;
    this.spark = layers.spark.getContext('2d')!;
    this.rnd = seeded(seed ^ 0x5bd1e995);
    this.blobs = mudBlobs(who, seed);
  }

  /* ---------- Siapkan ---------- */

  /** Gambar badannya siap (atau emoji cadangan, kalau filenya gagal dimuat). */
  setBody(src: HTMLImageElement | HTMLCanvasElement): void {
    this.body = src;
    const iw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
    const ih = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
    const k = 96 / Math.max(iw, ih);
    const [c] = layer(iw * k, ih * k);
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(src, 0, 0, c.width, c.height);
    const data = g.getImageData(0, 0, c.width, c.height).data;
    const a = new Uint8Array(c.width * c.height);
    for (let i = 0; i < a.length; i += 1) a[i] = data[i * 4 + 3]!;
    this.alpha = { w: c.width, h: c.height, a };
    // Kotak badan: baris/kolom yang isinya ≥ 3 piksel (serpih halus tepi gambar
    // singa tidak ikut mengecilkan hewannya).
    const solid = (n: number, m: number, at: (i: number, j: number) => number): [number, number] => {
      let lo = n;
      let hi = -1;
      for (let i = 0; i < n; i += 1) {
        let c2 = 0;
        for (let j = 0; j < m; j += 1) if (at(i, j) > 140) c2 += 1;
        if (c2 >= 3) {
          lo = Math.min(lo, i);
          hi = i;
        }
      }
      return hi < 0 ? [0, n] : [lo, hi + 1];
    };
    const [x0, x1] = solid(c.width, c.height, (i, j) => a[j * c.width + i]!);
    const [y0, y1] = solid(c.height, c.width, (i, j) => a[i * c.width + j]!);
    this.box = { x: x0 / c.width, y: y0 / c.height, w: (x1 - x0) / c.width, h: (y1 - y0) / c.height };
  }

  private alphaAt(nx: number, ny: number): number {
    const m = this.alpha;
    if (!m || nx < 0 || ny < 0 || nx >= 1 || ny >= 1) return 0;
    return m.a[Math.floor(ny * m.h) * m.w + Math.floor(nx * m.w)]!;
  }

  /** Ukuran panggung berubah (atau pertama kali): hewannya dibuat sebesar mungkin. */
  layout(w: number, h: number): Rect {
    if (!this.body || w < 40 || h < 40) return this.rect;
    this.stageW = w;
    this.stageH = h;
    const [sw, sh] = BATH_BODY[this.who].size;
    const vehicle = !BATH_BODY[this.who].face;
    const padX = 8;
    const padTop = this.headroom;
    const padBottom = 12;
    const maxW = Math.min(w - padX * 2, vehicle ? 580 : 620);
    const k = Math.min(maxW / (sw * this.box.w), (h - padTop - padBottom) / (sh * this.box.h));
    const rw = sw * k;
    const rh = sh * k;
    this.rect = {
      w: rw,
      h: rh,
      x: w / 2 - (this.box.x + this.box.w / 2) * rw,
      // Hewan di tengah ruang; kendaraan pendek-lebar berdiri di jalan, bukan
      // melayang di atas atap rumah.
      y: vehicle
        ? h - padBottom - (this.box.y + this.box.h) * rh
        : padTop + (h - padTop - padBottom) / 2 - (this.box.y + this.box.h / 2) * rh,
    };
    this.r = brushPx(this.box.w * rw, this.box.h * rh) / 2;
    this.dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (rw * rh)));
    this.sparkDpr = Math.min(this.dpr, Math.sqrt(MAX_SPARK_PIXELS / (w * h)));
    this.spark.canvas.width = Math.round(w * this.sparkDpr);
    this.spark.canvas.height = Math.round(h * this.sparkDpr);

    // Yang sudah digosok harus tetap tergosok sesudah HP diputar.
    const was = this.stage ? layer(this.cover.canvas.width, this.cover.canvas.height) : null;
    was?.[1].drawImage(this.cover.canvas, 0, 0);
    const lw = Math.round(rw * this.dpr);
    const lh = Math.round(rh * this.dpr);
    for (const g of [this.under, this.cover]) {
      g.canvas.width = lw;
      g.canvas.height = lh;
      Object.assign(g.canvas.style, { left: `${this.rect.x}px`, top: `${this.rect.y}px`, width: `${rw}px`, height: `${rh}px` });
    }
    this.paintArt(lw, lh);
    if (was) {
      this.put(this.under, this.stage === 'gosok' ? this.art!.foam : this.stage === 'siram' ? this.art!.wet : null);
      this.put(this.cover, was[0]);
    }
    return this.rect;
  }

  private put(g: Ctx, src: HTMLCanvasElement | null): void {
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    if (src) g.drawImage(src, 0, 0, g.canvas.width, g.canvas.height);
  }

  /** Tiga lukisan yang dipakai semua tahap. Mahal, tapi cuma sekali. */
  private paintArt(w: number, h: number): void {
    const u = Math.sqrt(w * h);
    // Topeng: badan hewannya, dengan mata & mulut dilubangi lembut.
    const [mask, mg] = layer(w, h);
    mg.drawImage(this.body!, 0, 0, w, h);
    mg.globalCompositeOperation = 'destination-out';
    const hole = softSprite();
    for (const f of faceSpots(this.who)) {
      const rr = f.r * u * 1.12;
      mg.drawImage(hole, f.x * w - rr, f.y * h - rr, rr * 2, rr * 2);
    }
    // Topeng busa dikikis ke dalam, supaya garis luar hewannya tetap terlihat:
    // irisan gambarnya sendiri yang digeser ke delapan arah.
    const [inner, ig] = layer(w, h);
    ig.drawImage(mask, 0, 0);
    ig.globalCompositeOperation = 'destination-in';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ig.drawImage(this.body!, Math.cos(a) * u * 0.014, Math.sin(a) * u * 0.014, w, h);
    }

    // Lumpur ditaruh di atas SALINAN hewannya, jadi lapisnya padat dan busa di
    // bawahnya tak menembus sebelum digosok.
    const [mud, dg] = layer(w, h);
    this.paintMud(mud, dg, mask);
    const [dirty, cg] = layer(w, h);
    cg.drawImage(this.body!, 0, 0, w, h);
    cg.drawImage(mud, 0, 0);

    // Acak-tetap per hewan: memutar HP tidak mengocok ulang busanya.
    const rnd = seeded(this.blobs.length * 977 + Math.round(this.blobs[0]!.x * 1e5));
    const r = this.r * this.dpr;
    const [foam, fg] = layer(w, h);
    fg.fillStyle = '#f3faff';
    fg.fillRect(0, 0, w, h);
    const step = r * 0.36;
    const spots: [number, number, number][] = [];
    for (let y = 0; y < h + step; y += step)
      for (let x = 0; x < w + step; x += step)
        spots.push([x + (rnd() - 0.5) * step * 1.5, y + (rnd() - 0.5) * step * 1.5, r * (0.16 + rnd() * rnd() * 0.36)]);
    // Besar di belakang, kecil di depan.
    spots.sort((a, b) => b[2] - a[2]);
    for (const [x, y, q] of spots) {
      if (this.alphaAt(x / w, y / h) > 20) fg.drawImage(this.bubble, x - q, y - q, q * 2, q * 2);
    }
    fg.globalCompositeOperation = 'destination-in';
    fg.drawImage(inner, 0, 0);

    const [wet, wg] = layer(w, h);
    const gap = r * 0.62;
    for (let y = gap / 2; y < h; y += gap)
      for (let x = gap / 2; x < w; x += gap) {
        if (rnd() < 0.3) continue;
        this.addDrop(wg, x + (rnd() - 0.5) * gap * 0.8, y + (rnd() - 0.5) * gap * 0.8, r * (0.24 + rnd() * 0.18), u);
      }
    this.art = { dirty, foam, wet };
  }

  private paintMud(c: HTMLCanvasElement, g: Ctx, mask: HTMLCanvasElement): void {
    const u = Math.sqrt(c.width * c.height);
    // Debu tipis di seluruh badan: bagian yang belum digosok selalu kelihatan.
    g.fillStyle = 'rgba(122,82,42,0.42)';
    g.fillRect(0, 0, c.width, c.height);
    for (const b of this.blobs) {
      const cx = b.x * c.width;
      const cy = b.y * c.height;
      const r = b.r * u;
      const n = b.lobes.length;
      const pt = (i: number, k = 1): [number, number] => {
        const a = (i / n) * Math.PI * 2;
        return [cx + Math.cos(a) * r * b.lobes[i % n]! * k, cy + Math.sin(a) * r * b.lobes[i % n]! * k];
      };
      const outline = (k: number) => {
        g.beginPath();
        for (let i = 0; i <= n; i += 1) {
          const [x1, y1] = pt(i, k);
          const [x2, y2] = pt(i + 1, k);
          if (i === 0) g.moveTo((x1 + x2) / 2, (y1 + y2) / 2);
          else g.quadraticCurveTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2);
        }
        g.closePath();
      };
      g.lineJoin = 'round';
      g.lineWidth = Math.max(3, u * 0.014);
      g.strokeStyle = '#4a2c14';
      g.fillStyle = '#7a4a22';
      outline(1);
      g.stroke();
      g.fill();
      for (const [a, d, s] of b.drops) {
        g.beginPath();
        g.arc(cx + Math.cos(a) * r * d, cy + Math.sin(a) * r * d, r * s, 0, Math.PI * 2);
        g.stroke();
        g.fill();
      }
      g.fillStyle = '#935c2d';
      outline(0.72);
      g.fill();
      g.fillStyle = 'rgba(214,160,104,0.75)';
      g.beginPath();
      g.ellipse(cx - r * 0.3, cy - r * 0.36, r * 0.22, r * 0.11, -0.6, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(mask, 0, 0);
    g.globalCompositeOperation = 'source-over';
  }

  /* ---------- Tahap ---------- */

  begin(stage: WashStage): void {
    this.stage = stage;
    this.phase = 'main';
    this.hits = 0;
    this.points = [];
    this.trail = [];
    this.shown = -1;
    const { box, rect, art } = this;
    if (!art) return;
    this.put(this.under, stage === 'gosok' ? art.foam : stage === 'siram' ? art.wet : null);
    this.put(this.cover, stage === 'gosok' ? art.dirty : stage === 'siram' ? art.foam : art.wet);
    const cell = Math.max(box.w * rect.w, box.h * rect.h) / GRID;
    const u = Math.sqrt(rect.w * rect.h);
    const spots = faceSpots(this.who);
    for (let y = box.y * rect.h + cell / 2; y < (box.y + box.h) * rect.h; y += cell)
      for (let x = box.x * rect.w + cell / 2; x < (box.x + box.w) * rect.w; x += cell) {
        const nx = x / rect.w;
        const ny = y / rect.h;
        if (this.alphaAt(nx, ny) < 140) continue;
        if (spots.some((s) => Math.hypot(s.x * rect.w - x, s.y * rect.h - y) < s.r * u)) continue;
        this.points.push({ nx, ny, hit: false });
      }
    this.lastWork = performance.now();
    this.big.next = performance.now() + 2200;
    this.report(0);
    this.start();
  }

  /** Busa/tetes yang tersisa beterbangan, badannya jadi bersih mengilap. */
  shed(done: () => void): void {
    if (this.reduced) {
      this.clearAll();
      done();
      return;
    }
    this.under.canvas.classList.add('bb-canvas--gone');
    this.fade = { age: 0, ms: 620, done };
    for (let i = 0; i < 16; i += 1) {
      const p = this.points[Math.floor(this.rnd() * this.points.length)];
      if (!p) break;
      const x = this.rect.x + p.nx * this.rect.w;
      const y = this.rect.y + p.ny * this.rect.h;
      const a = Math.atan2(y - this.stageH / 2, x - this.stageW / 2);
      const foam = this.stage === 'gosok';
      this.spawn(foam ? 'busa' : 'air', x, y, Math.cos(a) * 190, Math.sin(a) * 150 - 90, foam ? this.r * 0.3 : 2.6, 0.7);
    }
    this.start();
  }

  private clearAll(): void {
    this.put(this.under, null);
    this.put(this.cover, null);
    this.under.canvas.classList.remove('bb-canvas--gone');
  }

  private report(p: number): void {
    const pct = Math.floor(p * 100);
    if (pct === this.shown) return;
    this.shown = pct;
    this.hooks.onProgress(p);
  }

  /* ---------- Jari ---------- */

  down(id: number, x: number, y: number): void {
    this.popBig(x, y);
    this.pointers.set(id, { x, y, queue: [[x, y]] });
    this.hooks.onTool(x, y, true);
    this.start();
  }

  move(id: number, x: number, y: number): void {
    const p = this.pointers.get(id);
    if (!p) return;
    p.queue.push([x, y]);
  }

  up(id: number): void {
    const p = this.pointers.get(id);
    if (!p) return;
    // Titik terakhir tetap dikerjakan sebelum jarinya dianggap pergi.
    this.drain(p);
    this.pointers.delete(id);
    if (this.pointers.size === 0) this.hooks.onTool(p.x, p.y, false);
  }

  private drain(p: { x: number; y: number; queue: [number, number][] }): void {
    for (const [x, y] of p.queue) {
      this.popBig(x, y);
      this.work(p.x, p.y, x, y);
      p.x = x;
      p.y = y;
    }
    p.queue.length = 0;
  }

  /** Alatnya bekerja sepanjang garis (x0, y0) → (x, y), piksel panggung. */
  private work(x0: number, y0: number, x: number, y: number): void {
    if (this.phase !== 'main' || !this.stage) return;
    const { r, rect, box } = this;
    const reach = this.stage === 'siram' ? r * 3 : 0;
    const L = rect.x + box.x * rect.w - r;
    const T = rect.y + box.y * rect.h - r;
    const out =
      Math.max(x0, x) < L ||
      Math.min(x0, x) > L + box.w * rect.w + r * 2 ||
      Math.max(y0, y) + reach < T ||
      Math.min(y0, y) > T + box.h * rect.h + r * 2;
    if (out) return;
    this.lastWork = performance.now();
    let fresh = 0;
    // Air jatuh lurus di bawah pancuran: garis yang sama, empat kali lebih rendah.
    for (let k = 0; k < (reach ? 4 : 1); k += 1) {
      const dy = reach ? r * (0.35 + k * 0.72) : 0;
      this.trail.push([x0, y0 + dy, x, y + dy]);
      fresh += this.touch(x0, y0 + dy, x, y + dy);
    }
    this.hits += fresh;
    if (this.stage === 'gosok') this.puff(x, y);
    if (this.hits >= this.points.length * CLEAN_AT) this.finish();
  }

  /** Tandai titik periksa yang jaraknya ke garis kurang dari kuas. */
  private touch(x0: number, y0: number, x1: number, y1: number): number {
    const { rect } = this;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = dx * dx + dy * dy;
    const near = (this.r * 0.92) ** 2;
    let fresh = 0;
    for (const p of this.points) {
      if (p.hit) continue;
      const px = rect.x + p.nx * rect.w - x0;
      const py = rect.y + p.ny * rect.h - y0;
      const t = len ? Math.max(0, Math.min(1, (px * dx + py * dy) / len)) : 0;
      if ((px - dx * t) ** 2 + (py - dy * t) ** 2 > near) continue;
      p.hit = true;
      fresh += 1;
      if (this.stage === 'siram' && this.rnd() < 0.3)
        this.spawn('busa', px + x0, py + y0, (this.rnd() - 0.5) * 90, this.rnd() * 90, this.r * (0.16 + this.rnd() * 0.18), 0.6 + this.rnd() * 0.4);
    }
    return fresh;
  }

  /** Gelembung kecil meletik dari spons — yang membuat busanya terasa hidup. */
  private puff(x: number, y: number): void {
    const now = performance.now();
    if (now - this.lastPuff < 55) return;
    this.lastPuff = now;
    const a = this.rnd() * Math.PI * 2;
    this.spawn('busa', x + Math.cos(a) * this.r * 0.7, y + Math.sin(a) * this.r * 0.7, Math.cos(a) * 120, Math.sin(a) * 90 - 110, this.r * (0.14 + this.rnd() * 0.2), 0.5 + this.rnd() * 0.3);
  }

  /** Hapus `cover` sepanjang garis yang terkumpul: dua goresan, sekali per frame. */
  private rub(): void {
    if (!this.trail.length) return;
    const { cover: g, rect, dpr, r } = this;
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    for (const [x0, y0, x1, y1] of this.trail) {
      g.moveTo((x0 - rect.x) * dpr, (y0 - rect.y) * dpr);
      // Titik yang diam pun digores: panjang nol tidak digambar sebagian browser.
      g.lineTo((x1 - rect.x) * dpr + 0.01, (y1 - rect.y) * dpr);
    }
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = r * 2 * dpr;
    g.stroke();
    g.strokeStyle = '#000';
    g.lineWidth = r * 1.76 * dpr;
    g.stroke();
    if (this.stage === 'gosok') {
      // Tepi busa bergelombang, bukan garis lurus bekas penghapus. Semua
      // tonjolannya satu path, jadi tetap satu gambar per frame.
      g.fillStyle = '#000';
      g.beginPath();
      for (const [x0, y0, x1, y1] of this.trail) {
        this.gap += Math.hypot(x1 - x0, y1 - y0);
        const n = Math.min(24, Math.floor(this.gap / (r * 0.26)));
        if (n) this.gap = 0;
        for (let i = 1; i <= n; i += 1) {
          // Ke kiri-kanan arah gosokan: di situlah tepinya.
          const a = Math.atan2(y1 - y0, x1 - x0) + (i % 2 ? 1 : -1) * (Math.PI / 2) + (this.rnd() - 0.5);
          const q = r * (0.24 + this.rnd() * 0.2) * dpr;
          const x = (x0 + ((x1 - x0) * i) / n - rect.x + Math.cos(a) * r * 0.86) * dpr;
          const y = (y0 + ((y1 - y0) * i) / n - rect.y + Math.sin(a) * r * 0.86) * dpr;
          g.moveTo(x + q, y);
          g.arc(x, y, q, 0, Math.PI * 2);
        }
      }
      g.fill();
    }
    this.trail.length = 0;
  }

  /** Setetes air, hanya kalau seluruhnya ada di badan dan di luar wajah. */
  private addDrop(g: Ctx, x: number, y: number, w: number, u: number): void {
    const c = g.canvas;
    const h = w * 1.25;
    const lx = x - w / 2;
    const ly = y - h / 2;
    const at = (ax: number, ay: number) => this.alphaAt((lx + ax * w) / c.width, (ly + ay * h) / c.height) > 140;
    if (!at(0, 0.5) || !at(1, 0.5) || !at(0.5, 0) || !at(0.5, 1)) return;
    for (const f of faceSpots(this.who)) if (Math.hypot(f.x * c.width - x, f.y * c.height - y) < f.r * u) return;
    g.drawImage(this.drop, lx, ly, w, h);
  }

  /** Cukup bersih: sapuan kilau dari kiri ke kanan membereskan sisanya. */
  private finish(): void {
    this.phase = 'finish';
    this.finishAge = 0;
    this.setHint(false);
    this.report(1);
  }

  private sweep(dt: number): void {
    this.finishAge += this.reduced ? FINISH_MS : dt;
    const t = Math.min(1, this.finishAge / FINISH_MS);
    const edge = (this.box.x + this.box.w * t * 1.05) * this.rect.w;
    this.cover.clearRect(0, 0, edge * this.dpr, this.cover.canvas.height);
    if (!this.reduced && this.points.length && this.rnd() < 0.5) {
      const p = this.points[Math.floor(this.rnd() * this.points.length)]!;
      this.spawn('bintang', this.rect.x + edge, this.rect.y + p.ny * this.rect.h, 0, -12, this.r * 0.42, 0.6);
    }
    if (t < 1) return;
    this.put(this.cover, null);
    this.phase = 'idle';
    this.hooks.onDone();
  }

  /* ---------- Partikel & gelembung besar ---------- */

  private spawn(kind: Particle['kind'], x: number, y: number, vx: number, vy: number, r: number, life: number): void {
    if (this.reduced) return;
    const p = this.parts.find((q) => !q.on);
    if (!p) return;
    Object.assign(p, { on: true, kind, x, y, vx, vy, r, age: 0, life });
  }

  private popBig(x: number, y: number): void {
    const b = this.big;
    if (!b.on || Math.hypot(b.x - x, b.y - y) > b.r + 6) return;
    b.on = false;
    b.next = performance.now() + 3200 + this.rnd() * 3000;
    if (this.bigEl) this.bigEl.style.opacity = '0';
    this.hooks.onPop(b.x, b.y);
  }

  private tickBig(now: number, dt: number): void {
    const b = this.big;
    if (this.reduced || !this.bigEl) return;
    if (!b.on) {
      if (now < b.next) return;
      b.on = true;
      b.x = this.rnd() < 0.5 ? this.stageW * 0.13 : this.stageW * 0.87;
      b.y = this.stageH - 20;
      b.sway = this.rnd() * 6;
      this.bigEl.style.opacity = '1';
    }
    b.y -= dt * 0.052;
    const x = b.x + Math.sin(now / 620 + b.sway) * 12;
    if (b.y < -b.r) {
      b.on = false;
      b.next = now + 3000 + this.rnd() * 3000;
      this.bigEl.style.opacity = '0';
      return;
    }
    this.bigEl.style.transform = `translate(${(x - b.r).toFixed(1)}px, ${(b.y - b.r).toFixed(1)}px)`;
  }

  /* ---------- Petunjuk diam ---------- */

  private setHint(on: boolean): void {
    if (on === this.hinting) return;
    this.hinting = on;
    this.cover.canvas.classList.toggle('bb-canvas--pulse', on);
    this.hooks.onHint(on ? this.leftover() : null);
  }

  /** Titik yang paling banyak ditemani titik kotor lain. */
  private leftover(): { x: number; y: number } | null {
    let best: Point | null = null;
    let top = -1;
    const left = this.points.filter((p) => !p.hit);
    for (const p of left) {
      let n = 0;
      for (const q of left) {
        const d = Math.hypot((p.nx - q.nx) * this.rect.w, (p.ny - q.ny) * this.rect.h);
        if (d < this.r * 1.6) n += 1;
      }
      if (n > top) {
        top = n;
        best = p;
      }
    }
    return best && { x: this.rect.x + best.nx * this.rect.w, y: this.rect.y + best.ny * this.rect.h };
  }

  /* ---------- Loop ---------- */

  private start(): void {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(50, now - this.last);
    this.last = now;

    let tool: { x: number; y: number } | null = null;
    for (const p of this.pointers.values()) {
      const moved = p.queue.length > 0;
      if (moved) this.drain(p);
      // Pancuran yang ditahan tetap mengucur walau jarinya diam.
      if (this.stage === 'siram' && this.phase === 'main') {
        if (!moved) this.work(p.x, p.y, p.x, p.y);
        for (let i = 0; i < 2; i += 1)
          this.spawn('air', p.x + (this.rnd() - 0.5) * this.r * 1.5, p.y + 6, (this.rnd() - 0.5) * 40, 460, 2 + this.rnd() * 1.6, (this.r * 3) / 560);
      }
      tool = p;
    }
    if (tool) this.hooks.onTool(tool.x, tool.y, true);

    // `finish()` bisa terjadi di tengah garis; goresannya tetap diselesaikan.
    this.rub();
    if (this.phase === 'main') this.report(Math.min(1, this.hits / Math.max(1, this.points.length * CLEAN_AT)));
    if (this.phase === 'finish') this.sweep(dt);

    if (this.fade) {
      this.fade.age += dt;
      if (this.fade.age >= this.fade.ms) {
        const { done } = this.fade;
        this.fade = null;
        this.clearAll();
        done();
      }
    }

    const rub = this.pointers.size > 0 && this.phase === 'main' && now - this.lastWork < RUB_HOLD_MS;
    if (rub !== this.rubbing) {
      this.rubbing = rub;
      this.hooks.onRub(rub);
    }
    this.setHint(this.phase === 'main' && now - this.lastWork > IDLE_MS);
    this.tickBig(now, dt);
    this.paint(dt);
  };

  /** Partikel saja — kalau tak ada yang hidup, tak ada yang digambar. */
  private paint(dt: number): void {
    const alive = this.parts.some((p) => p.on);
    if (!alive && !this.sparked) return;
    this.sparked = alive; // satu bersih-bersih lagi sesudah partikel terakhir
    const { spark: g, sparkDpr } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    if (!alive) return;
    g.setTransform(sparkDpr, 0, 0, sparkDpr, 0, 0);
    const s = dt / 1000;
    g.lineCap = 'round';
    for (const p of this.parts) {
      if (!p.on) continue;
      p.age += s;
      if (p.age >= p.life) {
        p.on = false;
        continue;
      }
      const t = p.age / p.life;
      p.vy += (p.kind === 'bintang' ? 0 : p.kind === 'air' ? 700 : 320) * s;
      p.x += p.vx * s;
      p.y += p.vy * s;
      if (p.kind === 'air') {
        g.globalAlpha = 0.9;
        g.strokeStyle = '#58b6ec';
        g.lineWidth = p.r * 1.7;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - p.vx * 0.022, p.y - Math.min(18, p.vy * 0.026));
        g.stroke();
      } else {
        const r = p.kind === 'bintang' ? p.r * Math.sin(Math.PI * t) : p.r * (1 - t * 0.4);
        g.globalAlpha = p.kind === 'bintang' ? 1 : 1 - t * t;
        g.drawImage(p.kind === 'bintang' ? this.star : this.bubble, p.x - r, p.y - r, r * 2, r * 2);
      }
    }
    g.globalAlpha = 1;
  }

  /** Tahap hias: tak ada lagi yang digambar, loopnya berhenti. */
  rest(): void {
    this.stage = null;
    this.phase = 'idle';
    this.pointers.clear();
    this.clearAll();
    if (this.bigEl) this.bigEl.style.opacity = '0';
    this.big.on = false;
    this.big.next = Infinity;
    this.setHint(false);
    this.spark.setTransform(1, 0, 0, 1, 0, 0);
    this.spark.clearRect(0, 0, this.spark.canvas.width, this.spark.canvas.height);
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    // WAJIB nol: StrictMode memanggil cleanup lalu efeknya lagi, dan id basi
    // membuat `start()` mengira loopnya masih jalan (pelajaran Timbangan).
    this.raf = 0;
    this.pointers.clear();
  }
}

