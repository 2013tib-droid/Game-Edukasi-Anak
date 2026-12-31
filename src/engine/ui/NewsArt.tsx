/** Gambar Meja Redaksi (template `news-desk`): pembaca koran, SVG engine. */

export type ReaderMood = 'read' | 'puzzled' | 'happy';

/** Pembaca di balik koran; alis & mulutnya mengikuti tanggapannya. */
export function Reader({ mood }: { mood: ReaderMood }) {
  return (
    <svg className="nd-reader" viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="24" r="17" fill="#e6b088" />
      <path d="M14 25C12 8 24 3 33 4c12 0 19 9 17 21-3-7-9-11-17-11-9 0-15 4-19 11Z" fill="#33281f" />
      <circle cx="25.5" cy="25" r="2.3" fill="#2a211a" />
      <circle cx="38.5" cy="25" r="2.3" fill="#2a211a" />
      {mood === 'puzzled' ? (
        <path d="M21 20.5l8-2M35 19.5h8M28.5 34q3.5-2.6 7 0" fill="none" stroke="#2a211a" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path
          d={mood === 'happy' ? 'M21.5 20h7M35.5 20h7M26 31q6 6.5 12 0' : 'M21.5 20q3.5-2 7 0M35.5 20q3.5-2 7 0M27.5 32q4.5 3 9 0'}
          fill="none"
          stroke="#2a211a"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
      <path d="M6 40l26 4 26-4v20l-26 3-26-3Z" fill="#fffdf4" stroke="#8d7f63" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M32 44v19M11 46l15 2.4M11 51l15 2.2M11 56l10 1.4M38 48.4L53 46M38 53.2L53 51M38 58l9-1.2" fill="none" stroke="#a99c7f" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
