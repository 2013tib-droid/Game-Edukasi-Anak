import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import {
  DEPOT_LINES,
  cardText,
  nearest,
  parseCrates,
  resolve,
  runDepot,
  startFrame,
  type CardId,
  type DepotStep,
  type Frame,
  type Pick,
  type ProgramRow,
  type Ref,
} from '@/engine/core/depot';
import { sfx, speak, speakNext } from '@/engine/audio/sound';
import { buzz, sparkleAt } from '@/engine/ui/juice';
import DepotScene, { CondMark, CratePic, crateName } from '@/engine/ui/DepotArt';
import '@/engine/ui/robot-depot.css';

/**
 * ROBOT GUDANG (`robot-depot`). Aturan & kontrak datanya `core/depot.ts`.
 *
 * - Sentuh baris kosong → kartunya muncul di bawah → sentuh kartu. Sesudah
 *   semua terisi, tombol Jalankan kembali. Tombol 1·2·3 = mengintip isi kiriman.
 * - Jalankan = ketiga kiriman berturut-turut dengan program yang SAMA; baris
 *   yang sedang dikerjakan menyala. Berhenti di kiriman pertama yang gagal, dan
 *   hasilnya (peti bertanda merah) dibiarkan terlihat sampai programnya diubah.
 * - Program salah = SENYAP (`onWrong(true)`), programnya tidak dihapus. Salah
 *   menebak peti (l5) = memilih jawaban → overlay biasa.
 * - P2 dihitung per bagian: tingkat 1 = baris yang perlu dilihat menyala,
 *   tingkat 2 = kartunya ikut berdenyut (`nearest`: program benar terdekat).
 */

const PACE = [430, 300, 240];

export default function RobotDepot({ level, onCorrect, onWrong, setRepeat, hint }: TemplateProps<'robot-depot'>) {
  const { steps, challenge } = level.data;
  const [ix, setIx] = useState(0);
  return (
    <StepPlay
      key={`${level.id}-${ix}`}
      step={steps[ix]!}
      first={ix === 0}
      say={ix === 0 ? level.narration : (steps[ix]!.say ?? level.narration)}
      hint={hint}
      challenge={challenge}
      setRepeat={setRepeat}
      onMiss={onWrong}
      onDone={() => (ix + 1 < steps.length ? setIx(ix + 1) : onCorrect())}
    />
  );
}

interface StepProps {
  step: DepotStep;
  first: boolean;
  say: string;
  hint: 0 | 1 | 2;
  challenge?: boolean;
  setRepeat: (fn: (() => void) | null) => void;
  onMiss: (silent?: boolean) => void;
  onDone: () => void;
}

type Phase = 'guess' | 'play' | 'run' | 'done';

function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Rak & angka tetap berurutan; kartu lain diacak supaya letaknya tak membocorkan. */
const tidy = (options: CardId[]) => (/^(put:|n:|w)/.test(options[0]!) && !options.includes('take') ? options : shuffle(options));

function StepPlay({ step, first, say, hint: levelHint, challenge, setRepeat, onMiss, onDone }: StepProps) {
  const batches = useMemo(() => step.batches.map(parseCrates), [step]);
  const [phase, setPhase] = useState<Phase>(step.guess ? 'guess' : 'play');
  const [picks, setPicks] = useState<Pick[]>(() => step.given ?? step.slots.map(() => null));
  const [active, setActive] = useState<number | null>(null);
  const [view, setView] = useState(0);
  const [frame, setFrame] = useState<Frame>(() => startFrame(batches[0]!));
  const [bad, setBad] = useState<number[]>([]);
  const [marks, setMarks] = useState<(boolean | null)[]>([null, null, null]);
  const [prompt, setPrompt] = useState(say);
  const [note, setNote] = useState<string | null>(null);
  const [blanks, setBlanks] = useState(false);
  const [ms, setMs] = useState(PACE[0]!);
  const fast = useRef(false);
  const [isFast, setIsFast] = useState(false);
  const [misses, setMisses] = useState(0);
  const hint = Math.min(levelHint, misses >= 3 ? 2 : misses >= 2 ? 1 : 0);
  const sceneRef = useRef<HTMLDivElement>(null);

  const timers = useRef<number[]>([]);
  const later = (fn: () => void, t: number) => timers.current.push(window.setTimeout(fn, t));
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  // Kalimat layar ini; yang pertama di level sudah dibacakan shell.
  const spoken = useRef(first ? say : '');
  useEffect(() => {
    if (spoken.current !== prompt) {
      spoken.current = prompt;
      speak(prompt);
    }
    setRepeat(() => speak(prompt));
  }, [prompt, setRepeat]);
  useEffect(() => () => setRepeat(null), [setRepeat]);

  const options = useMemo(() => step.slots.map((s) => tidy(s.options)), [step]);
  const locked = phase === 'run' || phase === 'done';

  // ---------- Petunjuk ----------
  const near = useMemo(() => (hint >= 1 && phase === 'play' ? nearest(step, picks) : null), [hint, phase, step, picks]);
  const look = near ? near.findIndex((c, i) => c !== picks[i]) : -1;

  // ---------- Mengisi program ----------
  function show(b: number) {
    setView(b);
    setFrame(startFrame(batches[b]!));
    setBad([]);
  }
  function edited() {
    setNote(null);
    setBlanks(false);
    setMarks([null, null, null]);
    show(view);
  }
  function openSlot(i: number) {
    if (phase !== 'play') return;
    sfx('tap');
    setActive(active === i ? null : i);
  }
  function put(card: CardId) {
    if (active === null || locked) return;
    const off = picks[active] === card && step.slots[active]!.optional;
    const next = picks.map((p, i) => (i === active ? (off ? null : card) : p));
    sfx('tick');
    setPicks(next);
    // Lanjut ke baris wajib yang masih kosong; kalau habis, tombol Jalankan kembali.
    const empty = step.slots.findIndex((s, i) => !s.optional && next[i] === null);
    setActive(empty >= 0 ? empty : null);
    edited();
  }

  // ---------- Menjalankan ----------
  function fail(text: string, notFirst: boolean) {
    setMisses((m) => m + 1);
    onMiss(true);
    sfx('wrong');
    setNote(text);
    if (notFirst) {
      speak(DEPOT_LINES.notYet);
      speakNext(text);
    } else speak(text);
  }

  function runBatch(b: number, onEnd: (ok: boolean) => void, chosen = picks) {
    const crates = batches[b]!;
    const result = runDepot(step, chosen, crates);
    setView(b);
    setBad([]);
    setFrame(startFrame(crates));
    let i = 0;
    const tick = () => {
      const pace = fast.current ? 110 : PACE[b]!;
      setMs(pace);
      const f = result.frames[i];
      if (f) {
        setFrame(f);
        if (i % 2 === 0) sfx('tick');
        i += 1;
        later(tick, pace);
        return;
      }
      setFrame((x) => ({ ...x, row: -1 }));
      setBad(result.bad);
      setMarks((m) => m.map((x, k) => (k === b ? result.fault === null : x)));
      onEnd(result.fault === null);
      if (result.fault) {
        setPhase('play');
        fail(DEPOT_LINES.fault[result.fault], b > 0);
      }
    };
    later(tick, fast.current ? 150 : 450);
  }

  function run() {
    if (phase !== 'play') return;
    if (step.slots.some((s, i) => !s.optional && picks[i] === null)) {
      sfx('tap');
      setBlanks(true);
      setNote(DEPOT_LINES.blank);
      speak(DEPOT_LINES.blank);
      return;
    }
    sfx('tap');
    setActive(null);
    setNote(null);
    setMarks([null, null, null]);
    fast.current = false;
    setIsFast(false);
    setPhase('run');
    const go = (b: number) =>
      runBatch(b, (ok) => {
        if (!ok) return;
        if (b + 1 < batches.length) {
          sfx('correct');
          later(() => go(b + 1), fast.current ? 250 : 600);
          return;
        }
        setPhase('done');
        sfx('correct');
        buzz();
        const r = sceneRef.current?.getBoundingClientRect();
        if (r) sparkleAt(r.left + r.width / 2, r.top + r.height * 0.6, 14);
        later(onDone, 1200);
      });
    go(0);
  }

  // ---------- Menebak peti (l5) ----------
  const culprit = useMemo(() => (step.guess ? runDepot(step, step.given!, batches[0]!).bad[0]! : -1), [step, batches]);
  const [wrongGuess, setWrongGuess] = useState<number | null>(null);
  function guess(i: number) {
    if (phase !== 'guess') return;
    if (i !== culprit) {
      setWrongGuess(i);
      later(() => setWrongGuess(null), 450);
      setMisses((m) => m + 1);
      onMiss();
      return;
    }
    // Buktikan: programnya dijalankan apa adanya, petinya benar salah tempat.
    sfx('correct');
    setPhase('run');
    const crates = batches[0]!;
    const result = runDepot(step, step.given!, crates);
    result.frames.forEach((f, k) => later(() => setFrame(f), 300 + k * PACE[0]! * 0.8));
    later(() => {
      setFrame((x) => ({ ...x, row: -1 }));
      setBad(result.bad);
      setMarks([false, null, null]);
      setMisses(0);
      setPrompt(DEPOT_LINES.fix);
      setPhase('play');
    }, 500 + result.frames.length * PACE[0]! * 0.8);
  }
  const faded = phase === 'guess' && hint >= 1 ? batches[0]!.map((_, i) => i).filter((i) => i !== culprit).slice(0, hint) : [];

  // ---------- Program ----------
  function chip(ref: Ref, kind: 'cond' | 'cmd' | 'loop', prefix = '') {
    const card = resolve(ref, picks);
    const isSlot = typeof ref !== 'string';
    const body = card ? (
      <>
        <CondMark card={card} />
        {prefix && card !== 'lain' && (kind !== 'cmd' || card.startsWith('put:')) ? `${prefix} ` : ''}
        {cardText(card)}
      </>
    ) : null;
    const tone = card === 'lain' ? 'word' : kind;
    if (!isSlot) return <span className={`rg-chip rg-chip--${tone}`}>{body}</span>;
    const n = ref.slot;
    const optional = step.slots[n]!.optional;
    return (
      <button
        type="button"
        data-slot={n}
        className={
          `rg-slot rg-slot--${tone}` +
          (card ? ' rg-slot--full' : optional ? ' rg-slot--optional' : '') +
          (active === n ? ' rg-slot--active' : '') +
          (blanks && !card && !optional ? ' rg-slot--need' : '') +
          (look === n && phase === 'play' ? ' rg-slot--look' : '')
        }
        disabled={phase !== 'play'}
        onClick={() => openSlot(n)}
        aria-label={card ? `${cardText(card)}, sentuh untuk mengganti` : 'Baris kosong, sentuh untuk mengisi'}
      >
        {body ?? (optional ? '…' : '?')}
      </button>
    );
  }

  function rowView(row: ProgramRow, i: number) {
    // Baris LAINNYA yang isinya selalu syarat ditulis "LAINNYA KALAU [merah]".
    const chain = row.k === 'alt' && row.c !== 'lain' && (typeof row.c === 'string' || !step.slots[row.c.slot]!.options.includes('lain'));
    const mixed = row.k === 'alt' && !chain && typeof row.c !== 'string';
    const c0 = typeof row.c === 'string' ? row.c : step.slots[row.c.slot]!.options[0]!;
    const what = c0.startsWith('n:') ? 'KALAU hitung =' : c0.startsWith('w') ? 'KALAU berat' : 'KALAU';
    return (
      <div
        key={i}
        className={`rg-row rg-row--${row.k} rg-in-${row.in}${frame.row === i ? ' rg-row--now' : ''}`}
        style={{ '--in': row.in } as CSSProperties}
        data-row={i}
      >
        {row.k === 'loop' && chip(row.c, 'loop')}
        {row.k === 'do' && chip(row.c, 'cmd', 'taruh di')}
        {row.k === 'if' && (
          <>
            <span className="rg-word">{what}</span>
            {chip(row.c, 'cond')}
          </>
        )}
        {row.k === 'alt' && (
          <>
            {chain && <span className="rg-word rg-word--long">LAINNYA KALAU</span>}
            {chip(row.c, 'cond', mixed ? 'KALAU' : '')}
          </>
        )}
        {row.then && (
          <>
            <span className="rg-arrow" aria-hidden>→</span>
            {chip(row.then, 'cmd')}
          </>
        )}
      </div>
    );
  }

  // ---------- Bagian bawah ----------
  const mixedSlot = active !== null && options[active]!.includes('lain');
  /** Kartu rak yang berdiri sendiri sebagai perintah (l1), bukan sesudah panah. */
  const alone = active !== null && options[active]!.includes('take');
  const bottom =
    phase === 'guess' ? (
      <div className="rg-cards">
        {batches[0]!.map((c, i) => (
          <button
            key={i}
            type="button"
            className={`rg-card rg-card--crate${wrongGuess === i ? ' rg-shake' : ''}${faded.includes(i) ? ' rg-card--out' : ''}`}
            disabled={faded.includes(i)}
            data-crate={i}
            onClick={() => guess(i)}
            aria-label={crateName(c)}
          >
            <CratePic crate={c} className="rg-card__crate" />
          </button>
        ))}
      </div>
    ) : active !== null && phase === 'play' ? (
      <div className={`rg-cards rg-cards--${options[active]!.length}`}>
        {options[active]!.map((card) => (
          <button
            key={card}
            type="button"
            data-card={card}
            className={
              'rg-card' +
              (picks[active] === card ? ' rg-card--on' : '') +
              (hint >= 2 && look === active && near![active] === card ? ' rg-pulse' : '')
            }
            onClick={() => put(card)}
          >
            <CondMark card={card} />
            <span>{mixedSlot && card !== 'lain' ? `KALAU ${cardText(card)}` : `${alone && card.startsWith('put:') ? 'taruh di ' : ''}${cardText(card)}`}</span>
          </button>
        ))}
        {step.slots[active]!.optional && (
          <button
            type="button"
            data-card="kosong"
            className={'rg-card rg-card--none' + (hint >= 2 && look === active && near![active] === null ? ' rg-pulse' : '')}
            onClick={() => (picks[active] ? put(picks[active]!) : setActive(null))}
          >
            kosong
          </button>
        )}
      </div>
    ) : (
      <div className="rg-actions">
        <div className="rg-tabs" role="group" aria-label="Kiriman">
          <span className="rg-tabs__title">Kiriman</span>
          {batches.map((_, b) => (
            <button
              key={b}
              type="button"
              data-tab={b}
              className={
                'rg-tab' + (view === b ? ' rg-tab--on' : '') + (marks[b] === true ? ' rg-tab--ok' : marks[b] === false ? ' rg-tab--bad' : '')
              }
              disabled={locked}
              onClick={() => {
                sfx('tap');
                show(b);
              }}
              aria-label={`Lihat kiriman ${b + 1}`}
            >
              {b + 1}
              {marks[b] !== null && <span className="rg-tab__mark" aria-hidden>{marks[b] ? '✓' : '✗'}</span>}
            </button>
          ))}
        </div>
        {phase === 'run' ? (
          <button
            type="button"
            className={'rg-run rg-run--fast' + (isFast ? ' rg-run--pressed' : '')}
            onClick={() => {
              fast.current = !fast.current;
              setIsFast(fast.current);
            }}
          >
            {isFast ? 'Pelan' : 'Percepat'}
          </button>
        ) : (
          <button type="button" className="rg-run" onClick={run} disabled={phase === 'done'}>
            <svg viewBox="0 0 24 24" className="rg-run__play" aria-hidden>
              <path d="M7 5 L19 12 L7 19 Z" fill="currentColor" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
            </svg>
            Jalankan
          </button>
        )}
      </div>
    );

  return (
    <div className="rg-wrap" data-phase={phase} data-rows={step.rows.length}>
      <div className="rg-bg" aria-hidden />
      <div className="rg-head">
        {challenge && <span className="rg-chipx">Tantangan</span>}
        <p className={`rg-prompt${note ? ' rg-prompt--note' : ''}`} aria-live="polite">
          {note ?? prompt}
        </p>
      </div>
      {step.examples && (
        <div className="rg-examples" aria-label="Contoh kemarin">
          {(['A', 'B', 'C'] as const).map(
            (id) =>
              step.examples![id] && (
                <div key={id} className="rg-example">
                  <span className="rg-example__name">Rak {id}</span>
                  {parseCrates(step.examples![id]!).map((c, i) => (
                    <CratePic key={i} crate={c} className="rg-example__crate" />
                  ))}
                </div>
              ),
          )}
        </div>
      )}
      <div className="rg-stage" ref={sceneRef}>
        <DepotScene key={view} step={step} crates={batches[view]!} frame={frame} bad={bad} busy={phase === 'run'} ms={ms} />
      </div>
      <div className="rg-program" aria-label="Program robot">
        {step.rows.map(rowView)}
      </div>
      <div className="rg-bottom">{bottom}</div>
    </div>
  );
}
