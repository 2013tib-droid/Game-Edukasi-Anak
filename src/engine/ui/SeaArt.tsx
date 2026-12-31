import type { ReactNode, Ref } from 'react';
import { FLOOR, TOP, STEP_M, keyText, num, valuesOf, type MarkId, type Pt, type SeaGrid } from '@/engine/core/sea';

/**
 * Gambar Kapal Penjelajah: peta laut & penampang laut, keduanya 400 × 400.
 * Gaya peta navigasi yang tenang (anak kelas 5–6), tanpa tokoh, TANPA UNGU.
 */
export const VIEW = 400;

/* ---------- peta ---------- */

const EDGE = 42; // ruang angka di kiri & bawah
const PAD = 12;

/** Letak titik di gambar. `petak` = tengah kotaknya, yang lain = persilangan garis. */
export function toXY(grid: SeaGrid, [x, y]: Pt): [number, number] {
  const n = valuesOf(grid);
  const span = VIEW - EDGE - PAD;
  if (grid === 'petak') {
    const c = span / n.length;
    return [EDGE + (x - 0.5) * c, VIEW - EDGE - (y - 0.5) * c];
  }
  const inset = 20;
  const u = (span - inset * 2) / (n.length - 1);
  return [EDGE + inset + (x - n[0]!) * u, VIEW - EDGE - inset - (y - n[0]!) * u];
}
export const unitOf = (grid: SeaGrid): number => toXY(grid, [2, 1])[0] - toXY(grid, [1, 1])[0];

/** Titik terdekat dari sebuah letak di gambar. */
export function fromXY(grid: SeaGrid, px: number, py: number): Pt {
  const v = valuesOf(grid);
  const [ox, oy] = toXY(grid, [v[0]!, v[0]!]);
  const u = unitOf(grid);
  const at = (d: number) => v[Math.max(0, Math.min(v.length - 1, Math.round(d / u)))]!;
  return [at(px - ox), at(oy - py)];
}

export function SeaMap({ grid, tinted, axis, children, svgRef }: {
  grid: SeaGrid;
  /** Petunjuk 1: angka mendatar biru, angka tegak jingga. */
  tinted?: boolean;
  /** Garis cermin yang ditonjolkan. */
  axis?: 'tegak' | 'datar';
  children?: ReactNode;
  svgRef?: Ref<SVGSVGElement>;
}) {
  const vals = valuesOf(grid);
  const cell = grid === 'petak';
  const lo = EDGE;
  const hi = VIEW - EDGE;
  const lines = cell ? [...vals, vals.length + 1] : vals;
  const at = (v: number) => (cell ? toXY(grid, [v, v])[0] - unitOf(grid) / 2 : toXY(grid, [v, v])[0]);
  return (
    <svg ref={svgRef} viewBox={`0 0 ${VIEW} ${VIEW}`} className="kp-map" role="img" aria-label="Peta laut">
      <rect x="2" y="2" width={VIEW - 4} height={VIEW - 4} rx="16" fill="#f6ecd2" stroke="#8a6a3c" strokeWidth="4" />
      <rect x={lo} y={PAD} width={VIEW - EDGE - PAD} height={VIEW - EDGE - PAD} fill="#cfe5e4" />
      {/* Riak air, supaya petanya terasa laut. */}
      <g stroke="#b4d5d6" strokeWidth="3" fill="none" strokeLinecap="round">
        {[[82, 60], [250, 92], [146, 172], [318, 214], [92, 268], [232, 316]].map(([x, y]) => (
          <path key={x} d={`M${x} ${y} q8 -8 16 0 t16 0`} />
        ))}
      </g>
      <g stroke="#83aeb3" strokeWidth="1.8">
        {lines.map((v) => (
          <g key={v}>
            <line x1={at(v)} y1={PAD} x2={at(v)} y2={hi} />
            <line x1={lo} y1={VIEW - at(v)} x2={VIEW - PAD} y2={VIEW - at(v)} />
          </g>
        ))}
      </g>
      {!cell && (
        <g stroke="#23505f" strokeWidth="4" strokeLinecap="round">
          <line x1={at(0)} y1={PAD + 2} x2={at(0)} y2={hi - 2} className={axis === 'tegak' ? 'kp-axis--on' : undefined} />
          <line x1={lo + 2} y1={VIEW - at(0)} x2={VIEW - PAD - 2} y2={VIEW - at(0)} className={axis === 'datar' ? 'kp-axis--on' : undefined} />
        </g>
      )}
      <g fontSize="25" fontWeight="900" textAnchor="middle" fill="#3b4a4f">
        {vals.map((v) => (
          <g key={v}>
            <text x={toXY(grid, [v, v])[0]} y={VIEW - 12} fill={tinted ? 'var(--kp-x)' : undefined}>{keyText(grid, 0, v)}</text>
            <text x={EDGE / 2 + 1} y={toXY(grid, [v, v])[1] + 9} fill={tinted ? 'var(--kp-y)' : undefined}>{keyText(grid, 1, v)}</text>
          </g>
        ))}
      </g>
      {children}
    </svg>
  );
}

/** Semua benda digambar di sekitar (0, 0) dalam kotak ±20. */
export function ShipArt() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#26373d" strokeWidth="2.4">
      <path d="M-1 -4 V-19" />
      <path d="M0 -19 L11 -14.5 L0 -10 Z" fill="#e8a33a" />
      <rect x="-9" y="-6" width="17" height="9" rx="1.5" fill="#fffaf0" />
      <path d="M-5 -1.5 h3 M2 -1.5 h3" stroke="#2f7fb8" strokeWidth="3.4" />
      <path d="M-19 3 H19 L13 15 Q12 17 10 17 H-11 Q-13 17 -14 15 Z" fill="#c8452f" />
      <path d="M-16 8.5 H16" stroke="#fffaf0" strokeWidth="2.6" />
    </g>
  );
}

export function MarkArt({ id }: { id: MarkId | 'kunci' | 'bendera' }) {
  const s = { strokeLinejoin: 'round', strokeLinecap: 'round', stroke: '#26373d', strokeWidth: 2.2 } as const;
  switch (id) {
    case 'pulau':
      return (
        <g {...s}>
          <ellipse cx="0" cy="11" rx="18" ry="7" fill="#ecd39a" />
          <path d="M1 10 Q-2 0 2 -8" fill="none" stroke="#7a5230" strokeWidth="4" />
          <path d="M2 -8 Q-8 -17 -15 -7 Q-7 -10 2 -8 Q12 -17 17 -6 Q9 -10 2 -8 Q1 -17 8 -19" fill="#3f8f55" />
        </g>
      );
    case 'mercusuar':
      return (
        <g {...s}>
          <path d="M-12 17 Q0 9 12 17 Z" fill="#8f9a9c" />
          <path d="M-7 14 L-4.5 -7 H4.5 L7 14 Z" fill="#fffaf0" />
          <path d="M-6 6 L-5.2 0 H5.2 L6 6 Z" fill="#c8452f" />
          <rect x="-5" y="-14" width="10" height="7" fill="#ffd257" />
          <path d="M-7 -14 L0 -20 L7 -14 Z" fill="#c8452f" />
        </g>
      );
    case 'pelampung':
      return (
        <g {...s}>
          <path d="M-7 5 L-3 -11 H3 L7 5 Z" fill="#f08a24" />
          <path d="M-5.4 -1.5 H5.4" stroke="#fffaf0" strokeWidth="4" />
          <circle cx="0" cy="-14.5" r="3.6" fill="#ffd257" />
          <path d="M-13 5 H13 L9 13 H-9 Z" fill="#24566a" />
        </g>
      );
    case 'peti':
      return (
        <g {...s}>
          <path d="M-15 -2 Q-15 -13 0 -13 Q15 -13 15 -2 Z" fill="#b9773a" />
          <rect x="-15" y="-2" width="30" height="15" rx="2" fill="#a2612b" />
          <path d="M-15 -2 H15" stroke="#f0b93c" strokeWidth="3.6" />
          <rect x="-4" y="-4.5" width="8" height="9" rx="1.5" fill="#f0b93c" />
        </g>
      );
    case 'kunci':
      return (
        <g {...s} fill="none">
          <circle cx="-8" cy="0" r="13" fill="#fff3cd" stroke="none" />
          <circle cx="9" cy="0" r="11" fill="#fff3cd" stroke="none" />
          <g stroke="#26373d" strokeWidth="7.4">
            <circle cx="-8" cy="0" r="6" />
            <path d="M-2 0 H15 M8 0 V6 M14 0 V6" />
          </g>
          <g stroke="#f0b93c" strokeWidth="3.6">
            <circle cx="-8" cy="0" r="6" />
            <path d="M-2 0 H15 M8 0 V6 M14 0 V6" />
          </g>
        </g>
      );
    case 'bendera':
      return (
        <g {...s}>
          <circle cx="0" cy="0" r="4.4" fill="#fffaf0" />
          <path d="M0 0 V-27" strokeWidth="3" />
          <path d="M1 -27 L19 -20.5 L1 -14 Z" fill="#e8a33a" />
        </g>
      );
  }
}

/** Karang di atas satu persilangan garis. */
export function ReefArt() {
  return (
    <g strokeLinejoin="round" stroke="#3b3a36" strokeWidth="2.2">
      <path d="M-18 12 L-12 -5 L-5 2 L1 -14 L9 0 L13 -4 L18 12 Z" fill="#7d766b" />
      <path d="M-12 -5 L-9 6 M1 -14 L3 1" fill="none" stroke="#a89f90" />
      <path d="M-20 13 q5 -5 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#fffaf0" strokeWidth="3" />
    </g>
  );
}

/* ---------- penampang laut ---------- */

export const yOf = (m: number): number => 26 + (TOP - m) * 3.85;
export const meterAt = (py: number, max: number): number =>
  Math.max(FLOOR, Math.min(max, Math.round((TOP - (py - 26) / 3.85) / STEP_M) * STEP_M));

const TICKS = Array.from({ length: (TOP - FLOOR) / STEP_M + 1 }, (_, i) => TOP - i * STEP_M);
export const RULER = 78;

export function Depths({ labels, children, svgRef }: { labels: 'all' | 'few' | 'zero'; children?: ReactNode; svgRef?: Ref<SVGSVGElement> }) {
  const show = (m: number) => labels === 'all' || m === 0 || (labels === 'few' && Math.abs(m) === STEP_M);
  return (
    <svg ref={svgRef} viewBox={`0 0 ${VIEW} ${VIEW}`} className="kp-map" role="img" aria-label="Penampang laut">
      <defs>
        <linearGradient id="kp-deep" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fcbd3" />
          <stop offset="1" stopColor="#1f5a72" />
        </linearGradient>
        <clipPath id="kp-frame">
          <rect x="2" y="2" width={VIEW - 4} height={VIEW - 4} rx="16" />
        </clipPath>
        <clipPath id="kp-inner">
          <rect x="4" y="4" width={VIEW - 8} height={VIEW - 8} rx="14" />
        </clipPath>
      </defs>
      <g clipPath="url(#kp-frame)">
        <rect width={VIEW} height={VIEW} fill="#f3efdc" />
        <rect y={yOf(0)} width={VIEW} height={VIEW} fill="url(#kp-deep)" />
        <path d="M0 392 Q70 374 150 386 T300 382 T400 388 V400 H0 Z" fill="#d9bd84" />
        <path d={`M0 ${yOf(0)} ${'q10 -7 20 0 t20 0 '.repeat(10)}`} fill="none" stroke="#fffaf0" strokeWidth="4" />
        <rect x="0" y="0" width={RULER} height={VIEW} fill="#fff8e6" stroke="#8a6a3c" strokeWidth="2.5" />
      </g>
      <rect x="2" y="2" width={VIEW - 4} height={VIEW - 4} rx="16" fill="none" stroke="#8a6a3c" strokeWidth="4" />
      <g fontSize="25" fontWeight="900" textAnchor="end" fill="#26373d">
        {TICKS.map((m) => (
          <g key={m}>
            <line x1={RULER - (show(m) ? 16 : 12)} x2={RULER} y1={yOf(m)} y2={yOf(m)} stroke="#26373d" strokeWidth={m === 0 ? 5 : 3} />
            {show(m) && <text x={RULER - 20} y={yOf(m) + 9}>{num(m)}</text>}
          </g>
        ))}
      </g>
      {children}
    </svg>
  );
}

/** Kapal derek di permukaan; lengannya di x = 215. */
export function CraneArt() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#26373d" strokeWidth="3.4">
      <path d={`M318 ${yOf(0) - 20} V12`} strokeWidth="9" stroke="#26373d" />
      <path d={`M318 ${yOf(0) - 20} V12`} strokeWidth="4" stroke="#f0b93c" />
      <path d="M340 12 H208" strokeWidth="10" />
      <path d="M340 12 H208" strokeWidth="5" stroke="#f0b93c" />
      <rect x="338" y={yOf(0) - 48} width="34" height="28" rx="3" fill="#fffaf0" />
      <path d={`M272 ${yOf(0) - 20} H388 L376 ${yOf(0) + 16} H286 Z`} fill="#c8452f" />
    </g>
  );
}

export function HookArt() {
  return (
    <g strokeLinecap="round" fill="none">
      <path d="M0 -14 V-3 Q0 0 4 2 A9 9 0 1 1 -9 9" stroke="#26373d" strokeWidth="9" transform="translate(0 -4)" />
      <path d="M0 -14 V-3 Q0 0 4 2 A9 9 0 1 1 -9 9" stroke="#ffd257" strokeWidth="4.4" transform="translate(0 -4)" />
    </g>
  );
}

export function SubArt() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#26373d" strokeWidth="3">
      <path d="M-4 -14 V-27 H8" fill="none" strokeWidth="5" />
      <rect x="-16" y="-22" width="26" height="12" rx="4" fill="#e8a33a" />
      <path d="M-46 -9 L-34 0 L-46 9 Z" fill="#c9622b" />
      <rect x="-37" y="-14" width="80" height="28" rx="14" fill="#f0b93c" />
      <circle cx="-14" cy="0" r="6" fill="#cfe5e4" />
      <circle cx="6" cy="0" r="6" fill="#cfe5e4" />
      <circle cx="26" cy="0" r="6" fill="#cfe5e4" />
    </g>
  );
}

export function LampArt() {
  return (
    <g strokeLinejoin="round" stroke="#26373d" strokeWidth="2.6">
      <circle r="21" fill="#ffd257" opacity="0.4" stroke="none" />
      <rect x="-9" y="-10" width="18" height="20" rx="4" fill="#ffd257" />
      <path d="M-12 -10 L0 -18 L12 -10 Z" fill="#c8452f" />
    </g>
  );
}
