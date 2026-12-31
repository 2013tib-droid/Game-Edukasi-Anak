import type { DecorId } from '@/engine/core/bath';
import type { BathStage } from '@/engine/core/bath';

/**
 * Seni Mandi Busa, semuanya SVG engine: alat mandi (spons, pancuran, handuk),
 * tangan petunjuk, gelembung, dan enam hiasan. Garis luar cokelat tua supaya
 * menyatu dengan seni hewannya.
 */

const INK = '#5a3a1a';

export function BathTool({ stage }: { stage: Exclude<BathStage, 'hias'> }) {
  if (stage === 'gosok')
    return (
      <svg viewBox="0 0 100 80" aria-hidden>
        <path d="M14 30 C14 16 26 12 38 14 C50 8 64 10 72 14 C86 12 92 24 88 36 C94 48 88 62 74 62 C62 70 44 68 36 64 C20 68 8 58 12 46 C8 40 10 34 14 30 Z" fill="#ffd84d" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <g fill="#e9b41f">
          <ellipse cx="32" cy="30" rx="6" ry="5" />
          <ellipse cx="54" cy="24" rx="4.5" ry="4" />
          <ellipse cx="70" cy="36" rx="6" ry="5" />
          <ellipse cx="44" cy="44" rx="5" ry="4.5" />
          <ellipse cx="26" cy="50" rx="4" ry="3.5" />
          <ellipse cx="64" cy="53" rx="4.5" ry="4" />
        </g>
        <g fill="#f6fcff" stroke="#8ccaea" strokeWidth="2.5">
          <circle cx="16" cy="64" r="10" />
          <circle cx="34" cy="70" r="8" />
          <circle cx="84" cy="62" r="11" />
          <circle cx="68" cy="70" r="7" />
        </g>
      </svg>
    );
  if (stage === 'siram')
    return (
      <svg viewBox="0 0 100 100" aria-hidden>
        <path d="M56 46 C62 28 74 18 96 12" fill="none" stroke={INK} strokeWidth="19" strokeLinecap="round" />
        <path d="M56 46 C62 28 74 18 96 12" fill="none" stroke="#9fd8f5" strokeWidth="11" strokeLinecap="round" />
        <path d="M22 78 C20 54 34 42 50 42 C66 42 80 54 78 78 Z" fill="#4fb3ea" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d="M31 66 C33 56 40 51 47 50" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
        <rect x="16" y="76" width="68" height="13" rx="6.5" fill="#d8f0fc" stroke={INK} strokeWidth="4" />
      </svg>
    );
  return (
    <svg viewBox="0 0 100 90" aria-hidden>
      <path d="M10 18 C30 8 44 20 60 12 C74 6 86 12 92 18 C88 34 94 48 88 66 C76 76 62 66 50 74 C36 82 22 74 12 72 C16 54 8 38 10 18 Z" fill="#ff9d7a" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M12 56 C28 64 40 58 52 57 C66 54 78 58 90 52" fill="none" stroke="#fff" strokeWidth="7" opacity="0.9" />
      <path d="M24 28 C34 22 44 30 54 26" fill="none" stroke="#ffc9b3" strokeWidth="5" strokeLinecap="round" />
      <g stroke={INK} strokeWidth="3" strokeLinecap="round">
        <path d="M20 75 L18 84 M34 78 L33 87 M50 74 L51 83 M66 70 L68 79 M80 70 L83 79" />
      </g>
    </svg>
  );
}

export function HintHand() {
  return (
    <svg viewBox="0 0 80 90" aria-hidden>
      <path
        d="M30 10 C36 4 44 8 44 16 L44 38 C48 34 56 35 57 41 C62 38 68 41 68 47 C73 46 77 50 76 56 C76 72 70 86 50 86 C34 86 28 78 20 66 L8 50 C4 43 13 37 19 43 L29 52 L29 16 C29 13 29 11 30 10 Z"
        fill="#ffe3c2"
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M44 38 L44 52 M57 41 L57 54 M68 47 L67 57" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function BigBubble() {
  return (
    <svg viewBox="0 0 80 80" aria-hidden>
      <circle cx="40" cy="40" r="36" fill="rgba(214,240,255,0.5)" stroke="#79c3ec" strokeWidth="3.5" />
      <path d="M14 46 C16 58 26 67 38 69" fill="none" stroke="#ffb7d2" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
      <path d="M20 30 C24 21 31 17 38 16" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      <circle cx="59" cy="54" r="4" fill="#fff" />
    </svg>
  );
}

const petals = (cx: number, cy: number, r: number, n: number, fill: string, core: string, key: string) => (
  <g key={key}>
    {Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return <circle key={i} cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r} r={r * 0.78} fill={fill} stroke={INK} strokeWidth="2.5" />;
    })}
    <circle cx={cx} cy={cy} r={r * 0.72} fill={core} stroke={INK} strokeWidth="2.5" />
  </g>
);

export function DecorArt({ id }: { id: DecorId }) {
  switch (id) {
    case 'pita':
      return (
        <svg viewBox="0 0 140 100" aria-hidden>
          <path d="M62 60 L46 94 L62 88 L70 98 L74 64 Z M78 60 L94 94 L78 88 L70 98 L66 64 Z" fill="#e8467c" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M66 48 C44 14 12 6 8 22 C4 38 6 66 14 76 C26 84 50 72 66 52 Z" fill="#ff6b9c" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M74 48 C96 14 128 6 132 22 C136 38 134 66 126 76 C114 84 90 72 74 52 Z" fill="#ff6b9c" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M22 30 C32 32 44 40 52 46 M118 30 C108 32 96 40 88 46" fill="none" stroke="#ffc1d6" strokeWidth="5" strokeLinecap="round" />
          <rect x="56" y="36" width="28" height="30" rx="11" fill="#ff8fb4" stroke={INK} strokeWidth="4.5" />
        </svg>
      );
    case 'topi':
      return (
        <svg viewBox="0 0 135 100" aria-hidden>
          <path d="M14 78 C4 34 34 6 68 6 C102 6 131 34 121 78 Z" fill="#7fd3f2" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <g fill="#fff">
            <circle cx="42" cy="36" r="7" />
            <circle cx="72" cy="24" r="6" />
            <circle cx="98" cy="44" r="7" />
            <circle cx="66" cy="54" r="6" />
            <circle cx="34" cy="62" r="5" />
          </g>
          <path d="M8 80 C8 68 22 68 24 76 C28 66 42 66 45 76 C50 66 64 66 67 76 C71 66 85 66 89 76 C93 66 107 66 111 76 C114 68 128 70 127 81 C126 94 112 94 108 88 C102 96 90 96 87 88 C82 97 70 97 67 88 C62 97 50 97 46 88 C42 96 30 96 26 88 C20 94 8 92 8 80 Z" fill="#ffe27a" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        </svg>
      );
    case 'kalung':
      return (
        <svg viewBox="0 0 150 100" aria-hidden>
          <path d="M14 14 C20 66 54 84 75 84 C96 84 130 66 136 14" fill="none" stroke="#58b368" strokeWidth="9" strokeLinecap="round" />
          {(
            [
              [16, 20, '#ff7fa8'],
              [27, 48, '#ffd84d'],
              [49, 70, '#fff'],
              [75, 79, '#ff7fa8'],
              [101, 70, '#ffd84d'],
              [123, 48, '#fff'],
              [134, 20, '#ff7fa8'],
            ] as const
          ).map(([x, y, c], i) => petals(x, y, 8, 5, c, c === '#ffd84d' ? '#ff9d3a' : '#ffd84d', `k${i}`))}
        </svg>
      );
    case 'kacamata':
      return (
        <svg viewBox="0 0 150 60" aria-hidden>
          <path d="M2 28 L20 26 M148 28 L130 26" stroke={INK} strokeWidth="12" strokeLinecap="round" />
          <path d="M2 28 L20 26 M148 28 L130 26" stroke="#ff9d3a" strokeWidth="6" strokeLinecap="round" />
          <path d="M62 26 C70 18 80 18 88 26" fill="none" stroke={INK} strokeWidth="11" />
          <path d="M62 26 C70 18 80 18 88 26" fill="none" stroke="#ff9d3a" strokeWidth="5" />
          <g fill="rgba(140,220,255,0.42)" stroke={INK} strokeWidth="4">
            <rect x="14" y="5" width="52" height="50" rx="23" />
            <rect x="84" y="5" width="52" height="50" rx="23" />
          </g>
          <g fill="none" stroke="#ff9d3a" strokeWidth="4.5">
            <rect x="18.5" y="9.5" width="43" height="41" rx="19" />
            <rect x="88.5" y="9.5" width="43" height="41" rx="19" />
          </g>
          <path d="M27 24 C29 18 34 15 39 15 M97 24 C99 18 104 15 109 15" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
        </svg>
      );
    case 'bunga':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <path d="M64 70 C84 70 94 82 96 94 C80 96 66 90 60 78 Z" fill="#6cc36a" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <g fill="#ffb03a" stroke={INK} strokeWidth="4">
            {Array.from({ length: 6 }, (_, i) => {
              const a = (i / 6) * Math.PI * 2;
              return <circle key={i} cx={48 + Math.cos(a) * 25} cy={46 + Math.sin(a) * 25} r="17" />;
            })}
          </g>
          <circle cx="48" cy="46" r="17" fill="#fff3c4" stroke={INK} strokeWidth="4" />
          <circle cx="43" cy="41" r="5" fill="#fff" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 150 100" aria-hidden>
          <g fill="#f6fcff" stroke="#7fc1e6" strokeWidth="4">
            <circle cx="75" cy="26" r="20" />
            <circle cx="44" cy="42" r="19" />
            <circle cx="106" cy="42" r="19" />
            <circle cx="22" cy="70" r="18" />
            <circle cx="128" cy="70" r="18" />
            <circle cx="75" cy="58" r="22" />
            <circle cx="50" cy="76" r="18" />
            <circle cx="101" cy="76" r="18" />
          </g>
          <g fill="#fff">
            <circle cx="68" cy="19" r="6" />
            <circle cx="37" cy="36" r="5" />
            <circle cx="99" cy="36" r="5" />
            <circle cx="68" cy="50" r="6" />
          </g>
          <g fill="none" stroke="#ff9dbf" strokeWidth="3.5" strokeLinecap="round">
            <path d="M82 38 C86 35 88 31 88 26 M52 55 C56 52 57 48 57 44 M114 55 C118 52 119 48 119 44" />
          </g>
        </svg>
      );
  }
}
