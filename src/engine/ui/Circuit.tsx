import type { PointerEvent as ReactPointerEvent, ReactNode, Ref } from 'react';
import type { Bright, Circuit, CircuitPart, DiagramKind, DiagramSpec, Terminal, Wire, WireArt, WireThing } from '@/engine/core/circuit';
import { BOARD, REACH, brightOf, simulate, terminalsOf } from '@/engine/core/circuit';
import { EcoPic } from './Eco';
import { LabPic } from './Lab';
import ItemPic from './ItemPic';

/**
 * Gambar Bengkel Listrik — semuanya SVG engine: papan kerja dengan komponen
 * yang benar-benar menyala menurut `simulate()`, kabel dengan arus berjalan,
 * diagram berlambang baku, dan benda uji 64×64.
 */

const INK = '#22303c';
const WIRES = ['#ff6b6b', '#4dabf7', '#51cf66', '#ffd43b', '#3bc9db', '#ff922b', '#f8f9fa', '#94d82d'];
const FIXED_WIRE = '#a5b4c1';

/* ---------- lampu ---------- */

const GLASS = ['#dfe7ec', '#f3dd9a', '#ffe066', '#fff3bf'] as const;
const HALO = [0, 0.22, 0.5, 0.75] as const;

/** Bohlam berpusat di (0,0), jari-jari 15. */
function Bulb({ bright, broken }: { bright: Bright; broken?: boolean }) {
  return (
    <>
      {bright > 0 && <circle r={bright === 1 ? 20 : bright === 2 ? 27 : 34} fill="#ffd43b" opacity={HALO[bright]} />}
      {bright === 3 &&
        [0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <path key={a} d="M0 -21V-28" stroke="#fff3bf" strokeWidth="3" strokeLinecap="round" transform={`rotate(${a})`} />
        ))}
      <circle r="15" fill={broken ? '#aab4bb' : GLASS[bright]} stroke={INK} strokeWidth="2.5" />
      {broken ? (
        <>
          <path d="M-5 13V3l3 -6M5 13V5l4 -3" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M-9 -8l5 3l-2 4M7 -10l-3 4" stroke="#6c7a84" strokeWidth="1.6" fill="none" />
        </>
      ) : (
        <path
          d="M-5 13V2l3 -5l2 5l2 -5l3 5V13"
          stroke={bright ? '#e8590c' : '#5c6b75'}
          strokeWidth="2"
          fill="none"
          strokeLinejoin="round"
        />
      )}
    </>
  );
}

/* ---------- komponen di papan ---------- */

const NAME: Record<CircuitPart['kind'], string> = {
  baterai: 'Baterai',
  lampu: 'Lampu',
  kipas: 'Kipas',
  bel: 'Bel',
  saklar: 'Saklar',
  celah: 'Celah uji',
};

export const partName = (p: CircuitPart) => (p.label ? `${NAME[p.kind]} ${p.label}` : NAME[p.kind]);

function PartArt({ p, glow }: { p: CircuitPart; glow: number }) {
  const on = brightOf(glow);
  const lead = (w: number) => (
    <path d={`M${-REACH} 0H${-w}M${w} 0H${REACH}`} stroke="#ced4da" strokeWidth="4" strokeLinecap="round" />
  );
  switch (p.kind) {
    case 'baterai': {
      const cells = p.cells ?? 1;
      const w = 60 / cells;
      return (
        <>
          {lead(30)}
          {Array.from({ length: cells }, (_, i) => (
            <g key={i} transform={`translate(${-30 + i * w} 0)`}>
              <rect x="0" y="-13" width={w - 3} height="26" rx="4" fill="#343a40" stroke={INK} strokeWidth="2" />
              <rect x={(w - 3) * 0.62} y="-13" width={(w - 3) * 0.38} height="26" rx="4" fill="#f59f00" />
              <rect x={w - 3} y="-5" width="3" height="10" fill="#ced4da" />
              {/* isi baterai */}
              <rect x="4" y="5" width={(w - 3) * 0.5} height="5" rx="1.5" fill="#6c7780" />
              <rect x="4" y="5" width={(w - 3) * (p.dead ? 0.06 : 0.5)} height="5" rx="1.5" fill={p.dead ? '#ff6b6b' : '#51cf66'} />
            </g>
          ))}
          <path d="M-24 -4h8" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M15 -3h8M19 -7v8" stroke="#22303c" strokeWidth="2.6" strokeLinecap="round" />
        </>
      );
    }
    case 'lampu':
      return (
        <>
          {lead(13)}
          {!p.removed && (
            <g transform="translate(0 -20)">
              <Bulb bright={on} broken={p.broken} />
            </g>
          )}
          {p.removed && <path d="M-9 -9q9 6 18 0" stroke="#ced4da" strokeWidth="2.5" fill="none" strokeDasharray="3 3" />}
          <rect x="-13" y="-6" width="26" height="13" rx="4" fill="#868e96" stroke={INK} strokeWidth="2" />
          <path d="M-9 -1h18M-9 3h18" stroke="#ced4da" strokeWidth="1.5" />
        </>
      );
    case 'kipas':
      return (
        <>
          {lead(13)}
          <circle cy="-20" r="20" fill="#e7f5ff" stroke={INK} strokeWidth="2.5" />
          <g transform="translate(0 -20)">
            <g className={on ? 'wl-spin' : undefined}>
              {[0, 120, 240].map((a) => (
                <path key={a} d="M0 0C-9 -5 -8 -16 0 -16C6 -15 5 -6 0 0z" fill="#339af0" transform={`rotate(${a})`} />
              ))}
            </g>
            <circle r="4" fill={INK} />
          </g>
          <rect x="-13" y="-3" width="26" height="10" rx="4" fill="#868e96" stroke={INK} strokeWidth="2" />
        </>
      );
    case 'bel':
      return (
        <>
          {lead(13)}
          <g transform="translate(0 -18)">
            <g className={on ? 'wl-ring' : undefined}>
              <path d="M-16 10C-12 6 -13 -14 0 -14S12 6 16 10z" fill="#fcc419" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
              <circle cy="13" r="4" fill="#e8590c" stroke={INK} strokeWidth="1.5" />
            </g>
            {on > 0 && <path d="M-22 -8q-5 8 0 15M22 -8q5 8 0 15" stroke="#ffe066" strokeWidth="3" fill="none" strokeLinecap="round" />}
          </g>
          <rect x="-13" y="-1" width="26" height="8" rx="4" fill="#868e96" stroke={INK} strokeWidth="2" />
        </>
      );
    case 'saklar':
      return (
        <>
          {lead(20)}
          <rect x="-28" y="4" width="56" height="9" rx="4" fill="#495057" stroke={INK} strokeWidth="2" />
          <path
            d={p.closed ? 'M-18 0H18' : 'M-18 0L12 -20'}
            stroke={p.closed ? '#51cf66' : '#ff8787'}
            strokeWidth="6"
            strokeLinecap="round"
          />
          <circle cx="-18" r="5" fill="#f1f3f5" stroke={INK} strokeWidth="2" />
          <circle cx="18" r="5" fill="#f1f3f5" stroke={INK} strokeWidth="2" />
        </>
      );
    case 'celah':
      return (
        <>
          <path d={`M${-REACH} 0H-26M26 0H${REACH}`} stroke="#ced4da" strokeWidth="4" strokeLinecap="round" />
          <path d="M-28 -7l10 3v8l-10 3zM28 -7l-10 3v8l10 3z" fill="#f59f00" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </>
      );
  }
}

/* ---------- kabel ---------- */

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

interface End {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export function wirePath(p: End, q: End, h: number = BOARD.h): string {
  const k = clamp(18 + Math.hypot(p.x - q.x, p.y - q.y) * 0.3, 22, 62);
  // Dua ujung segaris yang tidak saling berhadapan: kabel lurusnya akan
  // tersembunyi di belakang komponen (mis. korsleting) — lengkungkan ke samping.
  const [l, r] = p.x <= q.x ? [p, q] : [q, p];
  const [t, b] = p.y <= q.y ? [p, q] : [q, p];
  const flat = p.dx !== 0 && q.dx !== 0 && Math.abs(p.y - q.y) < 16 && !(l.dx > 0 && r.dx < 0);
  const tall = p.dy !== 0 && q.dy !== 0 && Math.abs(p.x - q.x) < 16 && !(t.dy > 0 && b.dy < 0);
  const by = !flat ? 0 : Math.max(p.y, q.y) + 45 <= h ? 40 : -52;
  const bx = !tall ? 0 : Math.max(p.x, q.x) + 45 <= BOARD.w ? 40 : -52;
  const c = (e: End) => `${clamp(e.x + e.dx * k + bx, 5, BOARD.w - 5)} ${clamp(e.y + e.dy * k + by, 5, h - 5)}`;
  return `M${p.x} ${p.y}C${c(p)} ${c(q)} ${q.x} ${q.y}`;
}

export interface BoardProps {
  circuit: Circuit;
  /** Jumlah kabel pertama yang terpasang mati (abu-abu). */
  fixed?: number;
  /** Tinggi papan (satuan papan), bawaan `BOARD.h`. */
  h?: number;
  svgRef?: Ref<SVGSVGElement>;
  /** Kabel yang ujungnya lepas (indeks) — digambar menggantung. */
  loose?: number[];
  selected?: Terminal | null;
  glowTerminals?: Terminal[];
  ghost?: Wire | null;
  /** Kabel yang ditandai (petunjuk): lepas ini. */
  markWire?: number | null;
  /** Kabel yang tetap berarus (petunjuk `copot`). */
  liveWires?: number[];
  markPart?: string | null;
  shakePart?: string | null;
  rubberRef?: Ref<SVGPathElement>;
  onTerminal?: (id: Terminal, e: ReactPointerEvent<SVGElement>) => void;
  onWire?: (i: number) => void;
  onPart?: (id: string) => void;
  /** Komponen yang bisa disentuh. */
  touchable?: (p: CircuitPart) => boolean;
  house?: boolean;
  children?: ReactNode;
}

/** Empat ruang rumah (misi besar): tiga berlampu, satu tempat baterai. */
const ROOMS = [
  { x: 6, y: 6, w: 141, h: 114 },
  { x: 153, y: 6, w: 141, h: 114 },
  { x: 6, y: 126, w: 141, h: 118 },
  { x: 153, y: 126, w: 141, h: 118 },
];

export function CircuitBoard({
  circuit,
  fixed = 0,
  h = BOARD.h,
  svgRef,
  loose = [],
  selected,
  glowTerminals = [],
  ghost,
  markWire,
  liveWires,
  markPart,
  shakePart,
  rubberRef,
  onTerminal,
  onWire,
  onPart,
  touchable,
  house,
  children,
}: BoardProps) {
  const active: Circuit = loose.length ? { ...circuit, wires: circuit.wires.filter((_, i) => !loose.includes(i)) } : circuit;
  const sim = simulate(active);
  const ends = new Map(terminalsOf(circuit.parts).map((t) => [t.id, t]));
  let flowIx = -1;

  return (
    <div className={'wl-board' + (sim.short ? ' wl-board--short' : '')} style={{ ['--wl-h' as string]: h }}>
      <svg ref={svgRef} viewBox={`0 0 ${BOARD.w} ${h}`} className="wl-svg">
        {house
          ? ROOMS.map((r, i) => {
              const lamp = circuit.parts.find((p) => p.kind === 'lampu' && p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h);
              const lit = lamp && brightOf(sim.glow[lamp.id] ?? 0) > 0;
              return <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx="6" fill={lit ? '#6b5a1f' : '#24425c'} stroke="#5b7f9e" strokeWidth="2.5" />;
            })
          : Array.from({ length: 11 }, (_, i) => (
              <path key={i} d={`M${25 + i * 25} 0V${h}M0 ${25 + i * 25}H${BOARD.w}`} stroke="#2a4a66" strokeWidth="1" />
            ))}

        {/* kabel */}
        {circuit.wires.map((w, i) => {
          const p = ends.get(w[0])!;
          const q = ends.get(w[1])!;
          const isFixed = i < fixed;
          if (loose.includes(i)) {
            const mx = clamp((p.x + q.x) / 2 + p.dx * 26, 14, BOARD.w - 14);
            const my = clamp((p.y + q.y) / 2 + p.dy * 26, 14, h - 14);
            const d = `M${p.x} ${p.y}Q${p.x + p.dx * 26} ${p.y + p.dy * 26} ${mx} ${my}`;
            return (
              <g key={i} data-wire={i} className={'wl-wire' + (markPart === `kabel:${i}` ? ' wl-wire--mark' : '')} onClick={() => onWire?.(i)}>
                <path d={d} stroke="transparent" strokeWidth="34" fill="none" strokeLinecap="round" />
                <path d={d} stroke={INK} strokeWidth="8" fill="none" strokeLinecap="round" />
                <path d={d} stroke={WIRES[i % WIRES.length]} strokeWidth="5" fill="none" strokeLinecap="round" />
                <circle cx={mx} cy={my} r="4.5" fill="#e8b27a" stroke={INK} strokeWidth="1.5" />
              </g>
            );
          }
          flowIx += 1;
          const amp = sim.short ? 0 : (sim.flow[flowIx] ?? 0);
          const d = wirePath(p, q, h);
          const live = Math.abs(amp) > 0.15;
          return (
            <g
              key={`${w[0]}-${w[1]}`}
              data-wire={i}
              className={'wl-wire' + (markWire === i ? ' wl-wire--mark' : '') + (liveWires?.includes(i) ? ' wl-wire--live' : '')}
              onClick={() => onWire?.(i)}
            >
              {onWire && <path d={d} stroke="transparent" strokeWidth="24" fill="none" />}
              <path className="wl-wire__edge" d={d} stroke={INK} strokeWidth="8" fill="none" strokeLinecap="round" />
              <path d={d} stroke={isFixed ? FIXED_WIRE : WIRES[(i - fixed) % WIRES.length]} strokeWidth="5" fill="none" strokeLinecap="round" />
              {live && <path className={'wl-flow' + (amp < 0 ? ' wl-flow--back' : '')} d={d} stroke="#fffbe6" strokeWidth="3" fill="none" strokeDasharray="1 13" strokeLinecap="round" />}
            </g>
          );
        })}
        {ghost && ends.has(ghost[0]) && (
          <path className="wl-ghost" d={wirePath(ends.get(ghost[0])!, ends.get(ghost[1])!, h)} stroke="#ffe066" strokeWidth="5" fill="none" strokeDasharray="8 7" strokeLinecap="round" />
        )}

        {/* komponen */}
        {circuit.parts.map((p) => {
          const can = !!onPart && (touchable?.(p) ?? true);
          const v = p.dir === 'v';
          return (
            <g
              key={p.id}
              data-part={p.id}
              transform={`translate(${p.x} ${p.y})`}
              className={'wl-part' + (can ? ' wl-part--can' : '')}
              onClick={can ? () => onPart!(p.id) : undefined}
              role={can ? 'button' : undefined}
              aria-label={partName(p)}
            >
              <g className={shakePart === p.id ? 'wl-shake' : undefined}>
                {markPart === p.id && (
                  <rect className="wl-mark" x={v ? -26 : -32} y={v ? -34 : -44} width={v ? 52 : 64} height={v ? 68 : 60} rx="12" fill="none" stroke="#ffe066" strokeWidth="4" />
                )}
                {can && <rect x={v ? -28 : -30} y={v ? -30 : -42} width={v ? 56 : 60} height={v ? 60 : 72} fill="transparent" />}
                <g transform={v ? 'rotate(90)' : undefined}>
                  <PartArt p={p} glow={sim.glow[p.id] ?? 0} />
                </g>
                {p.label && (
                  <text
                    className="wl-text"
                    // Satu huruf di samping bohlam (hemat tinggi saat lampu bertumpuk); nama ruangan di bawahnya.
                    x={v || (p.label.length === 1 && p.kind !== 'baterai') ? 23 : 0}
                    y={v ? 5 : p.kind === 'baterai' ? 29 : p.label.length === 1 ? -20 : 24}
                    textAnchor={v || (p.label.length === 1 && p.kind !== 'baterai') ? 'start' : 'middle'}
                  >
                    {p.label}
                  </text>
                )}
              </g>
            </g>
          );
        })}

        {/* terminal */}
        {[...ends.values()].map((t) => (
          <g key={t.id} data-terminal={t.id} className={onTerminal ? 'wl-term wl-term--can' : 'wl-term'} onPointerDown={onTerminal && ((e) => onTerminal(t.id, e))}>
            {onTerminal && <circle cx={t.x} cy={t.y} r="22" fill="transparent" />}
            {(selected === t.id || glowTerminals.includes(t.id)) && <circle className="wl-term__ring" cx={t.x} cy={t.y} r="13" fill="none" stroke="#ffe066" strokeWidth="4" />}
            <circle cx={t.x} cy={t.y} r={onTerminal ? 8 : 5} fill={onTerminal ? '#ffd43b' : '#dee2e6'} stroke={INK} strokeWidth="2.5" />
          </g>
        ))}
        <path ref={rubberRef} className="wl-rubber" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" />
      </svg>
      {sim.short && (
        <span className="wl-short" aria-hidden>
          ⚡ Korsleting!
        </span>
      )}
      {children}
    </div>
  );
}

/* ---------- diagram berlambang ---------- */

/** Lambang baku berpusat di (0,0), kawat keluar di x = ±14. */
function Symbol({ kind }: { kind: DiagramKind | 'baterai' }) {
  switch (kind) {
    case 'lampu':
      return (
        <>
          <circle r="11" fill="#fff" />
          <path d="M-14 0h3M11 0h3" />
          <circle r="11" fill="none" />
          <path d="M-7.8 -7.8L7.8 7.8M7.8 -7.8L-7.8 7.8" />
        </>
      );
    case 'kipas':
      return (
        <>
          <circle r="11" fill="#fff" />
          <path d="M-14 0h3M11 0h3" />
          <path d="M-5 5V-5L0 1L5 -5V5" />
        </>
      );
    case 'saklar':
      return (
        <>
          <rect x="-13" y="-3" width="26" height="6" fill="#fff" stroke="none" />
          <path d="M-14 0h4M10 0h4M-10 0L8 -10" />
          <circle cx="-10" r="2.4" fill={INK} />
          <circle cx="10" r="2.4" fill={INK} />
        </>
      );
    case 'baterai':
      return (
        <>
          <rect x="-4" y="-3" width="8" height="6" fill="#fff" stroke="none" />
          <path d="M-14 0H-4M4 0H14M4 -12V12" />
          <path d="M-4 -6V6" strokeWidth="4.5" />
        </>
      );
  }
}

export function Diagram({ spec, className }: { spec: DiagramSpec; className?: string }) {
  const rows = spec.branches.length ? spec.branches : [[]];
  const top = 18;
  const gap = 34;
  const bottom = top + (rows.length - 1) * gap + 36;
  const L = 22;
  const R = 198;
  const base = ['baterai' as const, ...spec.main];
  const spread = (n: number, i: number) => L + ((R - L) * (i + 1)) / (n + 1);
  return (
    <svg viewBox={`0 0 220 ${bottom + 16}`} className={className} role="img" aria-label="Diagram rangkaian">
      <g stroke={INK} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={`M${L} ${top}V${bottom}H${R}V${top}`} />
        {rows.map((row, r) => {
          const y = top + r * gap;
          return (
            <g key={r}>
              <path d={`M${L} ${y}H${R}`} />
              {row.map((k, i) => (
                <g key={i} transform={`translate(${spread(row.length, i)} ${y})`}>
                  <Symbol kind={k} />
                </g>
              ))}
              {r > 0 && (
                <>
                  <circle cx={L} cy={y} r="3" fill={INK} />
                  <circle cx={R} cy={y} r="3" fill={INK} />
                </>
              )}
            </g>
          );
        })}
        {base.map((k, i) => (
          <g key={i} transform={`translate(${spread(base.length, i)} ${bottom})`}>
            <Symbol kind={k} />
          </g>
        ))}
      </g>
    </svg>
  );
}

/* ---------- benda uji & kartu jawaban (64×64) ---------- */

function WireArtShape({ art }: { art: WireArt }) {
  const sym = (kind: DiagramKind | 'baterai') => (
    <g transform="translate(32 32) scale(2)" stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <Symbol kind={kind} />
    </g>
  );
  const spoon = (fill: string, shine: string) => (
    <g transform="rotate(45 32 32)">
      <rect x="28.5" y="24" width="7" height="36" rx="3.5" fill={fill} stroke={INK} strokeWidth="2.2" />
      <ellipse cx="32" cy="15" rx="10" ry="14" fill={fill} stroke={INK} strokeWidth="2.4" />
      <path d="M27 10q3 -5 7 -4" stroke={shine} strokeWidth="3" fill="none" strokeLinecap="round" />
    </g>
  );
  const bulb = (bright: Bright) => (
    <g transform="translate(32 30) scale(1.05)">
      <Bulb bright={bright} />
      <rect x="-7" y="14" width="14" height="9" rx="3" fill="#868e96" stroke={INK} strokeWidth="2" />
    </g>
  );
  switch (art) {
    case 'sendok-logam':
      return spoon('#c3ccd3', '#ffffff');
    case 'sendok-plastik':
      return spoon('#ff8787', '#ffd8d8');
    case 'klip':
      return <path d="M20 44V20a9 9 0 0 1 18 0v26a6 6 0 0 1 -12 0V24a3 3 0 0 1 6 0v18" stroke="#7d8b96" strokeWidth="4.5" fill="none" strokeLinecap="round" transform="rotate(35 32 32) translate(3 0)" />;
    case 'foil':
      return (
        <>
          <path d="M8 18l10 -4l12 4l14 -5l12 6l-3 14l3 14l-14 4l-12 -3l-12 4l-10 -5l2 -14z" fill="#dbe3e8" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M18 14l6 16l-6 21M30 18l-6 12l18 4l-12 14M44 13l-2 21l14 -1" stroke="#9fb0bb" strokeWidth="2" fill="none" />
          <path d="M34 20l5 -2M47 40l5 2" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case 'penghapus':
      return (
        <g transform="rotate(-18 32 32)">
          <rect x="8" y="20" width="48" height="24" rx="6" fill="#ffc9c9" stroke={INK} strokeWidth="2.5" />
          <path d="M26 20h24a6 6 0 0 1 6 6v12a6 6 0 0 1 -6 6H26z" fill="#4dabf7" stroke={INK} strokeWidth="2.5" />
          <path d="M34 32h14" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case 'penggaris':
      return (
        <g transform="rotate(-30 32 32)">
          <rect x="3" y="23" width="58" height="18" rx="3" fill="#b2f2bb" fillOpacity="0.9" stroke={INK} strokeWidth="2.4" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path key={i} d={`M${9 + i * 7.6} 23v${i % 2 ? 5 : 8}`} stroke={INK} strokeWidth="2" />
          ))}
        </g>
      );
    case 'baterai':
      return (
        <>
          <rect x="20" y="14" width="24" height="44" rx="4" fill="#343a40" stroke={INK} strokeWidth="2.5" />
          <rect x="20" y="14" width="24" height="15" rx="4" fill="#f59f00" />
          <rect x="27" y="8" width="10" height="6" rx="1.5" fill="#ced4da" stroke={INK} strokeWidth="2" />
          <path d="M28 22h8M32 18v8" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M28 48h8" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
        </>
      );
    case 'stopkontak':
      return (
        <>
          <rect x="8" y="8" width="48" height="48" rx="9" fill="#f8f9fa" stroke={INK} strokeWidth="2.6" />
          <circle cx="32" cy="32" r="17" fill="#dee2e6" stroke={INK} strokeWidth="2.2" />
          <circle cx="25" cy="32" r="3.6" fill={INK} />
          <circle cx="39" cy="32" r="3.6" fill={INK} />
          <path d="M30 17h4M30 47h4" stroke="#868e96" strokeWidth="4" strokeLinecap="round" />
        </>
      );
    case 'tiang':
      return (
        <>
          <path d="M32 60V8" stroke="#8d6e52" strokeWidth="7" strokeLinecap="round" />
          <path d="M12 17H52M16 29H48" stroke="#8d6e52" strokeWidth="5" strokeLinecap="round" />
          <path d="M2 20q13 9 12 -6q18 12 36 0q0 14 12 6" stroke={INK} strokeWidth="2.2" fill="none" />
          <circle cx="14" cy="13" r="3.4" fill="#e8590c" />
          <circle cx="50" cy="13" r="3.4" fill="#e8590c" />
        </>
      );
    case 'lampu-mati':
      return bulb(0);
    case 'lampu-redup':
      return bulb(1);
    case 'lampu-terang':
      return bulb(3);
    case 'lampu-sama':
      return (
        <>
          <g transform="translate(15 28) scale(0.8)">
            <Bulb bright={2} />
          </g>
          <g transform="translate(49 28) scale(0.8)">
            <Bulb bright={2} />
          </g>
          <path d="M26 52h12M26 58h12" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
        </>
      );
    case 'mini-seri':
    case 'mini-paralel': {
      const two = art === 'mini-paralel';
      return (
        <g stroke={INK} strokeWidth="2.6" fill="none" strokeLinejoin="round">
          <path d={two ? 'M6 12V54H58V12zM6 32H58' : 'M6 18V52H58V18z'} />
          {(two ? [[32, 12], [32, 32]] : [[21, 18], [43, 18]]).map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="7.5" fill="#ffe066" />
          ))}
          <rect x="23" y={two ? 48 : 46} width="18" height="12" rx="2" fill="#f59f00" />
        </g>
      );
    }
    case 'sim-lampu':
      return sym('lampu');
    case 'sim-baterai':
      return sym('baterai');
    case 'sim-saklar':
      return sym('saklar');
    case 'sim-kipas':
      return sym('kipas');
    case 'sim-kabel':
      return <path d="M4 32H60" stroke={INK} strokeWidth="5" strokeLinecap="round" />;
  }
}

export function WirePic({ thing, className = '' }: { thing: WireThing; className?: string }) {
  if (thing.art)
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <WireArtShape art={thing.art} />
      </svg>
    );
  if (thing.eco) return <EcoPic thing={{ art: thing.eco, label: thing.label }} className={className} />;
  if (thing.lab) return <LabPic thing={{ art: thing.lab, label: thing.label }} className={className} />;
  if (thing.item) return <ItemPic id={thing.item} className={className} fallbackClassName={`${className} wl-emoji`} />;
  return (
    <span className={`${className} wl-emoji`} aria-hidden>
      {thing.emoji}
    </span>
  );
}

