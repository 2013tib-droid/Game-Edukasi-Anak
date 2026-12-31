import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ABC, LETTERS, wrap } from '@/engine/core/cipher';
import { sfx } from '@/engine/audio/sound';

/**
 * Gambar SVG ruang sandi: roda huruf, lampu, dan brankas. Krem = huruf asli
 * (lingkaran luar), gelap = huruf sandi (lingkaran dalam), sama dengan kepingan
 * hurufnya. Tanpa ungu.
 */

const STEP = 360 / LETTERS;
const R_OUT = 176;
const R_IN = 130;
const at = (deg: number, r: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [r * Math.cos(a), r * Math.sin(a)];
};
const move = ([x, y]: readonly [number, number]) => `translate(${x.toFixed(2)} ${y.toFixed(2)})`;

export interface WheelProps {
  k: number;
  onTurn: (k: number) => void;
  locked: boolean;
  /** Petunjuk: huruf yang dinyalakan di masing-masing lingkaran. */
  outer?: string;
  inner?: string;
}

/**
 * Lingkaran dalam diputar dengan jari. Selagi diseret, hurufnya ditulis langsung
 * ke DOM (bukan state); state baru berubah waktu jari diangkat. Hurufnya selalu
 * tegak supaya tetap terbaca di bagian bawah roda.
 */
export function Wheel({ k, onTurn, locked, outer, inner }: WheelProps) {
  const svg = useRef<SVGSVGElement>(null);
  const ring = useRef<SVGGElement>(null);
  const label = useRef<SVGTextElement>(null);
  const turn = useRef(k); // posisi roda dalam satuan huruf, boleh pecahan selagi diseret
  const raf = useRef(0);
  const drag = useRef<{ id: number; from: number; last: number; moved: number } | null>(null);

  const paint = () => {
    const g = ring.current;
    if (!g) return;
    for (let i = 0; i < LETTERS; i += 1) g.children[i]!.setAttribute('transform', move(at((i - turn.current) * STEP, R_IN)));
    if (label.current) label.current.textContent = String(wrap(Math.round(turn.current)));
  };

  useEffect(() => {
    // Lewat jalan terdekat: dari 25 ke 0 maju satu, bukan mundur dua puluh lima.
    const from = turn.current;
    let to = k + LETTERS * Math.round((from - k) / LETTERS);
    if (Math.abs(to - from) < 0.001 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      to = k;
      turn.current = to;
      paint();
      return;
    }
    const t0 = performance.now();
    const ms = 160;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      turn.current = from + (to - from) * (1 - (1 - p) ** 2);
      if (p < 1) raf.current = requestAnimationFrame(tick);
      else {
        raf.current = 0;
        turn.current = k;
      }
      paint();
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, [k]);

  const angle = (e: ReactPointerEvent): number => {
    const r = svg.current!.getBoundingClientRect();
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
  };
  const down = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (locked || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, from: angle(e), last: Math.round(turn.current), moved: 0 };
  };
  const drive = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const a = angle(e);
    let by = a - d.from;
    if (by > 180) by -= 360;
    if (by < -180) by += 360;
    d.from = a;
    turn.current -= by / STEP;
    const now = Math.round(turn.current);
    if (now !== d.last) {
      d.last = now;
      sfx('tick');
    }
    if (!raf.current)
      raf.current = requestAnimationFrame(() => {
        raf.current = 0;
        paint();
      });
  };
  const up = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    cancelAnimationFrame(raf.current);
    raf.current = 0;
    const to = Math.round(turn.current);
    turn.current = wrap(to);
    paint();
    if (wrap(to) !== k) onTurn(wrap(to));
  };

  return (
    <svg ref={svg} viewBox="-200 -200 400 400" className="rs-wheel" data-k={k} role="img" aria-label={`Roda sandi, kunci ${k}`} onPointerDown={down} onPointerMove={drive} onPointerUp={up} onPointerCancel={up}>
      <circle r="198" fill="#f4e6c1" stroke="#8a6a3c" strokeWidth="4" />
      {[...ABC].map((c, i) => {
        const [x1, y1] = at((i + 0.5) * STEP, 153);
        const [x2, y2] = at((i + 0.5) * STEP, 197);
        return <line key={c} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#d3bd8b" strokeWidth="2" />;
      })}
      {[...ABC].map((c, i) => (
        <g key={c} transform={move(at(i * STEP, R_OUT))}>
          {outer === c && <circle r="21" className="rs-glow" />}
          <text y="11" className="rs-wheel__out">{c}</text>
        </g>
      ))}
      <circle r="153" fill="#1f4653" stroke="#14323c" strokeWidth="4" />
      <g ref={ring}>
        {[...ABC].map((c) => (
          <g key={c}>
            {inner === c && <circle r="17" className="rs-glow" />}
            <text y="10" className={`rs-wheel__in${inner === c ? ' rs-wheel__in--on' : ''}`}>{c}</text>
          </g>
        ))}
      </g>
      <circle r="104" fill="#2d6070" stroke="#14323c" strokeWidth="4" />
      <circle r="62" fill="#f0b93c" stroke="#a9761a" strokeWidth="4" />
      {[0, 60, 120, 180, 240, 300].map((a) => {
        const [x, y] = at(a, 83);
        return <circle key={a} cx={x} cy={y} r="6" fill="#f0b93c" opacity="0.65" />;
      })}
      <text y="-20" className="rs-wheel__cap">Kunci</text>
      <text ref={label} y="36" className="rs-wheel__n">{k}</text>
    </svg>
  );
}

export function BulbArt({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 60 84" className="rs-bulb" aria-hidden>
      {on && <circle cx="30" cy="32" r="30" fill="#ffd95e" opacity="0.32" />}
      <path d="M30 8 a24 24 0 0 1 14 43.5 c-3 2.6 -4 5 -4 8.5 h-20 c0 -3.500 -1 -5.900 -4 -8.500 A24 24 0 0 1 30 8 Z" fill={on ? '#ffd95e' : '#4a6a74'} stroke={on ? '#fff3c0' : '#7d98a0'} strokeWidth="3" />
      <rect x="20" y="62" width="20" height="6" rx="2" fill="#b9c4c6" />
      <rect x="22" y="70" width="16" height="6" rx="2" fill="#8d9a9d" />
      <text x="30" y="43" textAnchor="middle" fontSize="28" fontWeight="900" fill={on ? '#5a3c05' : '#d5e1e4'}>{on ? 1 : 0}</text>
    </svg>
  );
}

export function SafeArt({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 120 92" className="rs-safe" aria-hidden>
      <rect x="6" y="6" width="84" height="74" rx="9" fill="#5f7b84" stroke="#1f3a44" strokeWidth="4" />
      <rect x="16" y="78" width="14" height="9" rx="2" fill="#1f3a44" />
      <rect x="66" y="78" width="14" height="9" rx="2" fill="#1f3a44" />
      {open ? (
        <>
          <rect x="15" y="15" width="66" height="56" rx="5" fill="#1f3a44" />
          <path d="M48 23 l6.500 13.200 14.500 2.100 -10.500 10.200 2.500 14.500 -13 -6.900 -13 6.900 2.500 -14.500 -10.500 -10.200 14.500 -2.100 Z" fill="#f7c948" stroke="#fff3c0" strokeWidth="2.500" strokeLinejoin="round" />
          <path d="M82 13 L114 22 V72 L82 74 Z" fill="#7f9aa2" stroke="#1f3a44" strokeWidth="4" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <rect x="15" y="15" width="66" height="56" rx="5" fill="#7f9aa2" stroke="#1f3a44" strokeWidth="3" />
          <circle cx="48" cy="43" r="15" fill="#f0b93c" stroke="#1f3a44" strokeWidth="3" />
          <path d="M48 31 V55 M36 43 H60" stroke="#1f3a44" strokeWidth="4" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
