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
import { seeded } from '@/engine/core/collage';

/**
 * PELUKIS MANDI BUSA — semua yang bergerak di panggung, di luar React.
 *
 * Satu `<canvas>` menutupi panggung di atas gambar hewannya. Isinya disusun
 * dari tiga lapis yang disimpan di canvas tak terlihat sebesar gambar:
 * LUMPUR, BUSA, dan TETES AIR. Tiap lapis dipotong mengikuti badan hewan
 * (`destination-in` dengan gambarnya sendiri), jadi tak satu pun bisa keluar
 * dari badannya; mata & mulut dilubangi lembut supaya wajahnya tetap terlihat.
 *
 * SATU loop `requestAnimationFrame`. Pointer event cuma mencatat posisi; garis
 * antar posisi diisi rapat di loop, jadi gosokan cepat tak berlubang. React
 * baru diberi tahu saat sebuah tahap selesai (`onDone`).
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

interface Growing {
  x: number;
  y: number;
  r: number;
  age: number;
  step: number;
  soft: boolean;
}

const MAX_PARTICLES = 40;
/** Piksel canvas paling banyak: tablet besar tak perlu lebih tajam dari ini. */
const MAX_PIXELS = 1_100_000;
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
function softSprite(color: string, core = 0.62): HTMLCanvasElement {
  const [c, g] = layer(128, 128);
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${color},1)`);
  grad.addColorStop(core, `rgba(${color},1)`);
  grad.addColorStop(1, `rgba(${color},0)`);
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
  private ctx: Ctx;
  private raf = 0;
  private last = 0;
  private dpr = 1;
  private stageW = 0;
  private stageH = 0;
  /** Gambar utuh di panggung (piksel CSS). */
  rect: Rect = { x: 0, y: 0, w: 1, h: 1 };
  /** Kotak badan di dalam gambar (0..1). */
  private box: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private body: HTMLImageElement | HTMLCanvasElement | null = null;
  private alpha: { w: number; h: number; a: Uint8Array } | null = null;

  private mask: HTMLCanvasElement | null = null;
  /** Topeng busa: sedikit lebih ke dalam, garis luar hewannya tetap terlihat. */
  private inner: HTMLCanvasElement | null = null;
  private mud: [HTMLCanvasElement, Ctx] | null = null;
  private foam: [HTMLCanvasElement, Ctx] | null = null;
  private wet: [HTMLCanvasElement, Ctx] | null = null;
  private scratch: [HTMLCanvasElement, Ctx] | null = null;

  private brush = softSprite('0,0,0');
  private cream = softSprite('246,252,255', 0.5);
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
  private veil = 1;

  private pointers = new Map<number, { x: number; y: number; queue: [number, number][] }>();
  private lastWork = 0;
  private rubbing = false;
  private hinting = false;
  private dirty = true;
  private growing: Growing[] = [];
  private density = new Map<number, number>();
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
    canvas: HTMLCanvasElement,
    private who: BathWho,
    seed: number,
    private bigEl: HTMLElement | null,
    private reduced: boolean,
    /** Ruang kosong di atas kepala (piksel); lebih lega kalau nanti bertopi. */
    private headroom: number,
    private hooks: PainterHooks,
  ) {
    this.ctx = canvas.getContext('2d')!;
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
    this.dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (w * h)));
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
    const canvas = this.ctx.canvas;
    canvas.width = Math.round(w * this.dpr);
    canvas.height = Math.round(h * this.dpr);

    const lw = rw * this.dpr;
    const lh = rh * this.dpr;
    // Topeng: badan hewannya, dengan mata & mulut dilubangi lembut.
    const [mask, mg] = layer(lw, lh);
    mg.drawImage(this.body, 0, 0, mask.width, mask.height);
    mg.globalCompositeOperation = 'destination-out';
    const u = Math.sqrt(lw * lh);
    for (const s of faceSpots(this.who)) {
      const rr = s.r * u * 1.12;
      mg.drawImage(this.brush, s.x * lw - rr, s.y * lh - rr, rr * 2, rr * 2);
    }
    this.mask = mask;
    // Dikikis ke dalam: irisan gambarnya sendiri yang digeser ke delapan arah.
    const [inner, ig] = layer(lw, lh);
    ig.drawImage(mask, 0, 0);
    ig.globalCompositeOperation = 'destination-in';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ig.drawImage(this.body, Math.cos(a) * u * 0.014, Math.sin(a) * u * 0.014, mask.width, mask.height);
    }
    this.inner = inner;

    const keep = (old: [HTMLCanvasElement, Ctx] | null): [HTMLCanvasElement, Ctx] => {
      const next = layer(lw, lh);
      if (old) next[1].drawImage(old[0], 0, 0, next[0].width, next[0].height);
      return next;
    };
    const first = !this.mud;
    this.mud = keep(this.mud);
    this.foam = keep(this.foam);
    this.wet = keep(this.wet);
    const sc = Math.ceil(this.r * 3 * this.dpr);
    this.scratch = layer(sc, sc);
    if (first) this.paintMud();
    this.dirty = true;
    return this.rect;
  }

  private paintMud(): void {
    const [c, g] = this.mud!;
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
    g.drawImage(this.mask!, 0, 0);
    g.globalCompositeOperation = 'source-over';
  }

  /* ---------- Tahap ---------- */

  begin(stage: WashStage): void {
    this.stage = stage;
    this.phase = 'main';
    this.hits = 0;
    this.points = [];
    this.veil = 1;
    const { box, rect } = this;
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
    this.hooks.onProgress(0);
    this.dirty = true;
    this.start();
  }

  /** Busa/tetes yang tersisa beterbangan, badannya jadi bersih mengilap. */
  shed(done: () => void): void {
    if (this.reduced) {
      this.clearAll();
      done();
      return;
    }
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
    for (const l of [this.mud, this.foam, this.wet]) l?.[1].clearRect(0, 0, l[0].width, l[0].height);
    this.growing = [];
    this.density.clear();
    this.veil = 1;
    this.dirty = true;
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
      const d = Math.hypot(x - p.x, y - p.y);
      const n = Math.max(1, Math.ceil(d / (this.r * 0.35)));
      for (let i = 1; i <= n; i += 1) this.work(p.x + ((x - p.x) * i) / n, p.y + ((y - p.y) * i) / n);
      p.x = x;
      p.y = y;
    }
    p.queue.length = 0;
  }

  /** Alatnya bekerja di titik panggung (x, y). */
  private work(x: number, y: number): void {
    if (this.phase !== 'main' || !this.stage) return;
    const { r } = this;
    const near =
      x > this.rect.x + this.box.x * this.rect.w - r &&
      x < this.rect.x + (this.box.x + this.box.w) * this.rect.w + r &&
      y > this.rect.y + this.box.y * this.rect.h - (this.stage === 'siram' ? r * 6 : r) &&
      y < this.rect.y + (this.box.y + this.box.h) * this.rect.h + r;
    if (!near) return;
    this.lastWork = performance.now();
    if (this.stage === 'siram') {
      // Air jatuh lurus di bawah pancuran.
      for (let k = 0; k < 4; k += 1) this.stamp(x, y + r * (0.35 + k * 0.72));
    } else this.stamp(x, y);
    if (this.hits >= this.points.length * CLEAN_AT) this.finish();
  }

  /** Satu cap kuas: hapus lapis lama, tumbuhkan lapis baru, tandai titiknya. */
  private stamp(x: number, y: number, k = 1): void {
    const { r, rect, dpr } = this;
    const lx = (x - rect.x) * dpr;
    const ly = (y - rect.y) * dpr;
    const rr = r * k * dpr;
    const wipe = this.stage === 'gosok' ? this.mud : this.stage === 'siram' ? this.foam : this.wet;
    const g = wipe![1];
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(this.brush, lx - rr, ly - rr, rr * 2, rr * 2);
    g.globalCompositeOperation = 'source-over';
    this.dirty = true;
    let fresh = 0;
    for (const p of this.points) {
      if (p.hit) continue;
      const px = rect.x + p.nx * rect.w;
      const py = rect.y + p.ny * rect.h;
      if (Math.hypot(px - x, py - y) > r * k * 0.88) continue;
      p.hit = true;
      fresh += 1;
      if (this.stage === 'siram') {
        this.addDrop(px, py);
        if (this.rnd() < 0.3)
          this.spawn('busa', px + (this.rnd() - 0.5) * r, py + (this.rnd() - 0.5) * r, (this.rnd() - 0.5) * 90, this.rnd() * 90, r * (0.16 + this.rnd() * 0.18), 0.6 + this.rnd() * 0.4);
      }
    }
    this.hits += fresh;
    if (this.stage === 'gosok') this.lather(x, y, k);
    if (fresh) this.hooks.onProgress(Math.min(1, this.hits / (this.points.length * CLEAN_AT)));
  }

  /** Busa tumbuh di bekas kuas (dibatasi per kotak kecil supaya tak menumpuk). */
  private lather(x: number, y: number, k = 1): void {
    const { r } = this;
    for (let i = 0; i < 3; i += 1) {
      const a = this.rnd() * Math.PI * 2;
      const d = Math.sqrt(this.rnd()) * r * 0.86 * k;
      const bx = x + Math.cos(a) * d;
      const by = y + Math.sin(a) * d;
      const cell = this.cell(bx, by);
      const n = this.density.get(cell) ?? 0;
      if (n >= 3) continue;
      if (this.alphaAt((bx - this.rect.x) / this.rect.w, (by - this.rect.y) / this.rect.h) < 60) continue;
      this.density.set(cell, n + 1);
      const soft = n === 0;
      this.growing.push({ x: bx, y: by, r: soft ? r * 0.52 : r * (0.17 + this.rnd() * 0.24), age: 0, step: 0, soft });
    }
  }

  private cell(x: number, y: number): number {
    const c = this.r * 0.42;
    return Math.floor(x / c) * 4096 + Math.floor(y / c);
  }

  /** Tutup celah busa tepat di titik periksa ini. */
  private fill(x: number, y: number): void {
    const key = this.cell(x, y);
    const n = this.density.get(key) ?? 0;
    if (n >= 90) return;
    this.density.set(key, n + 90);
    this.growing.push({ x, y, r: this.r * 0.5, age: 0, step: 0, soft: true });
    this.growing.push({ x: x + (this.rnd() - 0.5) * this.r * 0.5, y: y + (this.rnd() - 0.5) * this.r * 0.5, r: this.r * (0.18 + this.rnd() * 0.2), age: -60, step: 0, soft: false });
  }

  /** Cap satu gelembung ke lapis busa, dipotong mengikuti badan. */
  private bake(b: Growing, scale: number): void {
    const [sc, sg] = this.scratch!;
    const { dpr, rect } = this;
    const rr = b.r * scale * dpr;
    const size = Math.min(sc.width, Math.ceil(rr * 2) + 2);
    const lx = Math.round((b.x - rect.x) * dpr - size / 2);
    const ly = Math.round((b.y - rect.y) * dpr - size / 2);
    sg.globalCompositeOperation = 'source-over';
    sg.clearRect(0, 0, size, size);
    sg.drawImage(b.soft ? this.cream : this.bubble, size / 2 - rr, size / 2 - rr, rr * 2, rr * 2);
    sg.globalCompositeOperation = 'destination-in';
    sg.drawImage(this.inner!, lx, ly, size, size, 0, 0, size, size);
    this.foam![1].drawImage(sc, 0, 0, size, size, lx, ly, size, size);
    this.dirty = true;
  }

  private addDrop(x: number, y: number): void {
    const [c, g] = this.wet!;
    const { dpr, rect, r } = this;
    if (this.rnd() < 0.35) return;
    const w = r * (0.24 + this.rnd() * 0.18) * dpr;
    const h = w * 1.25;
    const lx = (x - rect.x + (this.rnd() - 0.5) * r * 0.4) * dpr - w / 2;
    const ly = (y - rect.y + (this.rnd() - 0.5) * r * 0.4) * dpr - h / 2;
    if (lx < 0 || ly < 0 || lx + w > c.width || ly + h > c.height) return;
    // Hanya kalau seluruh tetesnya ada di badan — tetes terpotong terlihat rusak.
    const at = (ax: number, ay: number) => this.alphaAt((lx + ax * w) / c.width, (ly + ay * h) / c.height) > 140;
    if (!at(0, 0.5) || !at(1, 0.5) || !at(0.5, 0) || !at(0.5, 1)) return;
    const u = Math.sqrt(rect.w * rect.h) * dpr;
    for (const s of faceSpots(this.who))
      if (Math.hypot(s.x * c.width - lx - w / 2, s.y * c.height - ly - h / 2) < s.r * u) return;
    g.drawImage(this.drop, lx, ly, w, h);
  }

  /** Cukup bersih: sapuan kilau dari kiri ke kanan membereskan sisanya. */
  private finish(): void {
    this.phase = 'finish';
    this.finishAge = 0;
    this.setHint(false);
    this.hooks.onProgress(1);
  }

  private sweep(dt: number): void {
    this.finishAge += this.reduced ? FINISH_MS : dt;
    const t = Math.min(1, this.finishAge / FINISH_MS);
    const edge = (this.box.x + this.box.w * t * 1.05) * this.rect.w;
    for (const p of this.points) {
      if (p.nx * this.rect.w > edge) continue;
      const x = this.rect.x + p.nx * this.rect.w;
      const y = this.rect.y + p.ny * this.rect.h;
      if (!p.hit) this.stamp(x, y, 0.8);
      // Busanya dirapatkan sampai tak ada celah: "penuh busa" itu hadiahnya.
      if (this.stage === 'gosok') this.fill(x, y);
    }
    if (!this.reduced && this.points.length && this.rnd() < 0.5) {
      const p = this.points[Math.floor(this.rnd() * this.points.length)]!;
      this.spawn('bintang', this.rect.x + edge, this.rect.y + p.ny * this.rect.h, 0, -12, this.r * 0.42, 0.6);
    }
    if (t < 1) return;
    // Pinggir kuas yang lembut menyisakan bayangan tipis — habiskan.
    const rest = this.stage === 'gosok' ? this.mud! : this.stage === 'siram' ? this.foam! : this.wet!;
    rest[1].clearRect(0, 0, rest[0].width, rest[0].height);
    if (this.stage === 'siram') {
      this.growing = [];
      this.density.clear();
    }
    this.phase = 'idle';
    this.dirty = true;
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
    this.dirty = true;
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
        if (!moved) this.work(p.x, p.y);
        for (let i = 0; i < 2; i += 1)
          this.spawn('air', p.x + (this.rnd() - 0.5) * this.r * 1.5, p.y + 6, (this.rnd() - 0.5) * 40, 460, 2 + this.rnd() * 1.6, (this.r * 3) / 560);
      }
      tool = p;
    }
    if (tool) this.hooks.onTool(tool.x, tool.y, true);

    if (this.phase === 'finish') this.sweep(dt);

    for (let i = this.growing.length - 1; i >= 0; i -= 1) {
      const b = this.growing[i]!;
      b.age += dt;
      const want = this.reduced ? 3 : b.age > 120 ? 3 : b.age > 50 ? 2 : 1;
      if (b.step < want) {
        b.step = want;
        this.bake(b, want === 3 ? 1 : want === 2 ? 0.75 : 0.45);
      }
      if (b.step >= 3) this.growing.splice(i, 1);
    }

    if (this.fade) {
      this.fade.age += dt;
      const t = Math.min(1, this.fade.age / this.fade.ms);
      this.veil = 1 - t;
      this.dirty = true;
      if (t >= 1) {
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
    this.paint(now, dt);
  };

  private paint(now: number, dt: number): void {
    const alive = this.parts.some((p) => p.on);
    if (!this.dirty && !alive && !(this.hinting && !this.reduced)) return;
    this.dirty = alive; // satu gambar lagi sesudah partikel terakhir padam
    const { ctx: g, dpr, rect } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    const ox = Math.round(rect.x * dpr);
    const oy = Math.round(rect.y * dpr);
    const pulse = this.hinting && !this.reduced ? 0.76 + 0.24 * Math.cos(now / 260) : 1;
    const put = (l: [HTMLCanvasElement, Ctx] | null, a: number) => {
      if (!l || a <= 0) return;
      g.globalAlpha = a;
      g.drawImage(l[0], ox, oy);
    };
    if (this.stage === 'gosok') put(this.mud, pulse);
    if (this.stage !== 'gosok') put(this.wet, this.veil * (this.stage === 'handuk' ? pulse : 1));
    if (this.stage !== 'handuk') put(this.foam, this.veil * (this.stage === 'siram' ? pulse : 1));
    g.globalAlpha = 1;
    if (!alive) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height);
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

