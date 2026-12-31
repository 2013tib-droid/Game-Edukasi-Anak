import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { fold, pieces, type Box, type CutWay, type Flap, type Plan, type V3, type Wing } from '@/engine/core/cubes';

/**
 * Panggung 3D Kota Kubus: satu `<canvas>` dengan proyeksi sejajar buatan
 * sendiri (tanpa library). Dipakai untuk gedung kubus, balok, dan kertas
 * jaring-jaring yang melipat.
 *
 * Ruang: x = kanan, y = atas, z = ke DEPAN. `yaw` 0 = dilihat tepat dari depan,
 * 90° = dari kanan. `pitch` 0 = sejajar tanah, 90° = dari atas.
 *
 * Semua gerakan lewat satu loop `requestAnimationFrame` yang menggambar
 * langsung; tidak ada state React per gerakan. Loop berhenti sendiri.
 */

export const DEG = Math.PI / 180;
export interface Cam {
  yaw: number;
  pitch: number;
}
export const HOME: Cam = { yaw: 45 * DEG, pitch: 32 * DEG };
/** Gedung L bermenara di kanan dilihat dari kiri, supaya sayapnya tak tertutup. */
export const HOME_LEFT: Cam = { ...HOME, yaw: -HOME.yaw };
export const LOOK = {
  depan: { yaw: 0, pitch: 0 },
  samping: { yaw: 90 * DEG, pitch: 0 },
  atas: { yaw: 0, pitch: 90 * DEG },
} as const;

export const INK = '#1f4252';
export const TONE = { biru: '#5aa7cf', jingga: '#f0a552', hijau: '#7fc08a', merah: '#e58468' } as const;
const LAYERS = [TONE.biru, TONE.jingga, TONE.hijau, TONE.merah];

/** Satu bidang (≥ 3 titik) atau garis (2 titik). */
export interface Face {
  p: V3[];
  fill?: string;
  /** null = tanpa garis tepi. */
  edge?: string | null;
  lw?: number;
  alpha?: number;
  dash?: boolean;
  /** Yang dikembalikan kalau bidang ini disentuh. */
  id?: string;
  /** Titik yang menentukan urutan tumpukan (bawaan: tengah bidang). */
  key?: V3;
  /** Selalu di belakang (−1) atau di depan (1). */
  layer?: -1 | 1;
  /** Terlihat dari dua sisi (kertas). */
  both?: boolean;
  lines?: [V3, V3][];
}
export interface Label {
  text: string;
  at?: V3;
  /** Tulisan di samping sebuah rusuk, didorong menjauhi bangunannya. */
  edge?: [V3, V3];
  /** Tulisan di atap: hanya tampil kalau atapnya sendiri terlihat. */
  roof?: true;
  /** Papan nama arah (DEPAN / KANAN). */
  sign?: 'on' | 'off';
}
export interface Scene {
  faces: Face[];
  labels?: Label[];
  /** Titik yang harus selalu muat di layar. */
  bounds: V3[];
  /** Jari-jari tapak & tinggi: skalanya tetap walau diputar. */
  round?: { r: number; h: number };
  pad?: [number, number];
}

const shadeCache = new Map<string, string>();
function shade(hex: string, k: number): string {
  const id = `${hex}${k.toFixed(2)}`;
  let out = shadeCache.get(id);
  if (!out) {
    const n = parseInt(hex.slice(1), 16);
    const ch = (v: number) => Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1));
    out = `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
    shadeCache.set(id, out);
  }
  return out;
}

export interface StageHandle {
  /** Putar seperempat putaran. */
  turn: () => void;
  look: (cam: Cam, ms?: number) => void;
}
interface StageProps {
  /** Gambar untuk kemajuan animasi `t` (0–1). */
  scene: (t: number) => Scene;
  start?: Cam;
  /** Sasaran `t`; perubahannya dianimasikan. */
  t?: number;
  ms?: number;
  spin?: boolean;
  label: string;
  onTap?: (id: string) => void;
}

function within(q: [number, number][], x: number, y: number): boolean {
  let inside = false;
  for (let a = 0, b = q.length - 1; a < q.length; b = a, a += 1) {
    const [ax, ay] = q[a]!;
    const [bx, by] = q[b]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
interface Tween {
  from: number;
  to: number;
  t0: number;
  ms: number;
}

export const Stage3D = forwardRef<StageHandle, StageProps>(function Stage3D({ scene, start = HOME, t = 0, ms = 900, spin = false, label, onTap }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ scene, onTap });
  live.current = { scene, onTap };
  const now = useRef({ yaw: start.yaw, pitch: start.pitch, t });
  const tween = useRef<Partial<Record<'yaw' | 'pitch' | 't', Tween>>>({});
  const raf = useRef(0);
  const hits = useRef<{ id: string; p: [number, number][] }[]>([]);

  const kick = () => {
    if (!raf.current) raf.current = requestAnimationFrame(frame);
  };
  function frame(time: number) {
    raf.current = 0;
    let busy = false;
    for (const k of ['yaw', 'pitch', 't'] as const) {
      const w = tween.current[k];
      if (!w) continue;
      if (!w.t0) w.t0 = time;
      const f = w.ms <= 0 ? 1 : Math.min(1, (time - w.t0) / w.ms);
      now.current[k] = w.from + (w.to - w.from) * ease(f);
      if (f < 1) busy = true;
      else delete tween.current[k];
    }
    draw();
    if (busy) kick();
  }
  function go(k: 'yaw' | 'pitch' | 't', to: number, dur: number) {
    tween.current[k] = { from: now.current[k], to, t0: 0, ms: reduced() ? 0 : dur };
    kick();
  }

  function draw() {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const W = el.clientWidth;
    const H = el.clientHeight;
    if (!W || !H) return;
    // Paling banyak ±1,2 juta piksel: HP murah tetap lancar.
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1.2e6 / (W * H)));
    const [cw, ch] = [Math.round(W * dpr), Math.round(H * dpr)];
    if (el.width !== cw || el.height !== ch) {
      el.width = cw;
      el.height = ch;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const { yaw, pitch } = now.current;
    const S = live.current.scene(now.current.t);
    const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    const flat = (v: V3): [number, number] => [v[0] * cy - v[2] * sy, (v[0] * sy + v[2] * cy) * sp - v[1] * cp];
    const near = (v: V3) => (v[0] * sy + v[2] * cy) * cp + v[1] * sp;

    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    if (S.round) {
      const { r, h } = S.round;
      [x0, x1, y0, y1] = [-r, r, -h * cp - r * sp, r * sp];
    } else {
      for (const b of S.bounds) {
        const [x, y] = flat(b);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
    // Layar besar = tulisan ukurannya ikut besar, jadi tepinya juga.
    const wide = W > 520 ? 1.5 : 1;
    const [px, py] = (S.pad ?? [14, 10]).map((n) => n * wide) as [number, number];
    const k = Math.min((W - 2 * px) / Math.max(0.1, x1 - x0), (H - 2 * py) / Math.max(0.1, y1 - y0), 96);
    const at = (v: V3): [number, number] => {
      const [x, y] = flat(v);
      return [W / 2 + (x - (x0 + x1) / 2) * k, H / 2 + (y - (y0 + y1) / 2) * k];
    };
    const trace = (q: [number, number][]) => {
      ctx.beginPath();
      q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    };

    const mid = (p: V3[]): V3 => [0, 1, 2].map((i) => p.reduce((n, v) => n + v[i]!, 0) / p.length) as V3;
    const order = S.faces.map((f, i) => ({ f, d: (f.layer ?? 0) * 1e4 + near(f.key ?? mid(f.p)) + i * 1e-6 })).sort((a, b) => a.d - b.d);
    const font = getComputedStyle(el).fontFamily;
    const size = Math.max(16, Math.min(28, k * 0.42));

    const sign = (l: Label) => {
      const [x, y0] = at(l.at!);
      const s = Math.max(13, Math.min(20, k * 0.3));
      // Dilihat mendatar, papannya turun supaya tak menutupi lantai bawah.
      const y = y0 + s * 1.05 * (1 - sp);
      ctx.font = `900 ${s}px ${font}`;
      const w = ctx.measureText(l.text).width + s * 0.9;
      ctx.globalAlpha = l.sign === 'on' ? 1 : 0.8;
      ctx.fillStyle = l.sign === 'on' ? '#c2571f' : '#5c7884';
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - s * 0.75, w, s * 1.5, s * 0.45);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(l.text, x, y + 1);
      ctx.globalAlpha = 1;
    };
    const signs = (S.labels ?? []).filter((l) => l.sign);
    for (const l of signs) if (near(l.at!) < 0) sign(l);

    hits.current = [];
    const drawn: { p: [number, number][]; key?: V3 }[] = [];
    for (const { f } of order) {
      const q = f.p.map(at);
      ctx.globalAlpha = f.alpha ?? 1;
      if (q.length === 2) {
        ctx.strokeStyle = f.edge ?? INK;
        ctx.lineWidth = f.lw ?? 2;
        ctx.setLineDash(f.dash ? [7, 6] : []);
        trace(q);
        ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }
      let turn = 0;
      q.forEach(([x, y], i) => {
        const [a, b] = q[(i + 1) % q.length]!;
        turn += x * b - a * y;
      });
      if (!f.both && turn <= 0.01) continue;
      trace(q);
      ctx.closePath();
      if (f.fill) {
        // Arah bidang menentukan terangnya: atas paling terang, kanan paling gelap.
        const [a, b, c] = f.p as [V3, V3, V3];
        const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const v: V3 = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
        const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const len = Math.hypot(...n) || 1;
        const flip = near(n) < 0 ? -1 : 1;
        const side = ((n[0] * cy - n[2] * sy) / len) * flip;
        ctx.fillStyle = shade(f.fill, Math.abs(n[1]) / len > 0.7 ? 1.3 : 1 - 0.16 * (side + 0.4));
        ctx.fill();
      }
      if (f.lines) {
        ctx.strokeStyle = 'rgba(31,66,82,0.45)';
        ctx.lineWidth = 1.4;
        for (const [a, b] of f.lines) {
          trace([at(a), at(b)]);
          ctx.stroke();
        }
      }
      if (f.edge !== null) {
        ctx.strokeStyle = f.edge ?? INK;
        ctx.lineWidth = f.lw ?? 1.8;
        ctx.setLineDash(f.dash ? [7, 6] : []);
        trace(q);
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      }
      drawn.push({ p: q, ...(f.key ? { key: f.key } : {}) });
      if (f.id !== undefined) hits.current.push({ id: f.id, p: q });
    }
    ctx.globalAlpha = 1;
    for (const l of signs) if (near(l.at!) >= 0) sign(l);

    const mx = W / 2;
    const my = H / 2;
    for (const l of S.labels ?? []) {
      if (l.sign) continue;
      ctx.font = `900 ${size}px ${font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let x: number;
      let y: number;
      if (l.edge) {
        const [a, b] = l.edge.map(at) as [[number, number], [number, number]];
        x = (a[0] + b[0]) / 2;
        y = (a[1] + b[1]) / 2;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        let nx = (b[1] - a[1]) / len;
        let ny = (a[0] - b[0]) / len;
        if (nx * (x - mx) + ny * (y - my) < 0) [nx, ny] = [-nx, -ny];
        const w = ctx.measureText(l.text).width;
        x += nx * (w / 2 + 7);
        y += ny * (size / 2 + 6);
      } else {
        [x, y] = at(l.at!);
        if (l.roof) {
          const top = drawn.filter((d) => within(d.p, x, y)).pop()?.key;
          if (!top || top[0] !== l.at![0] || top[2] !== l.at![2]) continue;
        }
      }
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#fffaf0';
      ctx.strokeText(l.text, x, y);
      ctx.fillStyle = '#7a3110';
      ctx.fillText(l.text, x, y);
    }
  }

  useImperativeHandle(ref, () => ({
    turn: () => {
      const q = 90 * DEG;
      const to = tween.current.yaw?.to ?? now.current.yaw;
      go('yaw', (Math.floor((to - HOME.yaw) / q + 0.02) + 1) * q + HOME.yaw, 420);
      go('pitch', HOME.pitch, 300);
    },
    look: (cam, dur = 700) => {
      const full = 360 * DEG;
      go('yaw', cam.yaw + Math.round((now.current.yaw - cam.yaw) / full) * full, dur);
      go('pitch', cam.pitch, dur);
    },
  }));

  // Tiap render = isinya mungkin berubah; `t` dianimasikan ke sasarannya.
  const target = useRef(t);
  useEffect(() => {
    if (target.current !== t) {
      target.current = t;
      go('t', t, ms);
    } else kick();
  });
  useEffect(() => {
    const el = canvas.current!;
    const seen = new ResizeObserver(kick);
    seen.observe(el);
    document.fonts?.ready.then(kick);
    // Hanya untuk uji headless di dev server: di mana tiap bidang bisa disentuh.
    if (import.meta.env.DEV) (el as unknown as { hits: () => unknown }).hits = () => hits.current;
    return () => {
      seen.disconnect();
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const press = useRef<{ x: number; y: number; yaw: number; moved: boolean } | null>(null);
  function down(e: ReactPointerEvent) {
    if (!e.isPrimary) return;
    press.current = { x: e.clientX, y: e.clientY, yaw: now.current.yaw, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function move(e: ReactPointerEvent) {
    const p = press.current;
    if (!p || !e.isPrimary) return;
    const dx = e.clientX - p.x;
    if (!p.moved && Math.hypot(dx, e.clientY - p.y) < 10) return;
    p.moved = true;
    if (!spin) return;
    delete tween.current.yaw;
    now.current.yaw = p.yaw - dx * 0.011;
    kick();
  }
  function up(e: ReactPointerEvent) {
    const p = press.current;
    press.current = null;
    if (!p || p.moved || !live.current.onTap) return;
    const box = canvas.current!.getBoundingClientRect();
    const [x, y] = [e.clientX - box.left, e.clientY - box.top];
    for (let i = hits.current.length - 1; i >= 0; i -= 1) {
      const { id, p: q } = hits.current[i]!;
      if (within(q, x, y)) {
        live.current.onTap(id);
        return;
      }
    }
  }

  return (
    <canvas
      ref={canvas}
      className="kk-canvas"
      role="img"
      aria-label={label}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => (press.current = null)}
    />
  );
});

/* ================= bahan gambar ================= */

/** Enam sisi balok; `skip` = sisi yang tertutup. Urutan titik = terlihat dari luar. */
type SideName = 'top' | 'bottom' | 'front' | 'back' | 'left' | 'right';
function boxSides([x, y, z]: V3, [w, h, d]: V3): Record<SideName, V3[]> {
  const [X, Y, Z] = [x + w, y + h, z + d];
  return {
    top: [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]],
    bottom: [[x, y, Z], [X, y, Z], [X, y, z], [x, y, z]],
    front: [[x, Y, Z], [X, Y, Z], [X, y, Z], [x, y, Z]],
    back: [[X, Y, z], [x, Y, z], [x, y, z], [X, y, z]],
    right: [[X, Y, Z], [X, Y, z], [X, y, z], [X, y, Z]],
    left: [[x, Y, z], [x, Y, Z], [x, y, Z], [x, y, z]],
  };
}
const NEXT: Record<SideName, V3> = { top: [0, 1, 0], bottom: [0, -1, 0], front: [0, 0, 1], back: [0, 0, -1], right: [1, 0, 0], left: [-1, 0, 0] };

interface Cell {
  at: V3;
  color: string;
  id?: string;
}
/** Kubus-kubus satuan; sisi yang menempel ke kubus lain tidak digambar. */
function cubeFaces(cells: Cell[], shift: V3 = [0, 0, 0], windows = false): Face[] {
  const has = new Set(cells.map((c) => c.at.join()));
  const out: Face[] = [];
  for (const c of cells) {
    const o: V3 = [c.at[0] + shift[0], c.at[1] + shift[1], c.at[2] + shift[2]];
    const key: V3 = [o[0] + 0.5, o[1] + 0.5, o[2] + 0.5];
    const all = boxSides(o, [1, 1, 1]);
    for (const name of Object.keys(all) as SideName[]) {
      const n = NEXT[name];
      if (has.has([c.at[0] + n[0], c.at[1] + n[1], c.at[2] + n[2]].join())) continue;
      const p = all[name];
      out.push({ p, fill: c.color, key, ...(c.id !== undefined ? { id: c.id } : {}) });
      if (windows && n[1] === 0) {
        // Jendela: satu per sisi kubus, jadi ikut membantu menghitung.
        const inset = (i: number, j: number): V3 => [0, 1, 2].map((a) => p[0]![a]! + (p[1]![a]! - p[0]![a]!) * i + (p[3]![a]! - p[0]![a]!) * j) as V3;
        out.push({ p: [inset(0.3, 0.28), inset(0.7, 0.28), inset(0.7, 0.72), inset(0.3, 0.72)], fill: '#fdf3cf', edge: 'rgba(31,66,82,0.55)', lw: 1.2, key });
      }
    }
  }
  return out;
}

export interface LotLook {
  /** Warna per lantai (petunjuk). */
  layers?: boolean;
  /** Tinggi tiap gedung ditulis di atapnya (petunjuk). */
  heights?: boolean;
  /** Kotak tanah yang disorot. */
  mark?: (r: number, c: number) => boolean;
  /** Petak tanah & gedungnya bisa disentuh. */
  touch?: boolean;
  /** Papan arah yang menyala. */
  facing?: 'depan' | 'samping';
  /** Kedua papan arah tampil. */
  sides?: boolean;
}
/** Gedung kubus di atas tanahnya; id bidang = "r,c". */
export function lotScene(plan: Plan, look: LotLook = {}): Scene {
  const d = plan.length;
  const w = plan[0]!.length;
  const cells: Cell[] = [];
  const faces: Face[] = [];
  const labels: Label[] = [];
  plan.forEach((row, r) =>
    row.forEach((h, c) => {
      const id = look.touch ? `${r},${c}` : undefined;
      const x = c - w / 2;
      const z = r - d / 2;
      faces.push({
        p: boxSides([x, -1, z], [1, 1, 1]).top,
        fill: look.mark?.(r, c) ? '#ffd35c' : (r + c) % 2 ? '#d8e2c4' : '#e6ecd6',
        edge: '#9fb08a',
        layer: -1,
        ...(id !== undefined ? { id } : {}),
      });
      for (let y = 0; y < h; y += 1) cells.push({ at: [x, y, z], color: look.layers ? LAYERS[y % 4]! : TONE.biru, ...(id !== undefined ? { id } : {}) });
      if (look.heights && h) labels.push({ at: [x + 0.5, h, z + 0.5], text: String(h), roof: true });
    }),
  );
  faces.push(...cubeFaces(cells, undefined, !look.layers));
  labels.push({ at: [0, 0, d / 2 + 0.5], text: 'DEPAN', sign: look.facing === 'samping' ? 'off' : 'on' });
  if (look.sides) labels.push({ at: [w / 2 + 0.5, 0, 0], text: 'KANAN', sign: look.facing === 'samping' ? 'on' : 'off' });
  return { faces, labels, bounds: [], round: { r: Math.max(Math.hypot(w, d) / 2 + 0.25, look.sides ? w / 2 + 0.7 : 0), h: Math.max(look.touch ? 3 : 1, ...plan.flat()) + 0.1 }, pad: [look.sides ? 30 : 16, 16] };
}

const corners = ([x, y, z]: V3, [w, h, d]: V3): V3[] => [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k): V3 => [x + i * w, y + j * h, z + k * d])));
const m = (n: number) => `${n} m`;
/** Ukuran di tiga rusuk yang terlihat dari depan-kanan (`left`: dari depan-kiri; `rear`: tinggi di rusuk belakang). */
function dims([x0, y, z]: V3, [w, h, d]: V3, left = false, rear = false): Label[] {
  const [Y, Z] = [y + h, z + d];
  const [x, X] = left ? [x0 + w, x0] : [x0, x0 + w];
  return [
    { text: m(w), edge: [[x, y, Z], [X, y, Z]] },
    { text: m(d), edge: [[X, y, Z], [X, y, z]] },
    { text: m(h), edge: rear ? [[X, y, z], [X, Y, z]] : [[x, y, Z], [x, Y, Z]] },
  ];
}
const DIM_PAD: [number, number] = [44, 26];

/** Kerangka balok yang sedang diisi: `rows` baris penuh, satu baris = `p` kubus. */
export function fillScene([p, l, t]: Box, rows: number, layers = false): Scene {
  const o: V3 = [-p / 2, 0, -l / 2];
  const size: V3 = [p, t, l];
  const cells: Cell[] = [];
  for (let i = 0; i < rows; i += 1) {
    const y = Math.floor(i / l);
    for (let x = 0; x < p; x += 1) cells.push({ at: [o[0] + x, y, o[2] + (i % l)], color: layers ? LAYERS[y % 4]! : TONE.biru });
  }
  const s = boxSides(o, size);
  const line = (a: V3, b: V3, layer: -1 | 1): Face => ({ p: [a, b], layer, dash: true, lw: 2, edge: '#5c7884' });
  const [bk, ft, rt] = [s.back, s.front, s.right];
  const faces: Face[] = [
    { p: boxSides([o[0], -1, o[2]], [p, 1, l]).top, fill: '#e6ecd6', edge: '#9fb08a', layer: -1 },
    line(bk[0]!, bk[3]!, -1), line(bk[1]!, bk[2]!, -1), line(bk[0]!, bk[1]!, -1), line(s.top[0]!, s.top[3]!, -1),
    ...cubeFaces(cells),
  ];
  if (rows < l * t) faces.push(line(ft[0]!, ft[1]!, 1), line(ft[0]!, ft[3]!, 1), line(ft[1]!, ft[2]!, 1), line(rt[0]!, rt[1]!, 1), line(rt[1]!, rt[2]!, 1));
  return { faces, labels: dims(o, size), bounds: corners(o, size), pad: DIM_PAD };
}

/** Balok jadi tanpa garis kubus. */
export function solidScene([p, l, t]: Box): Scene {
  const o: V3 = [-p / 2, 0, -l / 2];
  const size: V3 = [p, t, l];
  const faces = Object.values(boxSides(o, size)).map((q): Face => ({ p: q, fill: TONE.biru, lw: 2.4 }));
  return { faces, labels: dims(o, size), bounds: corners(o, size), pad: DIM_PAD };
}

/** Pojok & ukuran kedua potongan gedung L di ruang. */
function placed(w: Wing, way: CutWay): { o: V3; size: V3 }[] {
  const wide = w.a + w.b;
  const [x0, z0] = [-wide / 2, -w.depth / 2];
  const xa = w.flip ? x0 + w.b : x0;
  const xb = w.flip ? x0 : x0 + w.a;
  const [one, two] = pieces(w, way);
  const size = ([p, l, t]: Box): V3 => [p, t, l];
  return way === 'tegak'
    ? [{ o: [xa, 0, z0], size: size(one) }, { o: [xb, 0, z0], size: size(two) }]
    : [{ o: [xa, w.low, z0], size: size(one) }, { o: [x0, 0, z0], size: size(two) }];
}

/** Gedung L. `way` null = masih utuh; `t` = seberapa jauh potongannya terpisah. */
export function wingScene(w: Wing, way: CutWay | null, t: number, grid: boolean, sizes: boolean): Scene {
  const wide = w.a + w.b;
  const all: V3 = [-wide / 2, 0, -w.depth / 2];
  const full: V3 = [wide, w.tall, w.depth];
  // Cukup jauh supaya ukuran kedua potongan tidak bertumpuk.
  const gap = (way === 'datar' ? 1.5 : 2.2) * t;
  const dir = w.flip ? 1 : -1;
  const shifts: V3[] = way === 'tegak' ? [[(dir * gap) / 2, 0, 0], [(-dir * gap) / 2, 0, 0]] : [[0, gap, 0], [0, 0, 0]];
  const parts = placed(w, way ?? 'tegak');
  const faces: Face[] = [];
  const labels: Label[] = [];
  const cells = (i: number, color: string): Cell[] => {
    const { o, size } = parts[i]!;
    const out: Cell[] = [];
    for (let x = 0; x < size[0]; x += 1) for (let y = 0; y < size[1]; y += 1) for (let z = 0; z < size[2]; z += 1) out.push({ at: [o[0] + x, o[1] + y, o[2] + z], color });
    return out;
  };
  if (way) {
    faces.push(...cubeFaces(cells(0, TONE.biru), shifts[0]), ...cubeFaces(cells(1, TONE.jingga), shifts[1]));
    if (sizes) parts.forEach(({ o, size }, i) => labels.push(...dims([o[0] + shifts[i]![0], o[1] + shifts[i]![1], o[2]], size, !!w.flip, way === 'tegak' && i === 1)));
  } else {
    // Utuh: kubusnya tanpa garis (atau bergaris kalau `grid`), rusuk luarnya ditebalkan.
    const body = cubeFaces([...cells(0, TONE.biru), ...cells(1, TONE.biru)]);
    if (!grid) for (const f of body) Object.assign(f, { edge: TONE.biru, lw: 1 });
    faces.push(...body);
    // Ditulis untuk menara di KIRI; `flip` dicerminkan (dan dilihat dari kiri).
    const k = w.flip ? -1 : 1;
    const at = (p: V3): V3 => [p[0] * k, p[1], p[2]];
    const ink = (...p: V3[]) => p.slice(1).forEach((b, i) => faces.push({ p: [at(p[i]!), at(b)], lw: 2.6, layer: 1 }));
    const [l, c, r] = [-wide / 2, -wide / 2 + w.a, wide / 2];
    const [z, Z] = [-w.depth / 2, w.depth / 2];
    ink([l, 0, Z], [l, w.tall, Z], [c, w.tall, Z], [c, w.low, Z], [r, w.low, Z], [r, 0, Z], [l, 0, Z]);
    ink([l, w.tall, Z], [l, w.tall, z], [c, w.tall, z], [c, w.tall, Z]);
    ink([c, w.tall, z], [c, w.low, z], [c, w.low, Z]);
    ink([c, w.low, z], [r, w.low, z], [r, w.low, Z]);
    ink([r, w.low, z], [r, 0, z], [r, 0, Z]);
    // Lima ukuran: lebar seluruhnya, lebar menara, kedalaman, dua tinggi.
    const edge = (n: number, a: V3, b: V3) => labels.push({ text: m(n), edge: [at(a), at(b)] });
    edge(wide, [l, 0, Z], [r, 0, Z]);
    edge(w.depth, [r, 0, Z], [r, 0, z]);
    edge(w.a, [l, w.tall, z], [c, w.tall, z]);
    edge(w.tall, [l, 0, Z], [l, w.tall, Z]);
    edge(w.low, [r, 0, z], [r, w.low, z]);
  }
  const spread: V3 = way === 'tegak' ? [gap, 0, 0] : way === 'datar' ? [0, gap, 0] : [0, 0, 0];
  return {
    faces,
    labels,
    bounds: corners([all[0] - spread[0] / 2, 0, all[2]], [full[0] + spread[0], full[1] + spread[1], full[2]]),
    pad: DIM_PAD,
  };
}

const along = (o: V3, u: V3, a: number, v: V3, b: number): V3 => [0, 1, 2].map((i) => o[i]! + u[i]! * a + v[i]! * b) as V3;
export interface NetLook {
  colors: string[];
  /** Pilihan tempat; id-nya "o<nomor>". */
  options?: { flap: Flap; faded?: boolean }[];
  /** Sisi yang baru ditempel anak: sedikit di luar supaya tumpukannya kelihatan. */
  added?: number;
  holes?: { at: V3; n: V3 }[];
  /** Tulisan di tengah tiap sisi. */
  texts?: string[];
}
/** Kertas jaring-jaring; `t` 0 = rata, 1 = terlipat. */
export function netScene(flaps: Flap[], t: number, look: NetLook): Scene {
  const poses = fold(flaps, (t * Math.PI) / 2);
  const faces: Face[] = [];
  const labels: Label[] = [];
  const bounds: V3[] = [];
  flaps.forEach((f, i) => {
    const P = poses[i]!;
    const lift = i === look.added ? -0.07 * t : 0;
    const o: V3 = [0, 1, 2].map((a) => P.o[a]! + P.n[a]! * lift) as V3;
    const p = [o, along(o, P.u, f.w, P.v, 0), along(o, P.u, f.w, P.v, f.h), along(o, P.u, 0, P.v, f.h)];
    const lines: [V3, V3][] = [];
    for (let a = 1; a < f.w; a += 1) lines.push([along(o, P.u, a, P.v, 0), along(o, P.u, a, P.v, f.h)]);
    for (let b = 1; b < f.h; b += 1) lines.push([along(o, P.u, 0, P.v, b), along(o, P.u, f.w, P.v, b)]);
    faces.push({ p, fill: look.colors[i]!, both: true, lines, lw: 2.4, alpha: t > 0.02 ? 0.93 : 1 });
    bounds.push(...p);
    if (look.texts?.[i]) labels.push({ text: look.texts[i]!, at: along(o, P.u, f.w / 2, P.v, f.h / 2) });
  });
  look.options?.forEach(({ flap: f, faded }, i) => {
    const o: V3 = [f.x, 0, f.y];
    const p: V3[] = [o, [f.x + f.w, 0, f.y], [f.x + f.w, 0, f.y + f.h], [f.x, 0, f.y + f.h]];
    if (t < 0.02) bounds.push(...p);
    if (t < 0.02 && !faded) faces.push({ p, fill: '#fffaf0', both: true, dash: true, edge: '#c2571f', lw: 2.4, layer: -1, id: `o${i}` });
  });
  if (look.holes && t > 0.97) {
    for (const h of look.holes) {
      const u: V3 = h.n[0] ? [0, 0, 0.5] : [0.5, 0, 0];
      const v: V3 = h.n[1] ? [0, 0, 0.5] : [0, 0.5, 0];
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => along(h.at, u, a!, v, b!));
      faces.push({ p: q, both: true, layer: 1, alpha: 0.55, fill: '#c2571f', edge: '#7a3110', dash: true, lw: 3 });
    }
  }
  return { faces, labels, bounds, pad: [12, 10] };
}
/** Arah lihat supaya sebuah lubang menghadap anak. */
export function lookAt(n: V3): Cam {
  return n[1] ? { yaw: 28 * DEG, pitch: 58 * DEG } : { yaw: Math.atan2(n[0], n[2]) + 26 * DEG, pitch: 28 * DEG };
}

/** Kartu cara memotong gedung L. */
export function CutIcon({ wing: w, way }: { wing: Wing; way: CutWay }) {
  const wide = w.a + w.b;
  const k = 60 / Math.max(wide, w.tall);
  const [a, tall, low, all] = [w.a * k, w.tall * k, w.low * k, wide * k];
  return (
    <svg viewBox={`-3 -3 ${all + 6} ${tall + 6}`} aria-hidden>
      <g transform={w.flip ? `translate(${all} 0) scale(-1 1)` : undefined} stroke={INK} strokeWidth="2.6" strokeLinejoin="round">
        <path d={`M0 0 H${a} V${tall - low} H${all} V${tall} H0 Z`} fill="#cfe4ef" />
        <path d={way === 'tegak' ? `M${a} ${tall - low - 6} V${tall + 3}` : `M-3 ${tall - low} H${a + 6}`} stroke="#c2571f" strokeWidth="4.5" strokeDasharray="6 4" />
      </g>
    </svg>
  );
}
