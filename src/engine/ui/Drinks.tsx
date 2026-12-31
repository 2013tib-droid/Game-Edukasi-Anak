import { useId } from 'react';
import { DRINKS, MILK, WATER, type DrinkId, type PartId } from '@/engine/core/ratio';

/**
 * Gambar-gambar Racik Rasa (template `ratio-mix`), semuanya SVG engine. Tinggi
 * dan warna isinya datang dari data (`mixColor` di core/ratio.ts); naik &
 * berubahnya dianimasikan CSS (`.rr-liquid`), jadi nol render per bingkai.
 */

const INK = '#2f4a52';

export const partColor = (p: PartId, drink: DrinkId): string =>
  p === 'sirup' ? DRINKS[drink].syrup : p === 'susu' ? MILK : WATER;

const BODY = 'M 20 22 L 14 14 L 30 18 L 78 18 L 82 104 Q 82 114 72 114 L 28 114 Q 18 114 18 104 Z';

/** Teko kaca. `covered` = teko keramik tertutup: warnanya tidak kelihatan. */
export function Jug({
  level,
  color,
  covered,
  stream,
  marks,
  className,
}: {
  /** 0–1. */
  level: number;
  color: string;
  covered?: boolean;
  /** Aliran tuangan: `key` naik tiap tuang supaya animasinya mulai ulang. */
  stream?: { key: number; color: string };
  /** Gelas takar: banyak bagian per liter (garisnya memenuhi 0–1). */
  marks?: number;
  className?: string;
}) {
  const id = useId();
  const TOP = 26;
  const BOTTOM = 114;
  return (
    <svg viewBox="0 0 108 122" className={className} aria-hidden>
      <defs>
        <clipPath id={id}>
          <path d={BODY} />
        </clipPath>
      </defs>
      <path d="M 80 38 C 104 34 104 88 81 86" fill="none" stroke={covered ? '#b9824a' : '#9cc3cf'} strokeWidth={7} strokeLinecap="round" />
      {covered ? (
        <>
          <path d={BODY} fill="#d9a066" stroke="#8a5a2b" strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M 19 60 L 81 60 M 18.6 72 L 81.4 72" stroke="#f4dcb8" strokeWidth={4} />
          <path d="M 26 18 Q 52 2 78 18 Z" fill="#b9824a" stroke="#8a5a2b" strokeWidth={2.5} strokeLinejoin="round" />
          <circle cx={52} cy={7} r={4.5} fill="#8a5a2b" />
        </>
      ) : (
        <>
          <path d={BODY} fill="#f3fbfd" />
          <g clipPath={`url(#${id})`}>
            <rect
              className="rr-liquid"
              x={8}
              y={TOP}
              width={84}
              height={BOTTOM - TOP}
              fill={color}
              style={{ transform: `scaleY(${level})`, transformOrigin: `50px ${BOTTOM}px` }}
            />
            {stream && stream.key > 0 && (
              <rect key={stream.key} className="rr-stream" x={48} y={0} width={7} height={BOTTOM} fill={stream.color} stroke="#7fb3c4" strokeWidth={0.6} />
            )}
          </g>
          {marks &&
            Array.from({ length: marks }, (_, i) => {
              const y = BOTTOM - ((BOTTOM - TOP) * (i + 1)) / marks;
              return <line key={i} x1={19} x2={i + 1 === marks ? 46 : 36} y1={y} y2={y} stroke={INK} strokeWidth={2} />;
            })}
          {marks && (
            <text x={49} y={TOP + 4} fontSize={11} fontWeight={800} fill={INK} fontFamily="inherit">
              1 liter
            </text>
          )}
          <path d={BODY} fill="none" stroke="#5f93a3" strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M 27 34 L 29 92" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.6} />
        </>
      )}
    </svg>
  );
}

/** Wadah bahan di tombol tuang: botol sirup, kotak susu, kendi air. */
export function Bottle({ part, drink, className }: { part: PartId; drink: DrinkId; className?: string }) {
  if (part === 'sirup') {
    return (
      <svg viewBox="0 0 48 60" className={className} aria-hidden>
        <rect x={18} y={2} width={12} height={9} rx={2} fill="#2f4a52" />
        <path d="M 19 11 L 29 11 L 29 20 Q 38 25 38 34 L 38 53 Q 38 58 33 58 L 15 58 Q 10 58 10 53 L 10 34 Q 10 25 19 20 Z" fill={DRINKS[drink].syrup} stroke="#2f4a52" strokeWidth={2} strokeLinejoin="round" />
        <rect x={11} y={36} width={26} height={13} fill="#fff6e3" />
        <circle cx={24} cy={42.5} r={4} fill={DRINKS[drink].syrup} />
      </svg>
    );
  }
  if (part === 'susu') {
    return (
      <svg viewBox="0 0 48 60" className={className} aria-hidden>
        <path d="M 10 20 L 16 6 L 32 6 L 38 20 L 38 58 L 10 58 Z" fill="#fffdf7" stroke="#2f4a52" strokeWidth={2} strokeLinejoin="round" />
        <path d="M 10 20 L 38 20" stroke="#2f4a52" strokeWidth={2} />
        <rect x={11} y={32} width={26} height={14} fill="#2a8c94" />
        <path d="M 24 34 Q 29 40 24 44 Q 19 40 24 34 Z" fill="#fffdf7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 60" className={className} aria-hidden>
      <path d="M 14 6 L 34 6 L 31 20 Q 41 28 41 40 Q 41 58 24 58 Q 7 58 7 40 Q 7 28 17 20 Z" fill="#eefaff" stroke="#2f4a52" strokeWidth={2} strokeLinejoin="round" />
      <path d="M 9 36 Q 24 31 39 36 Q 42 56 24 56 Q 6 56 9 36 Z" fill="#8ccbe8" />
    </svg>
  );
}

/** Satu takar kecil berisi bahan. */
export function Takar({ color, className }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 30 30" className={className} aria-hidden>
      <path d="M 4 5 L 26 5 L 23 27 L 7 27 Z" fill="#fff" />
      <path d="M 5 10 L 25 10 L 23 27 L 7 27 Z" fill={color} />
      <path d="M 4 5 L 26 5 L 23 27 L 7 27 Z" fill="none" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
    </svg>
  );
}

/** Gelas saji di nota — kosong sampai pesanannya jadi. */
export function Glass({ color, className }: { color: string | null; className?: string }) {
  return (
    <svg viewBox="0 0 28 36" className={className} aria-hidden>
      <path d="M 4 4 L 24 4 L 21 33 L 7 33 Z" fill={color ?? '#fff'} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      {color && <path d="M 17 9 L 22 -4" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />}
    </svg>
  );
}
