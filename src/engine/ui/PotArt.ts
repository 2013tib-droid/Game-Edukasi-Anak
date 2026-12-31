import { PAINT_HEX, type PaintColor } from '@/engine/core/paint';
import { bandHeight, MOTIF_ART, RINGS, type Pot } from '@/engine/core/pottery';

/**
 * Menggambar pot Bengkel Gerabah ke `<canvas>` 2D: panggung, gelembung
 * pemesan, tungku, dan rak memakai fungsi yang sama. Tanpa WebGL.
 *
 * Potnya dilihat sedikit dari atas: titik di sudut θ pada ketinggian v jatuh
 * di x = r·sin θ dan turun sejauh TILT·r·cos θ. Garis glasir, guratan, dan
 * motif semuanya memakai rumus itu, jadi ikut melengkung di badan pot.
 */

export const TILT = 0.18;

const RAW = '#b5674a';
const FIRED = '#cf6f45';
const EDGE = '#6b3420';

export interface View {
  /** Sumbu pot & garis dasarnya, piksel canvas. */
  cx: number;
  baseY: number;
  /** Piksel per satuan. */
  s: number;
}

export interface PotLook {
  /** Sudut putaran (radian). */
  spin?: number;
  /** Garis contoh di atas tanah liat. */
  guide?: { r: readonly number[]; h: number; done: boolean };
}

const radiusAt = (r: readonly number[], t: number) => {
  const f = Math.max(0, Math.min(1, t)) * (RINGS - 1);
  const i = Math.min(RINGS - 2, Math.floor(f));
  return r[i]! + (r[i + 1]! - r[i]!) * (f - i);
};

/** Siluet: dasar melengkung ke depan, sisi mengikuti cincin, bibir = elips utuh. */
function silhouette(ctx: CanvasRenderingContext2D, v: View, r: readonly number[], h: number) {
  const y = (i: number) => v.baseY - (h * v.s * i) / (RINGS - 1);
  const top = r[RINGS - 1]! * v.s;
  const bottom = r[0]! * v.s;
  ctx.beginPath();
  ctx.moveTo(v.cx - bottom, y(0));
  side(ctx, v, r, y, -1, true);
  ctx.ellipse(v.cx, y(RINGS - 1), top, top * TILT, 0, Math.PI, Math.PI * 2);
  side(ctx, v, r, y, 1, false);
  ctx.ellipse(v.cx, y(0), bottom, bottom * TILT, 0, 0, Math.PI);
  ctx.closePath();
}

/** Sisi pot lewat titik tengah antar cincin = kurva mulus tanpa sudut. */
function side(ctx: CanvasRenderingContext2D, v: View, r: readonly number[], y: (i: number) => number, sgn: 1 | -1, up: boolean) {
  const x = (i: number) => v.cx + sgn * r[i]! * v.s;
  for (let n = 1; n < RINGS - 1; n += 1) {
    const i = up ? n : RINGS - 1 - n;
    const j = up ? i + 1 : i - 1;
    ctx.quadraticCurveTo(x(i), y(i), (x(i) + x(j)) / 2, (y(i) + y(j)) / 2);
  }
  const end = up ? RINGS - 1 : 0;
  ctx.lineTo(x(end), y(end));
}

/* Bayangan silinder: satu baris piksel tembus pandang, ditarik per baris pot —
   jauh lebih murah daripada 32 gradasi baru tiap frame. */
const strips: Partial<Record<'raw' | 'gloss', HTMLCanvasElement>> = {};
function strip(kind: 'raw' | 'gloss'): HTMLCanvasElement {
  let c = strips[kind];
  if (c) return c;
  c = document.createElement('canvas');
  c.width = 128;
  c.height = 1;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, 'rgba(50,18,6,0.5)');
  grad.addColorStop(0.16, 'rgba(50,18,6,0.14)');
  if (kind === 'gloss') {
    grad.addColorStop(0.24, 'rgba(255,255,255,0.1)');
    grad.addColorStop(0.31, 'rgba(255,255,255,0.72)');
    grad.addColorStop(0.36, 'rgba(255,255,255,0.72)');
    grad.addColorStop(0.44, 'rgba(255,255,255,0.08)');
  } else {
    grad.addColorStop(0.34, 'rgba(255,240,225,0.3)');
  }
  grad.addColorStop(0.62, 'rgba(50,18,6,0.05)');
  grad.addColorStop(1, 'rgba(50,18,6,0.56)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 1);
  strips[kind] = c;
  return c;
}

function light(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150;
}

/** Warna motif: cokelat tua di atas warna muda, krem di atas warna gelap. */
export const motifInk = (under: string) => (light(under) ? '#5a2c18' : '#fff6e3');

export function drawPot(ctx: CanvasRenderingContext2D, v: View, pot: Pot, look: PotLook = {}): void {
  const { r, h } = pot;
  const spin = look.spin ?? 0;
  const clay = pot.fired ? FIRED : RAW;
  const yOf = (t: number) => v.baseY - h * v.s * t;
  const at = (theta: number, t: number): [number, number] => {
    const R = radiusAt(r, t) * v.s;
    return [v.cx + R * Math.sin(theta), yOf(t) + TILT * R * Math.cos(theta)];
  };

  ctx.save();
  silhouette(ctx, v, r, h);
  ctx.fillStyle = clay;
  ctx.fill();
  ctx.save();
  ctx.clip();

  // Glasir: cincin sewarna digabung jadi satu pita bertepi lengkung.
  const arc = (t: number, first: boolean) => {
    const R = radiusAt(r, t) * v.s;
    if (first) ctx.ellipse(v.cx, yOf(t), R + 1, R * TILT, 0, Math.PI, 0, true);
    else ctx.ellipse(v.cx, yOf(t), R + 1, R * TILT, 0, 0, Math.PI);
  };
  for (let i = 0; i < RINGS; ) {
    const c = pot.color[i] as PaintColor | null;
    let j = i;
    while (j + 1 < RINGS && pot.color[j + 1] === c) j += 1;
    if (c) {
      const lo = i === 0 ? 0 : (i - 0.5) / (RINGS - 1);
      const hi = j === RINGS - 1 ? 1 : (j + 0.5) / (RINGS - 1);
      ctx.beginPath();
      arc(lo, true);
      for (let k = Math.ceil(lo * (RINGS - 1)); k <= hi * (RINGS - 1); k += 1) ctx.lineTo(v.cx + r[k]! * v.s + 2, yOf(k / (RINGS - 1)));
      arc(hi, false);
      for (let k = Math.floor(hi * (RINGS - 1)); k >= lo * (RINGS - 1); k -= 1) ctx.lineTo(v.cx - r[k]! * v.s - 2, yOf(k / (RINGS - 1)));
      ctx.closePath();
      ctx.fillStyle = PAINT_HEX[c];
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,24,10,0.35)';
      ctx.lineWidth = Math.max(1, v.s * 0.5);
      ctx.stroke();
    }
    i = j + 1;
  }

  // Guratan jari: potongan garis pendek yang ikut berputar.
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1, v.s * 0.7);
  for (const half of [0, 1]) {
    ctx.beginPath();
    for (let g = 0; g < 9; g += 1) {
      const a0 = spin + g * 2.4 + half * Math.PI;
      let pen = false;
      for (let k = 0; k <= 8; k += 1) {
        const a = Math.atan2(Math.sin(a0 + k * 0.13), Math.cos(a0 + k * 0.13));
        if (Math.abs(a) >= Math.PI / 2) {
          pen = false;
          continue;
        }
        const [x, y] = at(a, 0.07 + g * 0.105 + k * 0.003);
        if (pen) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        pen = true;
      }
    }
    ctx.strokeStyle = half ? 'rgba(255,235,215,0.3)' : 'rgba(70,28,12,0.3)';
    ctx.stroke();
  }

  // Motif: tiap keping dilengkungkan titik demi titik ke badan pot.
  const bh = bandHeight(h);
  for (const b of pot.bands) {
    const mid = Math.max(bh / 2 + 1, Math.min(h - bh / 2 - 1, (b.ring / (RINGS - 1)) * h));
    const R = radiusAt(r, mid / h);
    const n = Math.max(6, Math.round((2 * Math.PI * R) / bh));
    const under = pot.color[Math.round((mid / h) * (RINGS - 1))];
    const ink = motifInk(under ? PAINT_HEX[under] : clay);
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    ctx.lineJoin = 'round';
    const angles: number[] = [];
    for (let k = 0; k < n; k += 1) {
      const raw = spin + (k / n) * Math.PI * 2;
      const a0 = Math.atan2(Math.sin(raw), Math.cos(raw));
      if (Math.abs(a0) <= Math.PI / 2 + Math.PI / n) angles.push(a0);
    }
    // Semua keping satu goresan = SATU jalur: jauh lebih ringan daripada satu
    // fill/stroke per keping (terukur di tablet dengan CPU diperlambat).
    for (const st of MOTIF_ART[b.motif]) {
      ctx.beginPath();
      for (const a0 of angles) {
        st.pts.forEach(([pu, pv], q) => {
          // Di balik tepi pot titiknya ditahan di tepi, jadi kepingnya menipis.
          const a = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, a0 + ((pu - 0.5) / n) * Math.PI * 2));
          const [x, y] = at(a, (mid + (pv - 0.5) * bh) / h);
          if (q) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        });
        if (st.fill) ctx.closePath();
      }
      if (st.fill) ctx.fill();
      else {
        ctx.lineWidth = (st.width ?? 0.1) * bh * v.s;
        ctx.stroke();
      }
    }
  }

  // Bayangan silinder, baris demi baris (langkah piksel utuh = tanpa sambungan).
  const img = strip(pot.fired ? 'gloss' : 'raw');
  const yTop = Math.floor(yOf(1) - r[RINGS - 1]! * v.s * TILT);
  const yEnd = Math.ceil(v.baseY + r[0]! * v.s * TILT);
  const row = Math.max(4, Math.round(v.s * 1.4));
  for (let y = yTop; y < yEnd; y += row) {
    const R = radiusAt(r, (v.baseY - y - row / 2) / (h * v.s)) * v.s + 1;
    ctx.drawImage(img, v.cx - R, y, R * 2, row);
  }
  ctx.restore();

  // Bibir: cincin tebal lalu rongga gelap.
  const top = r[RINGS - 1]! * v.s;
  const lipColor = pot.color[RINGS - 1];
  ctx.beginPath();
  ctx.ellipse(v.cx, yOf(1), top, top * TILT, 0, 0, Math.PI * 2);
  ctx.fillStyle = lipColor ? PAINT_HEX[lipColor] : pot.fired ? '#e08a60' : '#cb8062';
  ctx.fill();
  const wall = Math.min(3.2 * v.s, top * 0.3);
  ctx.beginPath();
  ctx.ellipse(v.cx, yOf(1) + wall * 0.1, top - wall, (top - wall) * TILT, 0, 0, Math.PI * 2);
  ctx.fillStyle = pot.fired ? '#7a3a20' : '#6d3522';
  ctx.fill();

  silhouette(ctx, v, r, h);
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = Math.max(1.2, v.s * 0.8);
  ctx.stroke();

  if (look.guide) {
    // Garis contoh di ATAS tanah liat: leher vas & botol tertutup gumpalan.
    silhouette(ctx, v, look.guide.r, look.guide.h);
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(4, v.s * 2.6);
    ctx.strokeStyle = look.guide.done ? '#ffd43b' : 'rgba(255,255,255,0.95)';
    ctx.stroke();
    ctx.lineWidth = Math.max(2, v.s * 1.3);
    ctx.setLineDash([v.s * 4, v.s * 3.6]);
    ctx.strokeStyle = look.guide.done ? '#2b8a3e' : '#3a2e20';
    ctx.stroke();
  }
  ctx.restore();
}

/** Kotak pandang yang memuat pot selebar 100 & setinggi `h` di kanvas w×hpx. */
export function fitView(w: number, height: number, h: number, below: number, pad: number, maxW = 100): View {
  const lip = (maxW / 2) * TILT;
  const units = h + lip * 2 + below;
  const s = Math.max(0.1, Math.min((w - pad * 2) / maxW, (height - pad * 2) / units));
  return { cx: w / 2, baseY: (height + units * s) / 2 - (lip + below) * s, s };
}

/** Meja putar: digambar di kanvas SENDIRI supaya kanvas pot tetap kosong di luar potnya. */
export function drawWheel(ctx: CanvasRenderingContext2D, v: View, spin: number): void {
  const y = v.baseY + 4 * v.s;
  const R = 46 * v.s;
  const thick = 6 * v.s;
  const flat = 0.2;
  ctx.fillStyle = '#8d9aa5';
  ctx.beginPath();
  ctx.ellipse(v.cx, y + thick, R, R * flat, 0, 0, Math.PI);
  ctx.lineTo(v.cx - R, y);
  ctx.lineTo(v.cx + R, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c7d0d8';
  ctx.beginPath();
  ctx.ellipse(v.cx, y, R, R * flat, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7b8894';
  for (let i = 0; i < 8; i += 1) {
    const a = spin + (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(v.cx + Math.sin(a) * R * 0.88, y + Math.cos(a) * R * flat * 0.86, 1.7 * v.s, 0.8 * v.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
