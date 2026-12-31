/**
 * Gambar engine untuk Tangkap Buah (`catch-fall`): dahan, rimbun daun, awan,
 * keranjang rotan, buah emas, kupu-kupu, rumput. SVG, bukan unduhan — alasan
 * yang sama dengan `Scene.tsx`. Buahnya sendiri tetap seni registry.
 */

const LINE = '#7a4a1e';

/** Dahan melintang dari tepi ke tepi. Direntang selebar panggung. */
export function BranchArt() {
  return (
    <svg viewBox="0 0 400 60" preserveAspectRatio="none" className="tb-branch" aria-hidden>
      <path d="M-5 20 Q60 8 130 20 T270 18 T405 12 V32 Q330 42 262 34 T130 38 T-5 42Z" fill="#a8744a" />
      <path d="M-5 22 Q60 11 130 23 T270 21 T405 15" fill="none" stroke="#c8925f" strokeWidth="3" />
    </svg>
  );
}

/** Rimbun daun di atas satu kolom — bergoyang sebentar sebelum buahnya lepas. */
export function LeavesArt({ dark = false }: { dark?: boolean }) {
  const a = dark ? '#4f9d46' : '#62b455';
  const b = dark ? '#62b455' : '#7ecb69';
  return (
    <svg viewBox="0 0 120 72" className="tb-svg" aria-hidden>
      <g fill={a}>
        <circle cx="24" cy="30" r="22" />
        <circle cx="60" cy="26" r="28" />
        <circle cx="96" cy="30" r="22" />
        <circle cx="42" cy="44" r="19" />
        <circle cx="79" cy="44" r="19" />
      </g>
      <g fill={b}>
        <circle cx="32" cy="22" r="13" />
        <circle cx="62" cy="17" r="16" />
        <circle cx="90" cy="24" r="12" />
      </g>
      <g fill={b} stroke={a} strokeWidth="1.5">
        <path d="M20 46q-6 12-1 20q9-7 8-20z" />
        <path d="M99 46q8 11 4 20q-10-6-11-19z" />
        <path d="M58 56q-3 9 3 15q7-6 5-15z" />
      </g>
    </svg>
  );
}

export function CloudArt({ dark = false }: { dark?: boolean }) {
  return (
    <svg viewBox="0 0 120 72" className="tb-svg" aria-hidden>
      <g fill={dark ? '#c9e2f4' : '#d8ebf8'}>
        <circle cx="26" cy="42" r="20" />
        <circle cx="94" cy="42" r="20" />
        <rect x="22" y="38" width="76" height="26" rx="13" />
      </g>
      <g fill={dark ? '#edf7fe' : '#ffffff'}>
        <circle cx="28" cy="36" r="19" />
        <circle cx="58" cy="26" r="25" />
        <circle cx="90" cy="36" r="19" />
        <rect x="22" y="32" width="76" height="24" rx="12" />
      </g>
    </svg>
  );
}

/** Bibir belakang keranjang — tumpukan buahnya duduk di depan ini. */
export function BasketBack() {
  return (
    <svg viewBox="0 0 120 76" preserveAspectRatio="none" className="tb-svg" aria-hidden>
      <ellipse cx="60" cy="14" rx="56" ry="12" fill="#8a5a2c" stroke={LINE} strokeWidth="2.5" />
      <ellipse cx="60" cy="16" rx="49" ry="8.5" fill="#6d4420" />
    </svg>
  );
}

/** Badan depan keranjang rotan (anyaman) — menutupi setengah bawah buahnya. */
export function BasketFront() {
  const rows = [30, 42, 54, 65];
  return (
    <svg viewBox="0 0 120 76" preserveAspectRatio="none" className="tb-svg" aria-hidden>
      <path d="M5 16Q60 36 115 16L103 66Q101 74 92 74H28Q19 74 17 66Z" fill="#e0a55c" stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
      {rows.map((y, r) => (
        <g key={y} fill={r % 2 ? '#f0c07c' : '#c98a44'}>
          {[0, 1, 2, 3, 4, 5].map((c) => {
            const inset = 9 + (y - 18) * 0.22;
            const w = (120 - inset * 2) / 6;
            const x = inset + c * w;
            // Baris atas mengikuti lengkung bibirnya.
            const sag = Math.max(0, 7 - r * 2.6) * (1 - Math.abs(c - 2.5) / 2.5);
            return <rect key={c} x={x + (r % 2 ? w * 0.12 : 2)} y={y - 4 + sag} width={w - 4} height="7.5" rx="3.7" />;
          })}
        </g>
      ))}
      <path d="M4 15Q60 37 116 15" fill="none" stroke={LINE} strokeWidth="11" strokeLinecap="round" />
      <path d="M4 15Q60 37 116 15" fill="none" stroke="#f3c988" strokeWidth="6.5" strokeLinecap="round" />
      <path d="M8 17Q60 38 112 17" fill="none" stroke="#c98a44" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" />
    </svg>
  );
}

/** Buah emas: apel keemasan bersinar. */
export function GoldFruit({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <g stroke="#ffd95a" strokeWidth="3" strokeLinecap="round">
        <path d="M32 2v5M6 14l4 4M58 14l-4 4M2 38h4M58 38h4" />
      </g>
      <path d="M32 20q5-10 14-10q-2 9-13 11z" fill="#8bd06f" stroke="#4f8f3b" strokeWidth="1.8" />
      <path d="M32 22q-1-7-4-10" stroke="#8a5a2c" strokeWidth="3.4" strokeLinecap="round" fill="none" />
      <path d="M32 22c6-4 21-3 21 13c0 13-9 23-16 23c-2 0-3-1-5-1s-3 1-5 1c-7 0-16-10-16-23c0-16 15-17 21-13z" fill="#ffc928" stroke="#c98600" strokeWidth="2.4" />
      <path d="M17 33q1-7 7-8" stroke="#fff3b8" strokeWidth="4.5" strokeLinecap="round" fill="none" />
      <circle cx="25" cy="39" r="2.7" fill="#5a3a06" />
      <circle cx="39" cy="39" r="2.7" fill="#5a3a06" />
      <path d="M27 45q5 5 10 0" stroke="#5a3a06" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function ButterflyArt() {
  return (
    <svg viewBox="0 0 64 64" className="tb-svg" aria-hidden>
      <g className="tb-wing tb-wing--l">
        <path d="M31 30C22 8 4 10 6 24c1 9 14 11 25 8z" fill="#ff8f6b" stroke="#b8502f" strokeWidth="2" />
        <path d="M31 33C18 32 9 38 13 48c4 9 16 3 18-12z" fill="#ffc15e" stroke="#b8502f" strokeWidth="2" />
        <circle cx="16" cy="22" r="4" fill="#fff" opacity="0.85" />
      </g>
      <g className="tb-wing tb-wing--r">
        <path d="M33 30C42 8 60 10 58 24c-1 9-14 11-25 8z" fill="#ff8f6b" stroke="#b8502f" strokeWidth="2" />
        <path d="M33 33c13-1 22 5 18 15c-4 9-16 3-18-12z" fill="#ffc15e" stroke="#b8502f" strokeWidth="2" />
        <circle cx="48" cy="22" r="4" fill="#fff" opacity="0.85" />
      </g>
      <path d="M31 20q-4-8-9-9M33 20q4-8 9-9" stroke="#5a4636" strokeWidth="2" fill="none" strokeLinecap="round" />
      <rect x="29" y="18" width="6" height="30" rx="3" fill="#5a4636" />
    </svg>
  );
}

export function GrassArt() {
  return (
    <svg viewBox="0 0 400 40" preserveAspectRatio="none" className="tb-svg" aria-hidden>
      <path d="M0 12Q50 4 100 10T200 9T300 11T400 8V40H0Z" fill="#79c763" />
      <path d="M0 20Q60 13 130 18T270 17T400 16V40H0Z" fill="#63b650" />
    </svg>
  );
}
