import type { ReactNode } from 'react';
import { thingOf, type CardId, type Thing, type Visitor } from '@/engine/core/gate';

/** Gambar Gerbang Logika (template `logic-gate`): barang, pengunjung, pintu. SVG engine. */

const LINE = '#26333d';

const THING_ART: Record<Thing, ReactNode> = {
  tiket: (
    <>
      <path d="M3 9h26v5a2.5 2.5 0 0 0 0 5v5H3v-5a2.5 2.5 0 0 0 0-5Z" fill="#f5b52e" />
      <path d="M21 10v13" strokeDasharray="2 2.4" />
      <path d="M12 12.2l1.4 2.8 3 .4-2.2 2.1.5 3-2.7-1.4-2.7 1.4.5-3-2.2-2.1 3-.4Z" fill="#fff6d8" strokeWidth="1" />
    </>
  ),
  anggota: (
    <>
      <rect x="3" y="7" width="26" height="19" rx="3" fill="#2fa79b" />
      <rect x="6" y="11" width="9" height="11" rx="1.5" fill="#eafaf7" strokeWidth="1.2" />
      <circle cx="10.5" cy="14.8" r="2" fill={LINE} stroke="none" />
      <path d="M7.4 21.2c.4-4 5.8-4 6.2 0Z" fill={LINE} stroke="none" />
      <path d="M18.5 13h7M18.5 17h7M18.5 21h4.5" stroke="#eafaf7" strokeWidth="2" />
    </>
  ),
  gelang: (
    <>
      <ellipse cx="16" cy="17" rx="12" ry="9" fill="#ef7d3a" />
      <ellipse cx="16" cy="15.5" rx="8" ry="5" fill="#fff" />
      <circle cx="16" cy="23" r="2.6" fill="#ffe08a" strokeWidth="1.3" />
    </>
  ),
  helm: (
    <>
      <path d="M5 21C5 5 27 5 27 21Z" fill="#ffd23f" />
      <path d="M13 20.5V8.3h6v12.2" fill="#ffe791" />
      <rect x="2.5" y="20" width="27" height="5" rx="2.5" fill="#f0b400" />
    </>
  ),
  senter: (
    <>
      <path d="M20 7l9-4v26l-9-4Z" fill="#fff2a8" stroke="#d9b32a" strokeWidth="1.2" />
      <path d="M14 9.5l6-3v19l-6-3Z" fill="#c4423a" />
      <rect x="3" y="11.5" width="11" height="9" rx="2" fill="#54707f" />
      <path d="M7 13.8h3.5" stroke="#fff" strokeWidth="2" />
    </>
  ),
  kamera: (
    <>
      <path d="M11 9l2-3.5h6L21 9" fill="#6f8ea0" />
      <rect x="3" y="9" width="26" height="17" rx="3" fill="#48687a" />
      <circle cx="16" cy="17.5" r="6" fill="#cfe9f5" />
      <circle cx="16" cy="17.5" r="2.8" fill={LINE} stroke="none" />
      <rect x="23.5" y="11.5" width="3" height="2.5" fill="#ffe08a" stroke="none" />
    </>
  ),
  tas: (
    <>
      <path d="M11 8.5C11 2.5 21 2.5 21 8.5" fill="none" strokeWidth="2.2" />
      <rect x="6" y="7.5" width="20" height="21" rx="5" fill="#cf3f3f" />
      <rect x="9.5" y="17" width="13" height="8.5" rx="2" fill="#ec7a6e" />
      <path d="M9.5 12.5h13M16 17v3" />
    </>
  ),
  makanan: (
    <>
      <path d="M12.5 19.5L6 26" stroke={LINE} strokeWidth="5.6" />
      <path d="M12.5 19.5L6 26" stroke="#fff5e2" strokeWidth="3" />
      <circle cx="4.8" cy="25" r="2" fill="#fff5e2" strokeWidth="1.2" />
      <circle cx="7" cy="27.2" r="2" fill="#fff5e2" strokeWidth="1.2" />
      <path d="M11 21C8 14 13 4 21 4c7 0 9 7 5.5 12S16 24 11 21Z" fill="#b86a2c" />
      <path d="M18 8c3-1.5 5.5-.5 6 2" fill="none" stroke="#e5a769" strokeWidth="2.2" />
    </>
  ),
  payung: (
    <>
      <path d="M16 14v11c0 3.5-5 3.5-5 .3" fill="none" strokeWidth="2.2" />
      <path d="M2.5 15.5C4 1.5 28 1.5 29.5 15.5c-3-2.5-6-2.5-9 0-3-2.5-6-2.5-9 0-3-2.5-6-2.5-9 0Z" fill="#3b8fd0" />
      <path d="M24.5 19c2 3 1.8 4.5 0 4.5s-2-1.5 0-4.5ZM5.5 19c2 3 1.8 4.5 0 4.5s-2-1.5 0-4.5Z" fill="#8fd0f5" strokeWidth="1" />
    </>
  ),
};

/** Satu barang; `not` = dicoret (BUKAN). */
export function ThingPic({ thing, not }: { thing: Thing; not?: boolean }) {
  return (
    <svg className="gl-thing" viewBox="0 0 32 32" aria-hidden>
      <g stroke={LINE} strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
        {THING_ART[thing]}
      </g>
      {not && (
        <g fill="none" strokeLinecap="round">
          <path d="M4 4L28 28" stroke="#fff" strokeWidth="6.5" />
          <path d="M4 4L28 28" stroke="#d62828" strokeWidth="3.6" />
        </g>
      )}
    </svg>
  );
}

export function CardPic({ card }: { card: CardId }) {
  if (card === 'dan' || card === 'atau' || card === 'lolos') return null;
  return <ThingPic thing={thingOf(card)} not={card.startsWith('!')} />;
}

const SHIRT = ['#2f7fb8', '#d9693a', '#3c9a5f', '#c9a227', '#b8433f', '#2b9c93', '#7a5a3a', '#4d6b7c'];
const SKIN = ['#e0a77c', '#c98a5b', '#eebc93', '#b87848'];

/** Pengunjung setengah badan. Rupanya cuma hiasan; yang dinilai barangnya. */
function Bust({ seed, sad }: { seed: number; sad?: boolean }) {
  const look = seed % 4;
  const skin = SKIN[(seed * 3) % 4]!;
  const cloth = SHIRT[(seed + 3) % 8]!;
  return (
    <g stroke={LINE} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
      <path d="M6 47c0-13 7-17 18-17s18 4 18 17Z" fill={SHIRT[seed % 8]} />
      {look === 1 && <path d="M10 36C6 12 14 3 24 3s18 9 14 33c-8 5-20 5-28 0Z" fill={cloth} />}
      {look === 2 && <path d="M11 30C7 10 15 4 24 4s17 6 13 26Z" fill="#33281f" />}
      <circle cx="24" cy="19" r="11.5" fill={skin} />
      {look === 0 && <path d="M12 18C10 6 18 3 25 3.5c8 .5 13 6 11 14.5-3-5-8-7-12-7s-9 2-12 7Z" fill="#33281f" />}
      {look === 1 && <path d="M12.5 18C12 8 36 8 35.5 18c-4-6-19-6-23 0Z" fill={cloth} />}
      {look === 2 && <path d="M12.5 18C12 6 36 6 35.5 18c-2-4-7-6-11-6-2 3-7 5-12 6Z" fill="#33281f" />}
      {look === 3 && <path d="M12 17c-3-3 0-7 3-7 0-4 6-6 9-4 3-2 9 0 9 4 3 0 6 4 3 7-3-3-6-4-12-4s-9 1-12 4Z" fill="#1f1a17" />}
      <circle cx="20" cy="20" r="1.5" fill={LINE} stroke="none" />
      <circle cx="28" cy="20" r="1.5" fill={LINE} stroke="none" />
      <path d={sad ? 'M21 26.5q3-2 6 0' : 'M20.5 24.5q3.5 3.5 7 0'} fill="none" />
    </g>
  );
}

export function VisitorPic({ seed, sad }: { seed: number; sad?: boolean }) {
  return (
    <svg className="gl-bust" viewBox="4 1 40 46" aria-hidden>
      <Bust seed={seed} sad={sad} />
    </svg>
  );
}

export interface Walker {
  index: number;
  bag: Visitor;
  /** null = baru datang; true / false = pintunya terbuka / tetap tertutup. */
  open: boolean | null;
}

/** Pintu museum: pengunjung datang dari kiri, daun pintu bergeser kalau boleh. */
export function DoorScene({ walker }: { walker: Walker | null }) {
  const open = walker?.open ?? null;
  const lamp = open === null ? '#ffd257' : open ? '#43c463' : '#ef4444';
  return (
    <svg className="gl-scene" viewBox="0 0 320 110" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Pintu museum">
      <rect x="-400" y="96" width="1120" height="40" fill="#8a6b42" />
      <rect x="-400" y="94" width="1120" height="4" fill="#d9b25f" />
      <path d="M8 96L120 96L200 99L-20 99Z" fill="#b23a35" />
      {/* Lukisan di dinding. */}
      <g stroke="#d9b25f" strokeWidth="3">
        <rect x="16" y="22" width="40" height="30" fill="#bfe0e6" />
        <path d="M18 50l11-14 8 9 6-6 11 11Z" fill="#3c8a6b" stroke="none" />
        <circle cx="46" cy="31" r="4" fill="#f5b52e" stroke="none" />
      </g>
      {/* Kusen, ruang terang di dalam, lalu dua daun pintu. */}
      <path d="M196 96V22L244 4l48 18v74Z" fill="#e9dcc0" stroke="#a98a52" strokeWidth="2" />
      <rect x="212" y="30" width="64" height="66" fill="#fff0bd" />
      <svg x="212" y="30" width="64" height="66" viewBox="0 0 64 66">
        <g className={`gl-leaf${open ? ' gl-leaf--left' : ''}`}>
          <rect width="32" height="66" fill="#23577a" stroke="#143a54" strokeWidth="2" />
          <rect x="6" y="8" width="18" height="22" fill="none" stroke="#d9b25f" strokeWidth="1.6" />
          <rect x="6" y="36" width="18" height="22" fill="none" stroke="#d9b25f" strokeWidth="1.6" />
          <circle cx="28" cy="34" r="2" fill="#ffd257" />
        </g>
        <g className={`gl-leaf${open ? ' gl-leaf--right' : ''}`}>
          <rect x="32" width="32" height="66" fill="#23577a" stroke="#143a54" strokeWidth="2" />
          <rect x="40" y="8" width="18" height="22" fill="none" stroke="#d9b25f" strokeWidth="1.6" />
          <rect x="40" y="36" width="18" height="22" fill="none" stroke="#d9b25f" strokeWidth="1.6" />
          <circle cx="36" cy="34" r="2" fill="#ffd257" />
        </g>
      </svg>
      <circle cx="244" cy="18" r="6.5" fill={lamp} stroke={LINE} strokeWidth="1.6" />
      {walker && (
        <g key={walker.index} className={`gl-walker${open === true ? ' gl-walker--in' : open === false ? ' gl-walker--stay' : ''}`}>
          <svg x="128" y="40" width="50" height="56" viewBox="4 1 40 46">
            <Bust seed={walker.index} sad={open === false} />
          </svg>
          {walker.bag.map((t, i) => (
            <svg key={t} x={100 + i * 26} y="14" width="25" height="25" viewBox="0 0 32 32">
              <circle cx="16" cy="16" r="16" fill="#fff" />
              <g transform="translate(3.2 3.2) scale(0.8)" stroke={LINE} strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
                {THING_ART[t]}
              </g>
            </svg>
          ))}
        </g>
      )}
    </svg>
  );
}
