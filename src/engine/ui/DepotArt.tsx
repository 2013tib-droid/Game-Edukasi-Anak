import type { CSSProperties } from 'react';
import type { CardId, Crate, CrateColor, DepotStep, Frame, ShelfId, Spot } from '@/engine/core/depot';
import { cardText } from '@/engine/core/depot';

/**
 * Gambar Robot Gudang: robot, peti, ban berjalan, rak, truk. Semuanya SVG
 * engine (disetujui pemilik), nol aset. Letak tiap peti dihitung dari `Frame`,
 * geraknya transisi CSS `transform` (`--rg-ms`, satu render per langkah).
 */

export const CRATE_HEX: Record<CrateColor, { base: string; edge: string }> = {
  merah: { base: '#dc4a3d', edge: '#96281e' },
  kuning: { base: '#f4bd2a', edge: '#a87908' },
  biru: { base: '#2f7fd6', edge: '#1b4f8c' },
  hijau: { base: '#43a04a', edge: '#23692a' },
};

const SIZE = { small: 21, big: 31, kg: 29 };
const sizeOf = (c: Crate) => (c.kg !== undefined ? SIZE.kg : c.big ? SIZE.big : SIZE.small);

/** Satu peti; (0,0) = tengah bawah. */
function CrateShape({ crate, stamped }: { crate: Crate; stamped?: boolean }) {
  const s = sizeOf(crate);
  const { base, edge } = CRATE_HEX[crate.color];
  const h = s / 2;
  return (
    <g>
      <rect x={-h + 1} y={-s + 1} width={s - 2} height={s - 2} rx={3.5} fill={base} stroke={edge} strokeWidth={2.2} />
      <path d={`M${-h + 2} ${-s * 0.72} H${h - 2}`} stroke={edge} strokeWidth={1.4} opacity={0.7} />
      {crate.kg !== undefined && (
        <text y={-s * 0.22} textAnchor="middle" fontSize={15} fontWeight={900} fill="#fff" stroke={edge} strokeWidth={2.6} paintOrder="stroke">
          {crate.kg}
        </text>
      )}
      {crate.fragile && (
        <g transform={`translate(0 ${-s * 0.42}) scale(${s / 31})`}>
          <rect x={-9} y={-11.5} width={18} height={21} rx={3} fill="#fff" />
          {/* Gelas retak = pecah belah. */}
          <path d="M-5 -8.5 H5 C5 -2 3.5 0.5 0 1 C-3.5 0.5 -5 -2 -5 -8.5 Z M0 1 V6 M-4 6.6 H4" fill="none" stroke="#c0392b" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <path d="M1 -8 L-1 -5 L1.4 -3" fill="none" stroke="#c0392b" strokeWidth={1.4} />
        </g>
      )}
      {stamped && (
        <g transform={`translate(0 ${-s * 0.36})`}>
          <rect x={-7.5} y={-5.5} width={15} height={11} rx={1.5} fill="#fff" />
          <path d="M-5 -3 V3 M-2.5 -3 V3 M0.5 -3 V3 M2.5 -3 V3 M5 -3 V3" stroke="#333" strokeWidth={1.3} />
        </g>
      )}
    </g>
  );
}

/** Peti sebagai gambar lepas (contoh kemarin, kartu tebakan). */
export function CratePic({ crate, className }: { crate: Crate; className?: string }) {
  return (
    <svg viewBox="-17 -33 34 35" className={className} aria-hidden>
      <CrateShape crate={crate} />
    </svg>
  );
}

export function crateName(c: Crate): string {
  return `peti ${c.big ? 'besar' : 'kecil'} ${c.color}${c.fragile ? ' pecah belah' : ''}`;
}

/** Tanda kecil di depan tulisan syarat: kotak warna, besar/kecil, atau gelas. */
export function CondMark({ card }: { card: CardId }) {
  const v = card.split(':')[1];
  if (!card.startsWith('c:')) return null;
  if (v! in CRATE_HEX) return <span className="rg-mark" style={{ background: CRATE_HEX[v as CrateColor].base }} aria-hidden />;
  if (v === 'pecah')
    return (
      <svg viewBox="-8 -10 16 19" className="rg-mark rg-mark--svg" aria-hidden>
        <path d="M-5 -8.5 H5 C5 -2 3.5 0.5 0 1 C-3.5 0.5 -5 -2 -5 -8.5 Z M0 1 V6 M-4 6.8 H4" fill="none" stroke="#c0392b" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 16 16" className="rg-mark rg-mark--svg" aria-hidden>
      {v === 'besar' ? <rect x={1} y={1} width={14} height={14} rx={2.5} fill="#7a6248" /> : <rect x={4.5} y={8} width={7} height={7} rx={1.5} fill="#7a6248" />}
    </svg>
  );
}

const W = 360;
const FLOOR = 150;
const BELT_Y = 58;
const TRUCK = { x: 132, bed: 160, y: 134 };
const AWAY = 380;

function shelfBox(i: number, n: number, withTruck: boolean) {
  const span = withTruck ? 124 : W / n;
  return { x: i * span + 5, w: span - 10 };
}

export default function DepotScene({
  step,
  crates,
  frame,
  bad,
  busy,
  ms,
}: {
  step: DepotStep;
  crates: Crate[];
  frame: Frame;
  bad: number[];
  busy: boolean;
  ms: number;
}) {
  const shelves = [...new Set(step.goal.sort.map((r) => r.to))].filter((p): p is ShelfId => p !== 'truk').sort();
  const truck = step.goal.sort.some((r) => r.to === 'truk');
  const counter = step.goal.load?.by === 'kg' ? { name: 'berat', v: frame.kg } : step.goal.load || step.goal.tally ? { name: 'hitung', v: frame.count } : null;
  const inPlace = (at: Spot['at'], t?: number) => frame.spots.filter((s) => s.at === at && (s.at !== 'truk' || s.t === t)).length;

  function place(i: number): { x: number; y: number; s: number } {
    const spot = frame.spots[i]!;
    switch (spot.at) {
      case 'ban': {
        const gap = Math.min(31, 200 / Math.max(1, crates.length - 1));
        return { x: 207 - spot.i * gap, y: BELT_Y, s: 1 };
      }
      case 'tangan':
        return { x: 252, y: 74, s: 1 };
      case 'lantai':
        return { x: 296 + (spot.i % 3) * 25, y: 90, s: 0.8 };
      case 'truk': {
        const n = inPlace('truk', spot.t);
        const gap = Math.min(27, (TRUCK.bed - 30) / Math.max(1, n - 1));
        return { x: TRUCK.x + 17 + spot.i * gap + (spot.t < frame.gone.length ? AWAY : 0), y: TRUCK.y, s: 0.84 };
      }
      default: {
        const b = shelfBox(shelves.indexOf(spot.at), shelves.length, truck);
        const n = inPlace(spot.at);
        const gap = Math.min(26, (b.w - 32) / Math.max(1, n - 1));
        return { x: b.x + 17 + spot.i * gap, y: FLOOR - 4, s: 0.8 };
      }
    }
  }

  return (
    <svg viewBox={`0 0 ${W} 156`} className={'rg-scene' + (busy ? ' rg-scene--busy' : '')} style={{ '--rg-ms': `${ms}ms` } as CSSProperties} role="img" aria-label="Gudang dengan ban berjalan dan robot">
      {/* Ban berjalan */}
      <rect x={-6} y={BELT_Y} width={232} height={13} rx={6.5} fill="#4c5b63" />
      <path d={`M0 ${BELT_Y + 6.5} H216`} stroke="#93a4ad" strokeWidth={3} strokeDasharray="9 9" className="rg-belt" />
      <path d={`M24 ${BELT_Y + 13} V${BELT_Y + 26} M196 ${BELT_Y + 13} V${BELT_Y + 26}`} stroke="#4c5b63" strokeWidth={5} />

      {/* Rak */}
      {shelves.map((id, i) => {
        const b = shelfBox(i, shelves.length, truck);
        const sign = step.signs?.[id];
        const color = sign?.startsWith('c:') ? CRATE_HEX[sign.slice(2) as CrateColor]?.base : undefined;
        return (
          <g key={id}>
            <rect x={b.x} y={98} width={b.w} height={FLOOR - 98} rx={5} fill="#fff8e8" stroke="#a9784a" strokeWidth={3} />
            <rect x={b.x} y={FLOOR - 4} width={b.w} height={6} rx={2} fill="#a9784a" />
            <rect x={b.x} y={95} width={b.w} height={19} rx={5} fill="#a9784a" />
            {sign ? (
              <>
                <text x={b.x + 7} y={110} fontSize={16} fontWeight={900} fill="#fff">{id}</text>
                {color && <rect x={b.x + 24} y={98.5} width={12} height={12} rx={3} fill={color} stroke="#fff" strokeWidth={1.5} />}
                <text x={b.x + (color ? 41 : 25)} y={109.5} fontSize={14} fontWeight={800} fill="#fff">
                  {sign === 'lain' ? 'lainnya' : cardText(sign)}
                </text>
              </>
            ) : (
              <text x={b.x + b.w / 2} y={110} textAnchor="middle" fontSize={16} fontWeight={900} fill="#fff">{id}</text>
            )}
          </g>
        );
      })}

      {/* Truk: satu <g> per truk, yang sudah berangkat meluncur ke kanan. */}
      {truck &&
        Array.from({ length: frame.gone.length + 1 }, (_, t) => (
          <g key={t} className="rg-move" style={{ transform: `translate(${t < frame.gone.length ? AWAY : 0}px, 0px)` }}>
            <g className={t > 0 ? 'rg-truck--in' : undefined}>
              <rect x={TRUCK.x} y={TRUCK.y} width={TRUCK.bed + 4} height={15} rx={3} fill="#2b9c93" />
              <path d={`M${TRUCK.x + 2} ${TRUCK.y} V${TRUCK.y - 16}`} stroke="#1b6f68" strokeWidth={4} strokeLinecap="round" />
              <path d={`M${TRUCK.x + TRUCK.bed + 2} ${TRUCK.y + 13} V104 H${TRUCK.x + TRUCK.bed + 30} L${TRUCK.x + TRUCK.bed + 48} 124 V${TRUCK.y + 13} Z`} fill="#f0a92b" stroke="#a87008" strokeWidth={2.5} strokeLinejoin="round" />
              <path d={`M${TRUCK.x + TRUCK.bed + 13} 110 H${TRUCK.x + TRUCK.bed + 28} L${TRUCK.x + TRUCK.bed + 39} 123 H${TRUCK.x + TRUCK.bed + 13} Z`} fill="#dff3f7" />
              {[TRUCK.x + 24, TRUCK.x + 132, TRUCK.x + TRUCK.bed + 28].map((x) => (
                <g key={x}>
                  <circle cx={x} cy={146} r={8} fill="#33424a" />
                  <circle cx={x} cy={146} r={3} fill="#cfd9de" />
                </g>
              ))}
              {step.goal.load && (
                <text x={TRUCK.x + 78} y={TRUCK.y + 12} textAnchor="middle" fontSize={14} fontWeight={900} fill="#fff">
                  {step.goal.load.by === 'kg' ? `${step.goal.load.n} kg` : `muat ${step.goal.load.n}`}
                </text>
              )}
            </g>
          </g>
        ))}

      {/* Robot */}
      <g className="rg-robot">
        <path d="M252 14 V6" stroke="#54656d" strokeWidth={3} />
        <circle cx={252} cy={5} r={4} fill="#f0a92b" className="rg-robot__lamp" />
        <rect x={234} y={13} width={36} height={25} rx={8} fill="#2b9c93" stroke="#1b6f68" strokeWidth={2.5} />
        <rect x={239} y={18} width={26} height={14} rx={6} fill="#12383a" />
        <circle cx={246} cy={25} r={3.2} fill="#ffe28a" />
        <circle cx={258} cy={25} r={3.2} fill="#ffe28a" />
        <rect x={236} y={40} width={32} height={38} rx={7} fill="#e9eef0" stroke="#7b8d95" strokeWidth={2.5} />
        <path d="M236 48 H226 V71 H236 M268 48 H278 V71 H268" fill="none" stroke="#7b8d95" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
        <rect x={234} y={80} width={36} height={10} rx={5} fill="#33424a" />
      </g>

      {/* Peti: urutan <g> tetap, supaya transisinya tidak terputus. */}
      {crates.map((c, i) => {
        const p = place(i);
        return (
          <g key={i} className="rg-move" style={{ transform: `translate(${p.x}px, ${p.y}px) scale(${p.s})` }} data-at={frame.spots[i]!.at}>
            <CrateShape crate={c} stamped={frame.stamped[i]} />
            {bad.includes(i) && (
              <rect x={-sizeOf(c) / 2 - 3} y={-sizeOf(c) - 3} width={sizeOf(c) + 6} height={sizeOf(c) + 6} rx={6} fill="none" stroke="#e02424" strokeWidth={4} className="rg-bad" />
            )}
          </g>
        );
      })}

      {/* Layar variabel */}
      {counter && (
        <g>
          <rect x={286} y={6} width={70} height={47} rx={8} fill="#12383a" stroke="#54656d" strokeWidth={3} />
          <text x={321} y={21} textAnchor="middle" fontSize={13} fontWeight={800} fill="#9fe0d8">{counter.name}</text>
          <text x={321} y={46} textAnchor="middle" fontSize={24} fontWeight={900} fill="#ffe28a" className="rg-counter">{counter.v}</text>
        </g>
      )}
      {/* Muatan truk yang sudah berangkat */}
      {frame.gone.map((n, i) => {
        const x = shelves.length ? 287 + (i % 3) * 24 : 10 + (i % 3) * 38;
        const y = (shelves.length ? 60 : 104) + Math.floor(i / 3) * (shelves.length ? 20 : 24);
        const w = shelves.length ? 21 : 34;
        const h = shelves.length ? 18 : 22;
        return (
          <g key={i}>
            <rect x={x} y={y} width={w} height={h} rx={4} fill="#2b9c93" />
            <text x={x + w / 2} y={y + h - 4} textAnchor="middle" fontSize={shelves.length ? 14 : 18} fontWeight={900} fill="#fff">{n}</text>
          </g>
        );
      })}
    </svg>
  );
}
