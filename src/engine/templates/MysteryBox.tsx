import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import { tiltOf } from '@/engine/core/balance';
import {
  MYSTERY_LINES,
  applyOp,
  equationTokens,
  fillHint,
  goodOps,
  numText,
  oneSided,
  opText,
  readyToFill,
  sideValue,
  startOf,
  weightText,
  type BoxTint,
  type EqToken,
  type MysteryState,
  type MysteryStep,
  type Weight,
} from '@/engine/core/mystery';
import { sfx, speak } from '@/engine/audio/sound';
import { buzz, sparkleAt } from '@/engine/ui/juice';
import ItemPic from '@/engine/ui/ItemPic';
import '@/engine/ui/balance-scale.css';
import '@/engine/ui/mystery-box.css';

/**
 * KOTAK MISTERI (`mystery-box`). Kontrak data & aturannya `core/mystery.ts`.
 *
 * - Timbangan mulai SEIMBANG. `pair`: sentuh balok di satu sisi (lengan miring),
 *   lalu balok yang sama di sisi lain. `ops`: pilih kartu tindakan, dikenakan ke
 *   kedua sisi. Kotak sendirian → isi satu kotak dari empat kartu angka.
 * - Angka yang salah BENAR-BENAR dicoba di timbangan: kotaknya terisi, lengannya
 *   miring. Salah = SENYAP (`onWrong(true)`), keadaan kembali seperti semula.
 *   Kekecualian: kartu kalimat soal cerita (memilih jawaban) → overlay biasa.
 * - Benar: piring kembali ke soal AWAL dengan kotak terbuka, dan kalimatnya
 *   ditulis dengan isinya (2 × 4 + 3 = 11), jadi anak melihat buktinya.
 * - Kelas `bs-*` (lengan, piring, tali) dipinjam dari Timbangan Seimbang tanpa
 *   mengubahnya; semua yang baru memakai `mb-*`.
 * - P2: tingkat 1 = satu kartu salah pudar (pair: balok kiri berdenyut);
 *   tingkat 2 = tindakan yang benar berdenyut / hitungannya ditulis.
 */

const WEIGHT_COLORS = ['#2f7fb8', '#26897d', '#c9622b', '#b84a3a', '#5b7f3a', '#a06f1c', '#3f6f8f'];
const colorOf = (v: number) => WEIGHT_COLORS[v % WEIGHT_COLORS.length]!;

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Lengan timbangan: pegas teredam rAF yang menulis `transform` langsung ke DOM. */
function useBeam(goal: number) {
  const beam = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const anim = useRef({ a: 0, v: 0, goal: 0, raf: 0 });

  function apply(a: number) {
    const el = beam.current;
    if (!el) return;
    el.style.transform = `rotate(${a}deg)`;
    const half = el.offsetWidth / 2;
    const rad = (a * Math.PI) / 180;
    const dy = Math.sin(rad) * half;
    const dx = (1 - Math.cos(rad)) * half;
    if (left.current) left.current.style.transform = `translate(${dx}px, ${-dy}px)`;
    if (right.current) right.current.style.transform = `translate(${-dx}px, ${dy}px)`;
  }

  useEffect(() => {
    const st = anim.current;
    st.goal = goal;
    if (reducedMotion()) {
      st.a = goal;
      st.v = 0;
      apply(goal);
      return;
    }
    if (st.raf) return;
    const tick = () => {
      st.v = (st.v + (st.goal - st.a) * 0.09) * 0.8;
      st.a += st.v;
      const rest = Math.abs(st.goal - st.a) < 0.02 && Math.abs(st.v) < 0.02;
      if (rest) {
        st.a = st.goal;
        st.v = 0;
      }
      apply(st.a);
      st.raf = rest ? 0 : requestAnimationFrame(tick);
    };
    st.raf = requestAnimationFrame(tick);
  }, [goal]);
  // `raf` WAJIB dinolkan: StrictMode menjalankan cleanup lalu efeknya lagi.
  useEffect(
    () => () => {
      cancelAnimationFrame(anim.current.raf);
      anim.current.raf = 0;
    },
    [],
  );
  useEffect(() => {
    const on = () => apply(anim.current.a);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  return { beam, left, right };
}

function BoxView({ tint, label, open, extra = '' }: { tint: BoxTint; label: string; open?: boolean; extra?: string }) {
  return (
    <span className={`mb-box mb-box--${tint}${open ? ' mb-box--open' : ''} ${extra}`} style={{ '--len': label.length } as CSSProperties}>
      <span className="mb-box__lid" aria-hidden />
      <span className="mb-box__n">{label}</span>
    </span>
  );
}

function WeightView({ text, v, extra = '' }: { text: string; v: number; extra?: string }) {
  return (
    <span className={`mb-weight ${extra}`} style={{ '--c': colorOf(v), '--len': Math.max(2, text.length) } as CSSProperties}>
      {text}
    </span>
  );
}

function Equation({ tokens, proof }: { tokens: EqToken[]; proof?: boolean }) {
  return (
    <>
      {tokens.map((t, i) =>
        'text' in t ? <span key={i}>{t.text}</span> : <span key={i} className={`mb-mini mb-box--${t.box}`} role="img" aria-label="kotak" />,
      )}
      {proof && (
        <span className="mb-eq__ok" aria-hidden>
          ✓
        </span>
      )}
    </>
  );
}

/** "− □" di kartu tindakan digambar dengan kotak kecil. */
const opTokens = (text: string): EqToken[] => text.split(' ').map((t) => (t === '□' ? { box: 'kayu' } : { text: t }));

export default function MysteryBox({ level, onCorrect, onWrong, setRepeat, hint }: TemplateProps<'mystery-box'>) {
  const { steps, challenge, vault } = level.data;
  const [ix, setIx] = useState(0);
  const [found, setFound] = useState<number[]>([]);
  const said = useRef(new Set<string>());
  const step = steps[ix]!;
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function solved() {
    setFound((f) => [...f, step.answer]);
  }
  function advance() {
    if (ix + 1 < steps.length) setIx(ix + 1);
    // Misi: pintu brankas diberi waktu terbuka dulu.
    else if (vault) timer.current = window.setTimeout(onCorrect, 700);
    else onCorrect();
  }

  return (
    <div className="bs-wrap mb-wrap" data-step={ix} data-mode={step.mode}>
      <div className="mb-bg" aria-hidden />
      <StepPlay
        key={`${level.id}-${ix}`}
        step={step}
        first={ix === 0}
        say={ix === 0 ? level.narration : (step.say ?? level.narration)}
        hint={hint}
        said={said.current}
        challenge={challenge}
        setRepeat={setRepeat}
        onMiss={onWrong}
        onSolved={solved}
        onDone={advance}
        base={
          vault && (
            <div className={`mb-vault${found.length === vault.length ? ' mb-vault--open' : ''}`} aria-label="Kode brankas">
              {vault.map((tint, i) => (
                <span key={tint} className={`mb-dial mb-box--${tint}${found[i] !== undefined ? ' mb-dial--on' : ''}`}>
                  {found[i] ?? '?'}
                </span>
              ))}
            </div>
          )
        }
      />
    </div>
  );
}

interface StepProps {
  step: MysteryStep;
  first: boolean;
  say: string;
  hint: 0 | 1 | 2;
  /** Kalimat salah yang sudah dibacakan di level ini (sekali saja; tulisannya selalu tampil). */
  said: Set<string>;
  challenge?: boolean;
  setRepeat: (fn: (() => void) | null) => void;
  onMiss: (silent?: boolean) => void;
  onSolved: () => void;
  onDone: () => void;
  base: ReactNode;
}

type Phase = 'match' | 'play' | 'fill' | 'busy' | 'open';
type SideName = 'left' | 'right';

/** Lama akibat dari pilihan yang salah diperlihatkan. */
const SHOW_MS = 1900;
const PROOF_MS = 1900;

function StepPlay({ step, first, say, hint: levelHint, said, challenge, setRepeat, onMiss, onSolved, onDone, base }: StepProps) {
  const tint = step.tint ?? 'kayu';
  const [phase, setPhase] = useState<Phase>(step.story ? 'match' : step.mode === 'fill' ? 'fill' : 'play');
  const [state, setState] = useState<MysteryState>(() => startOf(step));
  const [used, setUsed] = useState<number[]>([]);
  const [prompt, setPrompt] = useState(say);
  const [note, setNote] = useState<string | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  /** Piring sementara (diambil dari satu sisi saja). */
  const [tilted, setTilted] = useState<MysteryState | null>(null);
  const [guess, setGuess] = useState<number | null>(null);
  // `pair`: balok yang sedang diangkat + balok yang sudah pergi (indeks awal).
  const [lifted, setLifted] = useState<{ side: SideName; i: number } | null>(null);
  const [gone, setGone] = useState<Record<SideName, number[]>>({ left: [], right: [] });
  const [pairs, setPairs] = useState<number[]>([]);

  // Shell menghitung salah per LEVEL. Di sini petunjuknya mulai lagi tiap bagian
  // (memilih tindakan → mengisi kotak → timbangan berikutnya), supaya bagian yang
  // belum pernah salah tidak langsung dibantu.
  const [misses, setMisses] = useState(0);
  const hint = Math.min(levelHint, misses >= 3 ? 2 : misses >= 2 ? 1 : 0);

  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  // Kalimat layar ini. Yang pertama di level sudah dibacakan shell.
  const spoken = useRef(first ? say : '');
  useEffect(() => {
    if (spoken.current !== prompt) {
      spoken.current = prompt;
      speak(prompt);
    }
    setRepeat(() => speak(prompt));
  }, [prompt, setRepeat]);
  useEffect(() => () => setRepeat(null), [setRepeat]);

  const open = phase === 'open';
  const shown: MysteryState = open ? startOf(step) : (tilted ?? state);

  // ---------- Miring ----------
  const pairWeight = (side: SideName) => {
    const s = step[side];
    const off = [...gone[side], ...(lifted?.side === side ? [lifted.i] : [])];
    return s.boxes * step.answer + s.weights.reduce((a, w, i) => a + (off.includes(i) ? 0 : w.v), 0);
  };
  let goal = 0;
  if (!open) {
    if (step.mode === 'pair') goal = tiltOf(pairWeight('left'), pairWeight('right'));
    else if (tilted) goal = tiltOf(sideValue(tilted.left, step.answer), sideValue(tilted.right, step.answer));
    else if (guess !== null) goal = tiltOf(sideValue(state.left, guess), sideValue(state.right, guess));
  }
  const { beam, left: leftPan, right: rightPan } = useBeam(goal);

  // ---------- Benar & salah ----------
  function miss(text: string, card: string) {
    setMisses((m) => m + 1);
    onMiss(true);
    sfx('wrong');
    setBad(card);
    setNote(text);
    if (!said.has(text)) {
      said.add(text);
      speak(text);
    }
  }
  function settle(back: Phase, ms = SHOW_MS) {
    later(() => {
      setTilted(null);
      setGuess(null);
      setBad(null);
      setNote(null);
      setPhase(back);
    }, ms);
  }
  function succeed() {
    setNote(null);
    setPhase('open');
    sfx('correct');
    buzz();
    const r = leftPan.current?.getBoundingClientRect();
    if (r) sparkleAt(r.left + r.width / 2, r.bottom - 40, 12);
    onSolved();
    later(onDone, PROOF_MS);
  }

  // ---------- Kartu ----------
  const ops = useMemo(() => shuffle((step.ops ?? []).map((_, i) => i)), [step]);
  const fills = useMemo(() => shuffle(step.fill ?? []), [step]);
  const sentences = useMemo(
    () => (step.story ? shuffle([{ ok: true, eq: startOf(step) }, ...step.story.wrong.map((eq) => ({ ok: false, eq }))]) : []),
    [step],
  );

  function pickSentence(i: number) {
    if (phase !== 'match') return;
    if (!sentences[i]!.ok) {
      setBad(`s${i}`);
      later(() => setBad(null), 450);
      setMisses((m) => m + 1);
      onMiss();
      return;
    }
    sfx('correct');
    setPhase('play');
    setMisses(0);
    setPrompt(MYSTERY_LINES.matched);
  }

  function pickOp(i: number) {
    if (phase !== 'play') return;
    const op = step.ops![i]!;
    const r = applyOp(state, op);
    if (r.kind === 'ok') {
      sfx('tap');
      setState(r.next);
      setUsed([...used, i]);
      if (readyToFill(step, r.next)) {
        setPhase('fill');
        setMisses(0);
        setPrompt(MYSTERY_LINES.fill);
      }
      return;
    }
    setPhase('busy');
    if (r.kind === 'tilt') setTilted(oneSided(state, op));
    miss(r.kind === 'tilt' ? MYSTERY_LINES.tilt : MYSTERY_LINES.idle, `o${i}`);
    settle('play');
  }

  function pickFill(v: number) {
    if (phase !== 'fill') return;
    setGuess(v);
    if (v === step.answer) {
      setPhase('busy');
      sfx('tap');
      later(succeed, 500);
      return;
    }
    setPhase('busy');
    miss(MYSTERY_LINES.wrongFill, `f${v}`);
    settle('fill');
  }

  // ---------- pair ----------
  function touch(side: SideName, i: number) {
    if (phase !== 'play') return;
    if (!lifted || lifted.side === side) {
      sfx('tap');
      setLifted(lifted?.i === i && lifted.side === side ? null : { side, i });
      return;
    }
    const a = step[lifted.side].weights[lifted.i]!.v;
    if (step[side].weights[i]!.v !== a) {
      setPhase('busy');
      miss(MYSTERY_LINES.tilt, `w${side}${i}`);
      later(() => setLifted(null), 1200);
      settle('play', 1300);
      return;
    }
    sfx('tap');
    const next = { ...gone, [side]: [...gone[side], i], [lifted.side]: [...gone[lifted.side], lifted.i] };
    setGone(next);
    setPairs([...pairs, a]);
    setLifted(null);
    if (next.left.length === step.left.weights.length) {
      setPhase('busy');
      later(succeed, 700);
    }
  }

  // ---------- Petunjuk ----------
  const good = phase === 'play' && step.mode === 'ops' ? goodOps(step, state, used) : [];
  // Kartu "÷" yang baru berguna di langkah berikutnya jangan ikut pudar.
  const neededLater = (i: number) => {
    const o = step.ops![i]!;
    return o.kind === 'div' && o.n === state.left.boxes && o.n > 1;
  };
  const fadedOps =
    hint >= 1 ? ops.filter((i) => !used.includes(i) && !neededLater(i) && !goodOps(step, state, used).includes(i)).slice(0, 1) : [];
  const fadedFills = hint >= 1 ? fills.filter((v) => v !== step.answer).slice(0, hint) : [];
  const fadedSentence = hint >= 1 ? sentences.findIndex((s) => !s.ok) : -1;

  // Fungsi biasa, BUKAN komponen: komponen di dalam render dipasang ulang tiap
  // render dan `transform` tulisan rAF ikut hilang.
  function renderPan(side: SideName) {
    const s = shown[side];
    const pair = step.mode === 'pair' && !open;
    const off = pair ? [...gone[side], ...(lifted?.side === side ? [lifted.i] : [])] : [];
    const items: ReactNode[] = [];
    const label = open ? numText(step.answer) : guess !== null ? numText(guess) : step.symbol === 'x' ? 'x' : '?';
    for (let i = 0; i < s.boxes; i += 1) {
      items.push(<BoxView key={`b${i}`} tint={tint} label={label} open={open || guess !== null} extra={guess !== null && !open && phase === 'busy' && bad ? 'mb-box--guess' : ''} />);
    }
    if (side === 'left' && shown.tag) {
      const t = `${shown.tag.op === 'sub' ? '−' : '÷'} ${shown.tag.n}`;
      items.push(
        <span key="tag" className="mb-tag" style={{ '--len': t.length } as CSSProperties}>
          {t}
        </span>,
      );
    }
    s.weights.forEach((w: Weight, i) => {
      if (off.includes(i)) return;
      if (w.tint) {
        items.push(<BoxView key={`w${i}`} tint={w.tint} label={open ? numText(w.v) : '?'} open={open} />);
        return;
      }
      const text = open ? numText(w.v) : weightText(w, shown);
      if (!pair) {
        items.push(<WeightView key={`w${i}`} v={w.v} text={text} />);
        return;
      }
      const partner = side === 'left' || step.left.weights.some((x, j) => x.v === w.v && !gone.left.includes(j));
      const pulse = (hint >= 1 && side === 'left') || (hint >= 2 && partner);
      items.push(
        <button
          key={`w${i}`}
          type="button"
          className={`mb-pick${bad === `w${side}${i}` ? ' bs-shake' : ''}${pulse ? ' mb-pulse' : ''}`}
          data-side={side}
          data-v={w.v}
          onClick={() => touch(side, i)}
          aria-label={`Ambil balok ${w.v}`}
        >
          <WeightView v={w.v} text={text} />
        </button>,
      );
    });
    const n = Math.max(1, items.length);
    const k = n <= 1 ? 1 : n <= 4 ? 2 : 3;
    return (
      <div
        ref={side === 'left' ? leftPan : rightPan}
        className={`bs-pan bs-pan--${side === 'left' ? 'kiri' : 'kanan'} mb-pan`}
        style={{ '--k': k, '--rows': Math.ceil(n / k) } as CSSProperties}
      >
        <svg className="bs-strings" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path d="M50 0 L4 100 M50 0 L96 100" />
        </svg>
        <span className="bs-hook" aria-hidden />
        <div className="bs-pan__load">{items}</div>
        <span className="bs-dish" aria-hidden />
      </div>
    );
  }

  // Kalimat di atas timbangan mengikuti keadaannya. `pair`: balok yang sudah pergi dihapus.
  const eqState: MysteryState =
    step.mode === 'pair'
      ? {
          left: { ...step.left, weights: step.left.weights.filter((_, i) => !gone.left.includes(i)) },
          right: { ...step.right, weights: step.right.weights.filter((_, i) => !gone.right.includes(i)) },
        }
      : state;
  const filling = step.mode !== 'pair' && (phase === 'fill' || (phase === 'busy' && guess !== null));

  let bottom: ReactNode = null;
  if (phase === 'match') {
    bottom = (
      <div className="mb-sentences">
        {sentences.map((s, i) => (
          <button
            key={i}
            type="button"
            className={`mb-eqcard${bad === `s${i}` ? ' bs-shake' : ''}${fadedSentence === i ? ' mb-card--out' : ''}`}
            disabled={fadedSentence === i}
            onClick={() => pickSentence(i)}
          >
            <Equation tokens={equationTokens(s.eq, step.symbol, tint)} />
          </button>
        ))}
      </div>
    );
  } else if (step.mode === 'pair') {
    bottom = (
      <div className="mb-table">
        {pairs.map((v, i) => (
          <span key={i} className="mb-table__pair">
            <WeightView v={v} text={String(v)} />
            <WeightView v={v} text={String(v)} />
          </span>
        ))}
        {lifted && (
          <span className="mb-table__pair mb-table__pair--wait">
            <button type="button" className="mb-pick" onClick={() => phase === 'play' && setLifted(null)} aria-label="Kembalikan balok">
              <WeightView v={step[lifted.side].weights[lifted.i]!.v} text={String(step[lifted.side].weights[lifted.i]!.v)} />
            </button>
            <span className="mb-slot" aria-hidden />
          </span>
        )}
        {!lifted && pairs.length === 0 && <span className="mb-table__hint">Sentuh satu balok</span>}
      </div>
    );
  } else if (filling || (open && step.fill)) {
    bottom = (
      <div className="mb-panel">
        <span className="mb-panel__title">{hint >= 2 && !open ? `${fillHint(state)} = ?` : 'Isi satu kotak'}</span>
        <div className="mb-cards">
          {fills.map((v) => {
            const out = fadedFills.includes(v) && !open;
            return (
              <button
                key={v}
                type="button"
                className={`mb-card mb-card--fill${bad === `f${v}` ? ' bs-shake' : ''}${out ? ' mb-card--out' : ''}${open && v === step.answer ? ' mb-card--right' : ''}`}
                disabled={out || open}
                data-v={v}
                onClick={() => pickFill(v)}
              >
                {numText(v)}
              </button>
            );
          })}
        </div>
      </div>
    );
  } else {
    bottom = (
      <div className="mb-panel">
        <span className="mb-panel__title">Lakukan di kedua sisi</span>
        <div className="mb-cards">
          {ops.map((i) => {
            const text = opText(step.ops![i]!);
            const out = fadedOps.includes(i);
            return (
              <button
                key={i}
                type="button"
                className={`mb-card${used.includes(i) ? ' mb-card--used' : ''}${bad === `o${i}` ? ' bs-shake' : ''}${out ? ' mb-card--out' : ''}${
                  hint >= 2 && good.includes(i) ? ' mb-pulse' : ''
                }`}
                disabled={used.includes(i) || out}
                data-op={text}
                onClick={() => pickOp(i)}
              >
                <Equation tokens={opTokens(text)} />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bs-head">
        {challenge && <span className="mb-chip">Tantangan</span>}
        <p className={`bs-prompt mb-prompt${note ? ' mb-prompt--note' : ''}`} aria-live="polite">
          {note ?? prompt}
        </p>
      </div>

      {phase !== 'match' && (
        <div className={`bs-eq mb-eq${open ? ' mb-eq--proof' : ''}`} aria-label="Kalimat matematika">
          <Equation
            tokens={open ? equationTokens(startOf(step), step.symbol, tint, step.answer) : equationTokens(eqState, step.symbol, tint)}
            proof={open}
          />
        </div>
      )}

      {phase === 'match' ? (
        <div className="mb-story" aria-hidden>
          <span className="mb-box mb-box--kayu mb-box--big">
            <span className="mb-box__lid" />
            <ItemPic id={step.story!.item} className="mb-story__pic" fallbackClassName="mb-story__emoji" />
          </span>
        </div>
      ) : (
        <div className="bs-stage">
          <div className="bs-post" aria-hidden />
          <div className="bs-beam" ref={beam} aria-hidden>
            <span className="bs-pivot" />
          </div>
          {renderPan('left')}
          {renderPan('right')}
          <div className="bs-base">{base}</div>
        </div>
      )}

      <div className="bs-bottom mb-bottom">{bottom}</div>
    </>
  );
}
