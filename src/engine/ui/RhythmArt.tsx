import type { Player } from '@/engine/core/rhythm';

/**
 * Gambar Irama Kembar (`rhythm-twin`): alat musik, lampu, pita, pohon faktor.
 * Semua SVG buatan engine. Satu warna per alat (biru, jingga, hijau), kuning =
 * berbunyi bersama. TANPA UNGU.
 */

/** Warna tiap alat menurut urutannya di soal. */
export const TINT = ['#4aa3df', '#f08a3c', '#4fb57c'] as const;

export function PlayerArt({ who, tint, on }: { who: Player; tint: string; on?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={`ik-art${on ? ' ik-art--on' : ''}`} aria-hidden>
      {who === 'lampu' && (
        <>
          {on && <circle cx="32" cy="27" r="27" fill={tint} opacity="0.35" />}
          <path d="M32 7a19 19 0 0 0-11 34.5c2 1.6 3 3.4 3 5.5h16c0-2.1 1-3.9 3-5.5A19 19 0 0 0 32 7Z" fill={tint} stroke="#26343d" strokeWidth="3" strokeLinejoin="round" />
          <path d="M22 21a12 12 0 0 1 8-7" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.8" />
          <path d="M25 47h14v5a7 7 0 0 1-14 0Z" fill="#8b98a0" stroke="#26343d" strokeWidth="3" strokeLinejoin="round" />
        </>
      )}
      {who === 'gong' && (
        <>
          <path d="M9 59V11h46v48M4 59h12M48 59h12" stroke="#7a4a24" strokeWidth="5.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22 11v9M42 11v9" stroke="#26343d" strokeWidth="2.5" />
          <circle cx="32" cy="35" r="18" fill="#d9a441" stroke="#26343d" strokeWidth="3" />
          <circle cx="32" cy="35" r="11.5" fill="none" stroke="#a87423" strokeWidth="2.5" />
          <circle cx="32" cy="35" r="5.5" fill={tint} stroke="#26343d" strokeWidth="2.5" />
        </>
      )}
      {who === 'kendang' && (
        <>
          <path d="M15 14c-7 11-7 25 0 36h32c6-11 6-25 0-36Z" fill={tint} stroke="#26343d" strokeWidth="3" strokeLinejoin="round" />
          <path d="M19 15l8 34M27 49l8-34M35 15l8 34" stroke="#fff3dc" strokeWidth="2.6" fill="none" />
          <ellipse cx="48" cy="32" rx="7.5" ry="18" fill="#fff3dc" stroke="#26343d" strokeWidth="3" />
          <ellipse cx="48" cy="32" rx="3" ry="8" fill="#c9a877" />
        </>
      )}
      {who === 'rebana' && (
        <>
          <circle cx="32" cy="32" r="25" fill={tint} stroke="#26343d" strokeWidth="3" />
          <circle cx="32" cy="32" r="17.5" fill="#f4d79b" stroke="#26343d" strokeWidth="2.5" />
          {[45, 135, 225, 315].map((a) => (
            <circle key={a} cx={32 + 21.3 * Math.cos((a * Math.PI) / 180)} cy={32 + 21.3 * Math.sin((a * Math.PI) / 180)} r="4" fill="#ffd45e" stroke="#26343d" strokeWidth="2" />
          ))}
        </>
      )}
    </svg>
  );
}

/**
 * Selembar pita `length` meter di skala `max`. `piece` = sudah dipotong tiap
 * sekian meter; sisanya merah bata.
 */
export function Ribbon({ length, max, piece, tint, y = 0 }: { length: number; max: number; piece?: number | null; tint: string; y?: number }) {
  const W = 340;
  const u = W / max;
  const n = piece ? Math.floor(length / piece) : 0;
  const rest = piece ? length - n * piece : 0;
  const gap = Math.min(4, (piece ?? 8) * u * 0.25);
  return (
    <g transform={`translate(10 ${y})`} data-rest={piece ? rest : undefined}>
      {!piece && <rect width={length * u} height="34" rx="5" fill={tint} />}
      {Array.from({ length: n }, (_, i) => (
        <rect key={i} x={i * piece! * u + (i ? gap / 2 : 0)} width={piece! * u - (i ? gap / 2 : 0) - gap / 2} height="34" rx="4" fill={tint} />
      ))}
      {rest > 0 && (
        <g>
          <rect x={n * piece! * u + gap / 2} width={rest * u - gap / 2} height="34" rx="4" fill="#fbe3d8" stroke="#c0452b" strokeWidth="2.5" strokeDasharray="5 4" />
        </g>
      )}
      <rect y="6" width={length * u} height="3" fill="#fff" opacity="0.45" />
    </g>
  );
}

/** Pohon faktor: `splits` = prima yang sudah dikeluarkan dari yang paling atas. */
export function FactorTree({ n, splits, done }: { n: number; splits: number[]; done: boolean }) {
  const nodes: { v: number; x: number; y: number; prime: boolean; from?: [number, number]; at: string }[] = [];
  let v = n;
  let x = 110;
  let y = 32;
  nodes.push({ v, x, y, prime: false, at: 'top' });
  splits.forEach((p, i) => {
    const from: [number, number] = [x, y];
    const rest = v / p;
    const last = done && i === splits.length - 1;
    nodes.push({ v: p, x: x - 46, y: y + 76, prime: true, from, at: `p${i}` });
    nodes.push({ v: rest, x: x + 50, y: y + 76, prime: last, from, at: `r${i}` });
    v = rest;
    x += 50;
    y += 76;
  });
  return (
    <svg viewBox="0 0 340 296" className="ik-tree" role="img" aria-label={`Pohon faktor ${n}`}>
      {/* Pohonnya tetap di tengah selagi tumbuh ke kanan. */}
      <g className="ik-grow" style={{ transform: `translateX(${60 - splits.length * 25}px)` }}>
      {nodes.map((k) => k.from && <line key={k.at} x1={k.from[0]} y1={k.from[1]} x2={k.x} y2={k.y} stroke="#8a6238" strokeWidth="7" strokeLinecap="round" />)}
      {nodes.map((k, i) => (
        <g key={k.at} transform={`translate(${k.x} ${k.y})`}>
          <g className={i ? 'ik-node' : undefined}>
            {k.prime ? (
              <circle r="27" fill="#4fb57c" stroke="#24663f" strokeWidth="3.5" />
            ) : (
              <rect x="-31" y="-26" width="62" height="52" rx="14" fill="#fff8e8" stroke={i === nodes.length - 1 && !done ? '#e0a020' : '#8a6238'} strokeWidth={i === nodes.length - 1 && !done ? 6 : 3.5} />
            )}
            <text y="11" textAnchor="middle" fontSize="32" fontWeight="900" fill={k.prime ? '#fff' : '#26343d'}>
              {k.v}
            </text>
          </g>
        </g>
      ))}
      </g>
    </svg>
  );
}
