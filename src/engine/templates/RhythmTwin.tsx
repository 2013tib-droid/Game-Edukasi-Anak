import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import {
  CHASE_MAX,
  factorsOf,
  fpbOf,
  goalOf,
  isPrime,
  kpkOf,
  meetFault,
  multiplesOf,
  primesOf,
  RHYTHM_LINES,
  shareFault,
  SPLITTERS,
  typeFault,
  type LineId,
  type Op,
  type Player,
  type RhythmStep,
  type RhythmTask,
  type Tag,
} from '@/engine/core/rhythm';
import { sfx, speak, stopSpeaking } from '@/engine/audio/sound';
import { playTone, primeTones, stopTone, type ToneSpec } from '@/engine/audio/tones';
import { buzz, sparkleAt } from '@/engine/ui/juice';
import ItemPic from '@/engine/ui/ItemPic';
import { FactorTree, PlayerArt, Ribbon, TINT } from '@/engine/ui/RhythmArt';
import '@/engine/ui/rhythm-twin.css';

/**
 * IRAMA KEMBAR (`rhythm-twin`). Kontrak data & aturannya `core/rhythm.ts`.
 *
 * - `mark` / `meet`: anak menandai dulu, BARU iramanya diputar. Lampu di papan
 *   menyala hanya selama diputar; sesudahnya padam lagi, supaya jawabannya
 *   tidak tertinggal di layar (petunjuk P2 yang menyalakannya kembali).
 * - `chase`: dua deret kelipatan yang diperpanjang anak.
 * - `cut` / `cuts`: pitanya benar-benar terpotong, sisanya merah bata.
 * - `type` / `calc`: papan angka; bilangan yang dicoba dibagi di kartunya.
 * - `tree`: pohon faktor.
 * - Salah = SENYAP (`onWrong(true)`) + kalimat yang menyebut salahnya di mana.
 *   Kekecualian: kartu "KPK atau FPB" → overlay biasa.
 * - P2 dihitung ulang tiap langkah (`misses` lokal).
 */

const SHOW_MS = 1900;
const PROOF_MS = 1500;
const BEAT_MS = 230;
const HOLD_MS = 420;
const REPEAT_MS = 130;

const TONES: Record<Player, ToneSpec[]> = {
  gong: [{ kind: 'gelas', hz: 330 }],
  kendang: [{ kind: 'gendang', hz: 170 }],
  rebana: [{ kind: 'tangkap', hz: 620 }],
  // Dua lampu: dua nada yang mudah dibedakan.
  lampu: [
    { kind: 'karet', hz: 392 },
    { kind: 'karet', hz: 587 },
  ],
};
const TOGETHER: ToneSpec = { kind: 'kerlip', hz: 660 };
const toneOf = (who: Player, i: number): ToneSpec => TONES[who][i] ?? TONES[who][0]!;

function sparkleOn(el: Element | null | undefined) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 12);
}

export default function RhythmTwin({ level, onCorrect, onWrong, setRepeat, hint }: TemplateProps<'rhythm-twin'>) {
  const { steps } = level.data;
  const [ix, setIx] = useState(0);
  const step = steps[ix]!;
  return (
    <StepPlay
      key={`${level.id}-${ix}`}
      step={step}
      first={ix === 0}
      say={ix === 0 ? level.narration : (step.say ?? level.narration)}
      hint={hint}
      setRepeat={setRepeat}
      onMiss={onWrong}
      onDone={() => (ix + 1 < steps.length ? setIx(ix + 1) : onCorrect())}
      top={
        <div className="ik-top">
          {step.hard && <span className="ik-chip">Tantangan</span>}
          <span className="ik-pips" role="img" aria-label={`Langkah ${ix + 1} dari ${steps.length}`}>
            {steps.map((_, i) => (
              <i key={i} className={i < ix ? 'ik-pip ik-pip--done' : i === ix ? 'ik-pip ik-pip--now' : 'ik-pip'} />
            ))}
          </span>
        </div>
      }
    />
  );
}

interface StepProps {
  step: RhythmStep;
  first: boolean;
  say: string;
  hint: 0 | 1 | 2;
  setRepeat: (fn: (() => void) | null) => void;
  onMiss: (silent?: boolean) => void;
  onDone: () => void;
  top: ReactNode;
}

/** Yang dipakai bersama semua jenis tugas. */
interface Play {
  hint: 0 | 1 | 2;
  done: boolean;
  /** Iramanya diputar / akibat yang salah sedang diperlihatkan. */
  busy: boolean;
  setBusy: (b: boolean) => void;
  miss: (line: LineId, back?: () => void) => void;
  missCard: () => void;
  win: (el?: Element | null, ms?: number) => void;
  clearNote: () => void;
  later: (fn: () => void, ms: number) => void;
  layout: (stage: ReactNode, info: ReactNode, panel: ReactNode) => ReactNode;
}

function StepPlay({ step, first, say, hint: levelHint, setRepeat, onMiss, onDone, top }: StepProps) {
  const [note, setNote] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const hint = Math.min(levelHint, misses >= 3 ? 2 : misses >= 2 ? 1 : 0) as 0 | 1 | 2;

  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      stopTone();
    },
    [],
  );

  // Kalimat pertama di level sudah dibacakan shell.
  const spoken = useRef(first ? say : '');
  useEffect(() => {
    if (spoken.current !== say) {
      spoken.current = say;
      speak(say);
    }
    setRepeat(() => speak(say));
    return () => setRepeat(null);
  }, [say, setRepeat]);

  const p: Play = {
    hint,
    done,
    busy,
    setBusy,
    later,
    clearNote: () => setNote(null),
    miss: (line, back) => {
      const text = RHYTHM_LINES[line];
      setMisses((m) => m + 1);
      setNote(text);
      setBusy(true);
      onMiss(true);
      sfx('wrong');
      speak(text);
      later(() => {
        setBusy(false);
        back?.();
      }, SHOW_MS);
    },
    missCard: () => {
      setMisses((m) => m + 1);
      onMiss();
    },
    win: (el, ms = PROOF_MS) => {
      setNote(null);
      setBusy(false);
      setDone(true);
      sfx('correct');
      buzz();
      sparkleOn(el);
      later(onDone, ms);
    },
    layout: (stage, info, panel) => (
      <div className="ik-wrap" data-kind={step.task.kind} data-busy={busy || done ? '' : undefined}>
        <div className="ik-bg" aria-hidden />
        <div className="ik-head">
          {top}
          <p className={`ik-prompt${note ? ' ik-prompt--note' : ''}`} aria-live="polite">
            {/* Soalnya tetap memegang tempat, supaya papannya tak melompat. */}
            <span className="ik-ghost" aria-hidden>
              {say}
            </span>
            <span className="ik-say">{note ?? say}</span>
          </p>
        </div>
        <div className="ik-stage">{stage}</div>
        <div className="ik-info">{info}</div>
        <div className="ik-panel">{panel}</div>
      </div>
    ),
  };

  const t = step.task;
  switch (t.kind) {
    case 'mark':
      return <Mark t={t} p={p} />;
    case 'meet':
      return <Meet t={t} p={p} />;
    case 'chase':
      return <Chase t={t} p={p} />;
    case 'cut':
      return <Cut t={t} p={p} />;
    case 'cuts':
      return <Cuts t={t} p={p} />;
    case 'type':
    case 'calc':
      return <Type t={t} p={p} />;
    case 'tree':
      return <Tree t={t} p={p} />;
  }
}

type Task<K extends RhythmTask['kind']> = Extract<RhythmTask, { kind: K }>;
interface TaskProps<K extends RhythmTask['kind']> {
  t: Task<K>;
  p: Play;
}

const Go = ({ children, disabled, onClick }: { children: ReactNode; disabled?: boolean; onClick: () => void }) => (
  <button type="button" className="ik-go" disabled={disabled} onClick={onClick}>
    {children}
  </button>
);
const Tip = ({ children }: { children: ReactNode }) => <span className="ik-tip">{children}</span>;

/* ================= irama: mark & meet ================= */

/** Putar ketukan 1..`until`; `onBeat` mengembalikan `false` untuk berhenti di situ. */
function useRhythm(who: Player[], every: number[], p: Play) {
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    primeTones([...who.map(toneOf), TOGETHER]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const play = (until: number, onEnd: (at: number) => void, stopAt?: (b: number) => boolean) => {
    stopSpeaking();
    p.clearNote();
    p.setBusy(true);
    const tick = (b: number) => {
      setBeat(b);
      const hits = every.flatMap((e, i) => (b % e === 0 ? [i] : []));
      if (hits.length > 1 && hits.length === every.length) playTone(TOGETHER);
      else if (hits.length) playTone(toneOf(who[hits[0]!]!, hits[0]!));
      if (b >= until || stopAt?.(b)) p.later(() => onEnd(b), BEAT_MS * 1.6);
      else p.later(() => tick(b + 1), BEAT_MS);
    };
    tick(1);
  };
  return { beat, setBeat, play };
}

function Players({ who, every, beat }: { who: Player[]; every: number[]; beat: number }) {
  return (
    <div className={`ik-players ik-players--${who.length}`}>
      {who.map((x, i) => (
        <div key={i} className={`ik-player${beat && beat % every[i]! === 0 ? ' ik-player--on' : ''}`} style={{ '--tint': TINT[i] } as CSSProperties}>
          <PlayerArt who={x} tint={TINT[i]!} on={!!beat && beat % every[i]! === 0} />
          <b>tiap {every[i]}</b>
        </div>
      ))}
    </div>
  );
}

/** Papan ketukan. `lit(b)` = alat mana saja yang lampunya menyala di ketukan `b`. */
function Board({ beats, every, lit, picked, now, bad, ok, onPick }: {
  beats: number;
  every: number[];
  lit: (b: number) => number[];
  picked: (b: number) => boolean;
  now: number;
  bad?: number | null;
  ok?: boolean;
  onPick: (b: number) => void;
}) {
  return (
    <div className="ik-board" style={{ '--rows': beats / 6 } as CSSProperties}>
      {Array.from({ length: beats }, (_, i) => i + 1).map((b) => {
        const on = lit(b);
        const all = every.length > 1 && on.length === every.length;
        const cls = ['ik-cell'];
        if (picked(b)) cls.push('ik-cell--pick');
        if (b === now) cls.push('ik-cell--now');
        if (b === bad) cls.push('ik-cell--bad');
        if (all) cls.push('ik-cell--all');
        if (ok && picked(b)) cls.push('ik-cell--ok');
        return (
          <button key={b} type="button" data-beat={b} className={cls.join(' ')} aria-label={`Ketukan ${b}`} aria-pressed={picked(b)} onClick={() => onPick(b)}>
            {b}
            <span className="ik-dots" aria-hidden>
              {on.map((k) => (
                <i key={k} style={{ background: TINT[k] }} />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Mark({ t, p }: TaskProps<'mark'>) {
  const [marks, setMarks] = useState<number[]>([]);
  const [bad, setBad] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const r = useRhythm([t.tool], [t.every], p);
  const goal = multiplesOf(t.every, t.beats);
  const next = goal.find((b) => !marks.includes(b));
  const wrong = (b: number) => marks.includes(b) !== (b % t.every === 0);
  return p.layout(
    <div className="ik-fill" ref={box}>
      <Players who={[t.tool]} every={[t.every]} beat={r.beat} />
      <Board
        beats={t.beats}
        every={[t.every]}
        lit={(b) => ((r.beat >= b || p.done || (p.hint >= 1 && b === t.every) || (p.hint >= 2 && b === next)) && b % t.every === 0 ? [0] : [])}
        picked={(b) => marks.includes(b)}
        now={r.beat}
        bad={bad}
        ok={p.done}
        onPick={(b) => {
          if (p.busy || p.done) return;
          sfx('tick');
          p.clearNote();
          setMarks(marks.includes(b) ? marks.filter((m) => m !== b) : [...marks, b]);
        }}
      />
    </div>,
    p.hint >= 1 && <Tip>Hitung {t.every}, tandai, hitung {t.every} lagi.</Tip>,
    <Go
      disabled={!marks.length || p.busy || p.done}
      onClick={() =>
        r.play(
          t.beats,
          (at) => {
            if (!wrong(at)) return p.win(box.current);
            setBad(at);
            p.miss(marks.includes(at) ? 'quiet' : 'missed', () => {
              setBad(null);
              r.setBeat(0);
            });
          },
          wrong,
        )
      }
    >
      Putar
    </Go>,
  );
}

function Meet({ t, p }: TaskProps<'meet'>) {
  const [flag, setFlag] = useState<number | null>(null);
  const [bad, setBad] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const r = useRhythm(t.tools, t.every, p);
  return p.layout(
    <div className="ik-fill" ref={box}>
      <Players who={t.tools} every={t.every} beat={r.beat} />
      <Board
        beats={t.beats}
        every={t.every}
        lit={(b) => t.every.flatMap((e, i) => (b % e === 0 && (r.beat >= b || (p.hint >= 1 && i === 0) || p.hint >= 2) ? [i] : []))}
        picked={(b) => b === flag}
        now={r.beat}
        bad={bad}
        ok={p.done}
        onPick={(b) => {
          if (p.busy || p.done) return;
          sfx('tick');
          p.clearNote();
          setFlag(b);
        }}
      />
    </div>,
    null,
    <Go
      disabled={flag === null || p.busy || p.done}
      onClick={() =>
        r.play(flag!, (at) => {
          const fault = meetFault(t.every, at);
          if (!fault) return p.win(box.current?.querySelector(`[data-beat="${at}"]`), 1900);
          setBad(at);
          p.miss(fault, () => {
            setBad(null);
            setFlag(null);
            r.setBeat(0);
          });
        })
      }
    >
      Putar
    </Go>,
  );
}

/* ================= chase ================= */

function Chase({ t, p }: TaskProps<'chase'>) {
  const [len, setLen] = useState<[number, number]>([1, 1]);
  const [pick, setPick] = useState<number | null>(null);
  const goal = kpkOf(t.nums);
  const lists = t.nums.map((n, i) => multiplesOf(n, n * len[i as 0 | 1]));
  const last = lists.map((l) => l[l.length - 1]!);
  const met = lists.every((l) => l.includes(goal));
  // Deret yang ujungnya masih lebih kecil, itulah yang perlu diperpanjang.
  const short = last[0]! <= last[1]! ? 0 : 1;

  function choose(v: number, el: Element) {
    if (p.busy || p.done) return;
    p.clearNote();
    setPick(v);
    const both = lists.every((l) => l.includes(v));
    if (both && v === goal) return p.win(el);
    p.miss(both ? 'smaller' : 'notBoth', () => setPick(null));
  }

  return p.layout(
    <div className="ik-chase">
      {t.nums.map((n, i) => (
        <div key={n} className="ik-lane" style={{ '--tint': TINT[i] } as CSSProperties}>
          <button
            type="button"
            data-add={i}
            className={`ik-add${p.hint >= 1 && !met && i === short ? ' ik-pulse' : ''}`}
            disabled={len[i as 0 | 1] >= CHASE_MAX}
            aria-label={`Tambah ${n}`}
            onClick={() => {
              if (p.busy || p.done) return;
              sfx('tick');
              p.clearNote();
              setLen((l) => (i === 0 ? [l[0] + 1, l[1]] : [l[0], l[1] + 1]));
            }}
          >
            +{n}
          </button>
          <div className="ik-chips">
            {lists[i]!.map((v) => (
              <button
                key={v}
                type="button"
                data-num={v}
                className={
                  'ik-num' +
                  (p.done && v === goal ? ' ik-num--ok' : v === pick ? ' ik-num--bad' : '') +
                  (p.hint >= 2 && met && v === goal && !p.done ? ' ik-pulse' : '')
                }
                onClick={(e) => choose(v, e.currentTarget)}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>,
    <span className="ik-line">{p.done ? <>KPK = <b>{goal}</b></> : 'Panjangkan deretnya, sentuh KPK-nya.'}</span>,
    null,
  );
}

/* ================= cut & cuts ================= */

function Cut({ t, p }: TaskProps<'cut'>) {
  const [marks, setMarks] = useState<number[]>([]);
  const [shown, setShown] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const goal = factorsOf(t.length);
  const missing = goal.filter((f) => !marks.includes(f));
  // Pasangan yang bisa ditebak dari yang sudah ketemu: 2 × 6 = 12.
  const half = goal.find((f) => marks.includes(f) !== marks.includes(t.length / f));
  const known = half && (marks.includes(half) ? half : t.length / half);

  function check() {
    if (p.busy || p.done) return;
    p.clearNote();
    const wrong = [...marks].sort((a, b) => a - b).find((m) => t.length % m !== 0);
    if (wrong !== undefined) {
      setShown(wrong);
      return p.miss('rest', () => setMarks((m) => m.filter((x) => x !== wrong)));
    }
    if (missing.length) {
      setShown(null);
      return p.miss('more');
    }
    // Pita dipotong menurut tiap faktor, satu per satu.
    goal.forEach((f, i) => p.later(() => setShown(f), i * 260));
    p.win(box.current, PROOF_MS + goal.length * 260);
  }

  return p.layout(
    <div className="ik-fill" ref={box}>
      <svg viewBox="0 0 360 62" className="ik-ribbon">
        <Ribbon length={t.length} max={t.length} piece={shown} tint="#d9534a" y={4} />
        <text x="180" y="57" textAnchor="middle" fontSize="17" fontWeight="800" fill="#4a3a26">
          {shown ? `${t.length} : ${shown} = ${Math.floor(t.length / shown)}${t.length % shown ? ` sisa ${t.length % shown}` : ''}` : `${t.length} meter`}
        </text>
      </svg>
      <div className="ik-board ik-board--paper" style={{ '--rows': Math.ceil(t.length / 6) } as CSSProperties}>
        {Array.from({ length: t.length }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            data-len={n}
            aria-pressed={marks.includes(n)}
            className={
              'ik-cell' +
              (marks.includes(n) ? ' ik-cell--pick' : '') +
              (p.busy && n === shown ? ' ik-cell--bad' : '') +
              (p.done && marks.includes(n) ? ' ik-cell--ok' : '') +
              (p.hint >= 2 && !p.done && n === missing[0] ? ' ik-pulse' : '')
            }
            onClick={() => {
              if (p.busy || p.done) return;
              sfx('tick');
              p.clearNote();
              setShown(null);
              setMarks(marks.includes(n) ? marks.filter((m) => m !== n) : [...marks, n]);
            }}
          >
            {n}
          </button>
        ))}
      </div>
    </div>,
    p.hint >= 1 && !p.done && (
      <Tip>{known ? `Berpasangan: ${known} × ? = ${t.length}` : `Cari pasangannya: ? × ? = ${t.length}`}</Tip>
    ),
    <Go disabled={!marks.length || p.busy || p.done} onClick={check}>
      Potong
    </Go>,
  );
}

/** Tekan = sekali; tahan = berulang. Papan ketik lewat `onClick` (detail 0). */
function useHold(act: () => void) {
  const fn = useRef(act);
  fn.current = act;
  const timer = useRef(0);
  const stop = () => {
    window.clearTimeout(timer.current);
    timer.current = 0;
  };
  useEffect(() => stop, []);
  return {
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      stop();
      fn.current();
      const again = () => {
        fn.current();
        timer.current = window.setTimeout(again, REPEAT_MS);
      };
      timer.current = window.setTimeout(again, HOLD_MS);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0) fn.current();
    },
  };
}

function Cuts({ t, p }: TaskProps<'cuts'>) {
  const [v, setV] = useState(1);
  const [cutAt, setCutAt] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const max = Math.max(...t.lengths);
  const min = Math.min(...t.lengths);
  const move = (d: 1 | -1) => () => {
    if (p.busy || p.done) return;
    p.clearNote();
    setCutAt(null);
    setV((o) => {
      const n = Math.max(1, Math.min(min, o + d));
      if (n !== o) sfx('tick');
      return n;
    });
  };
  const less = useHold(move(-1));
  const more = useHold(move(1));
  const tints = [TINT[0], TINT[1]];
  return p.layout(
    <div className="ik-fill" ref={box}>
      <svg viewBox="0 0 360 204" className="ik-ribbons">
        {t.lengths.map((l, i) => (
          <g key={i}>
            <text x="10" y={22 + i * 76} fontSize="20" fontWeight="900" fill="#26343d">
              {l} meter
              {cutAt && (
                <tspan dx="12" fill={l % cutAt ? '#b03a1e' : '#1f6b41'}>
                  {l % cutAt ? `sisa ${l % cutAt}` : `pas, ${l / cutAt} potong`}
                </tspan>
              )}
            </text>
            <Ribbon length={l} max={max} piece={cutAt} tint={tints[i]!} y={30 + i * 76} />
          </g>
        ))}
        {/* Contoh potongan: skalanya sama dengan kedua pita. */}
        <Ribbon length={v} max={max} tint="#4fb57c" y={166} />
      </svg>
    </div>,
    p.hint >= 1 && !p.done && (
      <Tip>
        {t.lengths.slice(0, p.hint).map((l) => (
          <span key={l}>
            Faktor {l}: {factorsOf(l).join(', ')}
          </span>
        ))}
      </Tip>
    ),
    <div className="ik-stepper">
      <button type="button" className="ik-pm" data-step="-1" aria-label="Lebih pendek" {...less}>
        −
      </button>
      <span className="ik-value">
        <b>{v}</b> meter
      </span>
      <button type="button" className="ik-pm" data-step="1" aria-label="Lebih panjang" {...more}>
        +
      </button>
      <Go
        disabled={p.busy || p.done}
        onClick={() => {
          p.clearNote();
          setCutAt(v);
          const fault = shareFault(t.lengths, v);
          if (!fault) return p.win(box.current);
          p.miss(fault === 'larger' ? 'longer' : 'rest');
        }}
      >
        Potong
      </Go>
    </div>,
  );
}

/* ================= type & calc ================= */

const OP_NAME: Record<Op, string> = { kpk: 'Kelipatan Persekutuan Terkecil', fpb: 'Faktor Persekutuan Terbesar' };
const OP_HINT: Record<Op, string> = { kpk: 'kapan bertemu', fpb: 'bagi sama rata' };

/**
 * 24 = 2 × 2 × 2 × 3. Petunjuk FPB menandai faktor yang sama di keduanya;
 * petunjuk KPK menandai semua faktor kartu pertama + yang belum ada di sana.
 */
function PrimeRow({ n, other, hint, op, first }: { n: number; other: number; hint: number; op: Op; first: boolean }) {
  const left = primesOf(other);
  return (
    <span className="ik-primes">
      {primesOf(n).map((q, i) => {
        const j = left.indexOf(q);
        if (j >= 0) left.splice(j, 1);
        return (
          <span key={i}>
            {i > 0 && '×'}
            <i className={hint >= 1 && (op === 'fpb' ? j >= 0 : first || j < 0) ? 'ik-shared' : undefined}>{q}</i>
          </span>
        );
      })}
    </span>
  );
}

/** Isi kartu saat bilangan `v` dicoba. */
function trial(op: Op, n: number, v: number): { ok: boolean; text: string } {
  const [a, b] = op === 'kpk' ? [v, n] : [n, v];
  const rest = a % b;
  return { ok: rest === 0, text: rest ? `${a} : ${b} sisa ${rest}` : `${a} : ${b} = ${a / b}` };
}

function hintList(op: Op, n: number, goal: number, level: number, first: boolean): string {
  if (op === 'fpb') return level >= 2 || first ? factorsOf(n).join(', ') : '';
  const all = multiplesOf(n, goal);
  const few = [1, 2, 3].map((k) => k * n);
  return level >= 2 && all.length > 3 ? all.join(', ') : `${few.join(', ')}, …`;
}

function Type({ t, p }: { t: Task<'type'> | Task<'calc'>; p: Play }) {
  const [text, setText] = useState('');
  const [tried, setTried] = useState<number | null>(null);
  const [chosen, setChosen] = useState(!(t.kind === 'type' && t.choose));
  const box = useRef<HTMLDivElement>(null);
  const goal = goalOf(t);
  const nums = t.kind === 'type' ? t.nums : [];
  const factors = t.kind === 'type' && t.factors;
  const tags: Tag[] = t.tags ?? nums.map((n) => ({ label: '', text: String(n) }));
  const ops = useMemo<Op[]>(() => (Math.random() < 0.5 ? ['kpk', 'fpb'] : ['fpb', 'kpk']), []);

  function put(d: number) {
    if (p.busy || p.done) return;
    sfx('tick');
    p.clearNote();
    const base = tried === null ? text : '';
    setTried(null);
    if (base.length < 3 && !(base === '' && d === 0)) setText(base + d);
    else if (base !== text) setText(base);
  }
  function check() {
    const v = Number(text);
    if (!v || p.busy || p.done) return;
    p.clearNote();
    setTried(v);
    const fault = typeFault(t, v);
    if (fault) p.miss(fault);
    else p.win(box.current);
  }

  const calcTip =
    t.kind === 'calc' && p.hint >= 1
      ? t.op === 'bagi'
        ? p.hint >= 2
          ? `${t.b} × ? = ${t.a}`
          : `${t.a} : ${t.b} = ?`
        : `${t.a} + ${t.b} = ?`
      : null;

  return p.layout(
    <div className="ik-cards" ref={box} data-factors={factors ? '' : undefined}>
      {tags.map((tag, i) => {
        const res = t.kind === 'type' && tried !== null ? trial(t.op, nums[i]!, tried) : null;
        const list = t.kind === 'type' && chosen && p.hint >= 1 && !factors ? hintList(t.op, nums[i]!, goal, p.hint, i === 0) : '';
        return (
          <div key={i} className={'ik-card' + (res ? (res.ok ? ' ik-card--ok' : ' ik-card--bad') : '')} style={{ '--tint': TINT[i] } as CSSProperties}>
            {tag.item && <ItemPic id={tag.item} className="ik-card__pic" />}
            {tag.label && <span className="ik-card__label">{tag.label}</span>}
            <b className={tag.text.length > 3 ? 'ik-card__text' : 'ik-card__num'}>{tag.text}</b>
            {t.kind === 'type' && t.factors && <PrimeRow n={nums[i]!} other={nums[1 - i]!} hint={p.hint} op={t.op} first={i === 0} />}
            {res && <span className="ik-card__res">{res.text}</span>}
            {!res && list && <span className="ik-card__list">{list}</span>}
          </div>
        );
      })}
    </div>,
    chosen ? (
      <>
        {factors && p.hint >= 2 && !p.done && (
          <Tip>
            {t.op === 'fpb'
              ? `${primesOf(fpbOf(nums)).join(' × ')} = ?`
              : `${nums[0]} × ${primesOf(goal / nums[0]!).join(' × ')} = ?`}
          </Tip>
        )}
        {calcTip && !p.done && <Tip>{calcTip}</Tip>}
        <div className={'ik-answer' + (p.done ? ' ik-answer--ok' : '')}>
          {t.kind === 'type' && t.named && <span className="ik-answer__op">{t.op.toUpperCase()}</span>}
          {t.kind === 'calc' && t.prefix && <span>{t.prefix}</span>}
          <span className="ik-box" data-answer>
            {text}
          </span>
          {t.unit && <span>{t.unit}</span>}
        </div>
      </>
    ) : null,
    chosen ? (
      <div className="ik-keys">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => (
          <button key={d} type="button" data-key={d} className="ik-key" onClick={() => put(d)}>
            {d}
          </button>
        ))}
        <button
          type="button"
          data-key="del"
          className="ik-key ik-key--del"
          aria-label="Hapus"
          onClick={() => {
            if (p.busy || p.done) return;
            sfx('tick');
            p.clearNote();
            setText(tried === null ? text.slice(0, -1) : '');
            setTried(null);
          }}
        >
          ⌫
        </button>
        <button type="button" data-key="ok" className="ik-key ik-key--ok" disabled={!text || p.busy || p.done} onClick={check}>
          Cek
        </button>
      </div>
    ) : (
      <div className="ik-ops">
        {ops.map((op) => (
          <button
            key={op}
            type="button"
            data-op={op}
            className="ik-op"
            onClick={() => {
              if (p.busy || p.done) return;
              if (t.kind === 'type' && op === t.op) {
                sfx('correct');
                setChosen(true);
              } else p.missCard();
            }}
          >
            <b>{op.toUpperCase()}</b>
            <small>{p.hint >= 1 ? OP_HINT[op] : OP_NAME[op]}</small>
          </button>
        ))}
      </div>
    ),
  );
}

/* ================= tree ================= */

function Tree({ t, p }: TaskProps<'tree'>) {
  const [splits, setSplits] = useState<number[]>([]);
  const [bad, setBad] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const rest = splits.reduce((a, b) => a / b, t.n);
  const good = primesOf(rest)[0];

  function split(d: number) {
    if (p.busy || p.done) return;
    p.clearNote();
    const fault: LineId | null = !isPrime(d) ? 'notPrime' : rest % d ? 'noDiv' : null;
    if (fault) {
      setBad(d);
      return p.miss(fault, () => setBad(null));
    }
    sfx('tick');
    setSplits([...splits, d]);
    if (isPrime(rest / d)) p.win(box.current, PROOF_MS + 500);
  }

  return p.layout(
    <div className="ik-fill" ref={box}>
      <FactorTree n={t.n} splits={splits} done={p.done} />
    </div>,
    <span className="ik-line">
      {p.done ? (
        <b>
          {t.n} = {[...splits, rest].join(' × ')}
        </b>
      ) : (
        <>
          <b>{rest}</b> dibagi berapa?
        </>
      )}
    </span>,
    <div className="ik-splits">
      {SPLITTERS.map((d) => (
        <button
          key={d}
          type="button"
          data-split={d}
          className={
            'ik-key' +
            (d === bad ? ' ik-key--bad' : '') +
            (p.hint >= 1 && !isPrime(d) ? ' ik-key--out' : '') +
            (p.hint >= 2 && !p.done && d === good ? ' ik-pulse' : '')
          }
          onClick={() => split(d)}
        >
          {d}
        </button>
      ))}
    </div>,
  );
}
