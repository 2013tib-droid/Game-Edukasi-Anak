import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import {
  amount,
  compareAnswer,
  DRINKS,
  emptyLike,
  fixTarget,
  goalMix,
  jugCap,
  mixColor,
  mixText,
  PART_LABEL,
  partsOf,
  RATIO_LINES,
  readAnswer,
  sameRatio,
  scaleMix,
  splitAnswer,
  taste,
  totalOf,
  unitAnswer,
  type DrinkId,
  type Mix,
  type PartId,
  type RatioStep,
  type RatioTask,
} from '@/engine/core/ratio';
import { sfx } from '@/engine/audio/sound';
import { sparkleAt } from '@/engine/ui/juice';
import { FracSym } from '@/engine/ui/Fraction';
import { Bottle, Glass, Jug, partColor, Takar } from '@/engine/ui/Drinks';
import '@/engine/ui/fraction-kitchen.css';
import '@/engine/ui/ratio-mix.css';

/**
 * Racik Rasa (`sd3`, Matematika) — kontrak datanya `RatioMixData` / `RatioTask`
 * di `core/ratio.ts`.
 *
 * Kedai minuman: pesanan datang sebagai NOTA (bukan pelanggan hewan — anak
 * kelas 5–6 peka soal "ini buat anak kecil"). Anak menuang takaran sendiri;
 * warna racikan dihitung dari RASIO-nya, jadi 2 : 8 terbukti sewarna dengan
 * 1 : 4. Di soal membandingkan, tekonya KERAMIK TERTUTUP supaya warnanya tidak
 * membocorkan jawaban; teko dibuka sesudah dipilih.
 *
 * Salah tuang / salah batas = SENYAP (`onWrong(true)`) + kalimat rasanya
 * ("Hmm, terlalu manis."), isinya TIDAK dibuang supaya bisa dibetulkan.
 * Salah memilih kartu = overlay "coba lagi".
 *
 * Petunjuk (P2): tingkat 1 = cara menghitungnya (tabel kelipatan, "air ÷
 * sirup"); tingkat 2 = satu langkah (botol berikutnya menyala, satu kartu
 * salah dipudarkan, bayangan batas).
 */

type Hint = 0 | 1 | 2;

interface TaskProps<K extends RatioTask['kind']> {
  task: Extract<RatioTask, { kind: K }>;
  drink: DrinkId;
  pips: ReactNode;
  hint: Hint;
  done: () => void;
  wrong: (silent?: boolean) => void;
  say: (text: string) => void;
}

/** Tahan tombol tuang: mulai mengulang sesudah sekian ms, lalu tiap sekian ms. */
const HOLD_MS = 450;
const REPEAT_MS = 190;
/** Teko yang baru dibuka dilihat dulu sebelum lanjut. */
const REVEAL_MS = 900;

function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function sparkleOn(el: Element | null | undefined, n = 10) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  sparkleAt(r.left + r.width / 2, r.top + r.height / 2, n);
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

/* ================================================================== */

export default function RatioMix({ level, onCorrect, onWrong, narrate, setRepeat, hint }: TemplateProps<'ratio-mix'>) {
  const steps = level.data.steps;
  const [stepIx, setStepIx] = useState(0);
  const [prompt, setPrompt] = useState(level.narration);
  const promptRef = useRef(prompt);
  const finished = useRef(false);
  const timer = useRef(0);

  useEffect(() => {
    setRepeat(() => narrate(promptRef.current));
    return () => {
      setRepeat(null);
      window.clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function done() {
    if (finished.current) return;
    if (stepIx + 1 >= steps.length) {
      finished.current = true;
      onCorrect();
      return;
    }
    sfx('correct');
    timer.current = window.setTimeout(() => {
      const next = steps[stepIx + 1]!;
      setStepIx(stepIx + 1);
      if (next.say) {
        promptRef.current = next.say;
        setPrompt(next.say);
        narrate(next.say);
      }
    }, 900);
  }

  const step = steps[stepIx]!;
  const pips =
    steps.length > 2 ? (
      <span className="rr-pips" aria-label={`Pesanan ${stepIx + 1} dari ${steps.length}`}>
        {steps.map((_, i) => (
          <span key={i} className={'rr-pip' + (i < stepIx ? ' rr-pip--done' : i === stepIx ? ' rr-pip--now' : '')} />
        ))}
      </span>
    ) : null;

  function ask(text: string) {
    promptRef.current = text;
    setPrompt(text);
    narrate(text);
  }

  return (
    <div className="rr-wrap">
      <div className="game-prompt rr-prompt">{prompt}</div>
      <div className="game-area rr-area">
        <TaskView key={stepIx} step={step} pips={pips} hint={hint} done={done} wrong={onWrong} say={narrate} ask={ask} />
      </div>
    </div>
  );
}

function TaskView({
  step,
  ask,
  ...rest
}: { step: RatioStep; ask: (t: string) => void } & Omit<TaskProps<'read'>, 'task' | 'drink'>) {
  const { task, drink } = step;
  const p = { drink, ...rest };
  switch (task.kind) {
    case 'read':
      return <ReadTask task={task} {...p} />;
    case 'pour':
      return <PourTask task={task} {...p} />;
    case 'same':
      return <SameTask task={task} {...p} />;
    case 'unit':
      return <UnitTask task={task} {...p} />;
    case 'compare':
      return <CompareTask task={task} {...p} />;
    case 'fraction':
      return <FractionTask task={task} {...p} say={ask} />;
    case 'split':
      return <SplitTask task={task} {...p} />;
  }
}

/* ---------- bagian bersama ---------- */

/** Nota pesanan: nama minuman, resepnya, dan apa yang diminta. */
function Nota({
  drink,
  recipe,
  pips,
  children,
  hint,
}: {
  drink: DrinkId;
  recipe: Mix;
  pips: ReactNode;
  children?: ReactNode;
  hint?: string[] | null;
}) {
  return (
    <div className="rr-nota">
      {pips}
      <span className="rr-nota__name">{DRINKS[drink].name}</span>
      <span className="rr-nota__ratio">
        {partsOf(recipe).map((p, i) => (
          <span key={p} className="rr-nota__part">
            {i > 0 && <span className="rr-colon">:</span>}
            <span className="rr-nota__cell">
              <b>{amount(recipe, p)}</b>
              <small>{PART_LABEL[p]}</small>
            </span>
          </span>
        ))}
      </span>
      {children}
      {hint && <Tip lines={hint} />}
    </div>
  );
}

/** Petunjuk tingkat 1: tiap baris utuh, tidak pernah patah di tengah hitungan. */
function Tip({ lines }: { lines: string[] }) {
  return (
    <span className="rr-tip">
      {lines.map((l) => (
        <span key={l} className="rr-tip__line">
          {l}
        </span>
      ))}
    </span>
  );
}

/** Isi teko sebagai angka: "2 sirup · 8 air". */
function Amounts({ mix, drink }: { mix: Mix; drink: DrinkId }) {
  return (
    <span className="rr-amounts">
      {partsOf(mix).map((p) => (
        <span key={p} className="rr-amounts__row">
          <span className="rr-dot" style={{ background: partColor(p, drink) }} />
          <b>{amount(mix, p)}</b> {PART_LABEL[p]}
        </span>
      ))}
    </span>
  );
}

/** Kartu jawaban: satu kartu salah dipudarkan di petunjuk tingkat 2. */
function Cards<T>({
  items,
  right,
  hint,
  label,
  render,
  onRight,
  wrong,
  className = '',
}: {
  items: readonly T[];
  right: (t: T) => boolean;
  hint: Hint;
  label: (t: T) => string;
  render: (t: T) => ReactNode;
  onRight: () => void;
  wrong: () => void;
  className?: string;
}) {
  const list = useMemo(() => shuffle(items), [items]);
  const [picked, setPicked] = useState<T | null>(null);
  const out = hint >= 2 ? list.find((t) => !right(t)) : undefined;
  return (
    <div className={`rr-cards ${className}`}>
      {list.map((t, i) => (
        <button
          key={i}
          type="button"
          data-choice={label(t)}
          aria-label={label(t)}
          className={'rr-card' + (t === out ? ' rr-out' : '') + (t === picked ? ' rr-card--right' : '')}
          disabled={t === out || picked !== null}
          onClick={() => {
            if (picked !== null) return;
            if (right(t)) {
              setPicked(t);
              onRight();
            } else {
              sfx('tap');
              wrong();
            }
          }}
        >
          {render(t)}
        </button>
      ))}
    </div>
  );
}

/* ---------- read: racikan → lambang rasio ---------- */

function ReadTask({ task, drink, hint, done, wrong }: TaskProps<'read'>) {
  const ref = useRef<HTMLDivElement>(null);
  const [a, b] = readAnswer(task);
  const order: PartId[] = task.from === 'sirup' ? ['sirup', 'air'] : ['air', 'sirup'];
  return (
    <>
      <div className="rr-stage" ref={ref}>
        <Jug level={0.7} color={mixColor(drink, task.mix)} className="rr-jug rr-jug--side" />
        <div className="rr-takars">
          {partsOf(task.mix).map((p) => (
            <div key={p} className="rr-takars__row">
              <span className="rr-takars__name">{PART_LABEL[p]}</span>
              <span className="rr-takars__cups">
                {Array.from({ length: amount(task.mix, p) }, (_, i) => (
                  <Takar key={i} color={partColor(p, drink)} className="rr-takar" />
                ))}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="rr-side">
        <div className="rr-line">{hint >= 1 && <span className="rr-tip">{order.map((p) => PART_LABEL[p]).join(' : ')}</span>}</div>
        <Cards
          items={task.choices}
          right={(c) => c[0] === a && c[1] === b}
          hint={hint}
          label={(c) => `${c[0]} : ${c[1]}`}
          render={(c) => <span className="rr-card__ratio">{`${c[0]} : ${c[1]}`}</span>}
          onRight={() => {
            sparkleOn(ref.current);
            window.setTimeout(done, 350);
          }}
          wrong={wrong}
        />
      </div>
    </>
  );
}

/* ---------- pour: menuang & membetulkan ---------- */

function PourBtn({
  part,
  drink,
  n,
  glow,
  shake,
  onPour,
}: {
  part: PartId;
  drink: DrinkId;
  n: number;
  glow: boolean;
  shake: boolean;
  onPour: () => void;
}) {
  const hold = useHold(onPour);
  return (
    <button
      type="button"
      data-part={part}
      aria-label={`Tuang satu takar ${part}`}
      className={'rr-bottle' + (glow ? ' rr-glow' : '') + (shake ? ' rr-shake' : '')}
      {...hold}
    >
      <Bottle part={part} drink={drink} className="rr-bottle__svg" />
      <span className="rr-bottle__txt">
        <b>{n}</b>
        <small>{PART_LABEL[part]}</small>
      </span>
    </button>
  );
}

function PourTask({ task, drink, pips, hint, done, wrong, say }: TaskProps<'pour'>) {
  const parts = partsOf(task.recipe);
  const start = task.start ?? emptyLike(task.recipe);
  const cap = jugCap(task);
  const [log, setLog] = useState<PartId[]>([]);
  const [line, setLine] = useState('');
  const [full, setFull] = useState(false);
  const [ok, setOk] = useState(false);
  const logRef = useRef<PartId[]>([]);
  const okRef = useRef(false);
  const pours = useRef(0);
  const jugRef = useRef<HTMLDivElement>(null);

  const mixOf = (list: PartId[]): Mix => {
    const m: Mix = { ...start };
    for (const p of list) m[p] = amount(m, p) + 1;
    return m;
  };
  const now = mixOf(log);

  function put(next: PartId[]) {
    logRef.current = next;
    setLog(next);
    setLine('');
  }

  function pour(p: PartId) {
    if (okRef.current) return;
    if (totalOf(start) + logRef.current.length >= cap) {
      setFull(true);
      window.setTimeout(() => setFull(false), 450);
      return;
    }
    sfx('tick');
    pours.current += 1;
    put([...logRef.current, p]);
  }

  const undo = useHold(() => {
    if (okRef.current || logRef.current.length === 0) return;
    sfx('tap');
    put(logRef.current.slice(0, -1));
  });

  function serve() {
    if (okRef.current || log.length === 0) return;
    const t = taste(task, now);
    if (t === 'pas') {
      okRef.current = true;
      setOk(true);
      setLine('Pas!');
      sparkleOn(jugRef.current);
      window.setTimeout(done, REVEAL_MS);
      return;
    }
    setLine(RATIO_LINES[t]);
    wrong(true);
    say(RATIO_LINES[t]);
  }

  // Petunjuk tingkat 2: satu langkah berikutnya menuju racikan yang pas.
  // Resep "rasa" boleh lebih banyak dari yang terkecil, asal masih muat.
  const next = fixTarget({ ...task, start: now });
  const goal = task.goal === 'rasa' && totalOf(next) < cap ? next : goalMix(task);
  const over = parts.some((p) => amount(now, p) > amount(goal, p));
  const need = parts.find((p) => amount(now, p) < amount(goal, p));
  const last = log[log.length - 1];
  const glasses = task.glasses ?? 1;

  let tip: string[] | null = null;
  if (hint >= 1) {
    if (task.goal === 'gelas') tip = [parts.map((p) => `${amount(task.recipe, p)}×${glasses}`).join(' : ')];
    else if (task.start) tip = [1, 2, 3].map((k) => (k > 1 ? '= ' : '') + mixText(scaleMix(task.recipe, k)));
    else tip = [`= ${mixText(scaleMix(task.recipe, 2))}`];
  }

  return (
    <>
      <div className="rr-stage">
        <Nota drink={drink} recipe={task.recipe} pips={pips} hint={tip}>
          {task.goal === 'gelas' && (
            <span className="rr-glasses" aria-label={`${glasses} gelas`}>
              {Array.from({ length: glasses }, (_, i) => (
                <Glass key={i} color={ok ? mixColor(drink, now) : null} className="rr-glass" />
              ))}
            </span>
          )}
        </Nota>
        <div ref={jugRef} className={'rr-jugbox' + (full ? ' rr-shake' : '')}>
          <Jug
            level={totalOf(now) / cap}
            color={mixColor(drink, now)}
            stream={last ? { key: pours.current, color: partColor(last, drink) } : undefined}
            className="rr-jug"
          />
        </div>
      </div>
      <div className="rr-side">
        <div className={'rr-line' + (ok ? ' rr-line--ok' : '')} aria-live="polite">
          {full ? 'Tekonya penuh' : line}
        </div>
        <div className="rr-bottles">
          {parts.map((p, i) => (
            <span key={p} className="rr-bottles__cell">
              {i > 0 && <span className="rr-colon">:</span>}
              <PourBtn
                part={p}
                drink={drink}
                n={amount(now, p)}
                glow={hint >= 2 && !over && need === p}
                shake={false}
                onPour={() => pour(p)}
              />
            </span>
          ))}
        </div>
        <div className="rr-actions">
          <button
            type="button"
            className={'rr-btn rr-btn--undo' + (hint >= 2 && over ? ' rr-glow' : '')}
            aria-label="Ambil satu takar kembali"
            disabled={log.length === 0 || ok}
            {...undo}
          >
            ↩
          </button>
          <button type="button" className="rr-btn rr-btn--go" disabled={log.length === 0 || ok} onClick={serve}>
            Sajikan
          </button>
        </div>
      </div>
    </>
  );
}

/* ---------- same: teko yang rasanya sama ---------- */

function SameTask({ task, drink, hint, done, wrong }: TaskProps<'same'>) {
  const [open, setOpen] = useState<Mix[]>([]);
  const list = useMemo(() => shuffle(task.choices), [task.choices]);
  const [ok, setOk] = useState(false);
  const right = (m: Mix) => sameRatio(m, task.sample);
  const out = hint >= 2 ? list.find((m) => !right(m)) : undefined;
  const k = task.choices.find(right)!;
  const op = totalOf(k) > totalOf(task.sample) ? '×' : '÷';

  function pick(m: Mix, el: Element) {
    if (ok) return;
    setOpen((o) => (o.includes(m) ? o : [...o, m]));
    if (right(m)) {
      setOk(true);
      sparkleOn(el);
      window.setTimeout(done, REVEAL_MS);
    } else {
      sfx('tap');
      wrong();
    }
  }

  return (
    <>
      <div className="rr-stage">
        <div className="rr-sample">
          <span className="rr-sample__tag">Contoh</span>
          <Jug level={0.7} color={mixColor(drink, task.sample)} className="rr-jug rr-jug--side" />
        </div>
        <div className="rr-sample__info">
          <Amounts mix={task.sample} drink={drink} />
          {hint >= 1 && (
            <Tip lines={[`${task.sample.sirup}${op}? : ${task.sample.air}${op}?`]} />
          )}
        </div>
      </div>
      <div className="rr-side">
        <div className="rr-cards rr-cards--jugs">
          {list.map((m, i) => (
            <button
              key={i}
              type="button"
              data-choice={mixText(m)}
              aria-label={`Teko berisi ${m.sirup} sirup dan ${m.air} air`}
              className={'rr-card rr-card--jug' + (m === out ? ' rr-out' : '') + (ok && right(m) ? ' rr-card--right' : '')}
              disabled={m === out || ok}
              onClick={(e) => pick(m, e.currentTarget)}
            >
              <Jug level={0.7} color={mixColor(drink, m)} covered={!open.includes(m)} className="rr-jug rr-jug--card" />
              <Amounts mix={m} drink={drink} />
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/* ---------- unit: rasio satuan ---------- */

function UnitTask({ task, drink, hint, done, wrong }: TaskProps<'unit'>) {
  const ref = useRef<HTMLDivElement>(null);
  const [ok, setOk] = useState(false);
  const ans = unitAnswer(task.mix);
  return (
    <>
      <div className="rr-stage" ref={ref}>
        <div className="rr-sample">
          <span className="rr-sample__tag">Teko A</span>
          <Jug level={0.7} color={mixColor(drink, task.mix)} covered className="rr-jug rr-jug--side" />
        </div>
        <div className="rr-sample__info">
          <Amounts mix={task.mix} drink={drink} />
          <span className="rr-unit">
            1 : <b>{ok ? ans : '?'}</b>
          </span>
          {hint >= 1 && <span className="rr-tip">{`${task.mix.air} ÷ ${task.mix.sirup}`}</span>}
        </div>
      </div>
      <div className="rr-side">
        <Cards
          items={task.choices}
          right={(c) => c === ans}
          hint={hint}
          label={(c) => String(c)}
          render={(c) => <span className="rr-card__ratio">{c}</span>}
          onRight={() => {
            setOk(true);
            sparkleOn(ref.current);
            done();
          }}
          wrong={wrong}
        />
      </div>
    </>
  );
}

/* ---------- compare: lebih manis / tawar ---------- */

function CompareTask({ task, drink, hint, done, wrong }: TaskProps<'compare'>) {
  const ans = compareAnswer(task);
  const [ok, setOk] = useState(false);
  const sameRef = useRef<HTMLButtonElement>(null);

  function pick(k: 'a' | 'b' | 'sama', el: Element) {
    if (ok) return;
    if (k === ans) {
      setOk(true);
      sparkleOn(el);
      window.setTimeout(done, REVEAL_MS);
    } else {
      sfx('tap');
      wrong();
    }
  }

  const jug = (k: 'a' | 'b') => (
    <button
      type="button"
      data-choice={k}
      className={'rr-card rr-card--jug rr-card--big' + (ok && ans === k ? ' rr-card--right' : '')}
      disabled={ok}
      aria-label={`Teko ${k.toUpperCase()}: ${task[k].sirup} sirup, ${task[k].air} air`}
      onClick={(e) => pick(k, e.currentTarget)}
    >
      <span className="rr-sample__tag">Teko {k.toUpperCase()}</span>
      <Jug level={0.7} color={mixColor(drink, task[k])} covered={!ok} className="rr-jug rr-jug--card" />
      <Amounts mix={task[k]} drink={drink} />
      <span className="rr-unit">
        {/* Teko A sudah dihitung di langkah sebelumnya; B dihitung sendiri. */}
        1 : <b>{k === 'a' || ok || hint >= 2 ? unitAnswer(task[k]) : '?'}</b>
      </span>
    </button>
  );

  return (
    <>
      <div className="rr-stage rr-stage--duo">
        {jug('a')}
        {jug('b')}
      </div>
      <div className="rr-side">
        <div className="rr-line">{hint >= 1 && !ok && <span className="rr-tip">{`Teko B: ${task.b.air} ÷ ${task.b.sirup}`}</span>}</div>
        <button
          ref={sameRef}
          type="button"
          data-choice="sama"
          className={'rr-card rr-card--same' + (ok && ans === 'sama' ? ' rr-card--right' : '')}
          disabled={ok}
          onClick={(e) => pick('sama', e.currentTarget)}
        >
          Sama saja
        </button>
      </div>
    </>
  );
}

/* ---------- fraction: ¼ liter × 3 teko ---------- */

function FractionTask({ task, hint, done, wrong, say }: TaskProps<'fraction'>) {
  const [n, setN] = useState(0);
  const all = n >= task.jugs;
  const ref = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  function pour() {
    if (all || busy.current) return;
    // Satu tuangan per ketukan: tuangannya memang yang sedang dihitung anak.
    busy.current = true;
    window.setTimeout(() => (busy.current = false), 300);
    sfx('tick');
    setN(n + 1);
    if (n + 1 === task.jugs) window.setTimeout(() => say(task.question), 500);
  }

  return (
    <>
      <div className="rr-stage" ref={ref}>
        <Jug
          level={(n * task.part.n) / task.part.d}
          color="#fff3d6"
          marks={task.part.d}
          stream={{ key: n, color: '#fff3d6' }}
          className="rr-jug"
        />
        <div className="rr-tekos">
          <span className="rr-tekos__row" aria-label={`${n} dari ${task.jugs} teko`}>
            {Array.from({ length: task.jugs }, (_, i) => (
              <span key={i} className={'rr-teko' + (i < n ? ' rr-teko--on' : '')}>
                <FracSym n={task.part.n} d={task.part.d} />
              </span>
            ))}
          </span>
          {hint >= 1 && (
            <span className="rr-tip rr-tip--frac">
              {task.jugs} × <FracSym n={task.part.n} d={task.part.d} />
            </span>
          )}
        </div>
      </div>
      <div className="rr-side">
        {all ? (
          <Cards
            items={task.choices}
            right={(c) => c.n * task.part.d === task.part.n * task.jugs * c.d}
            hint={hint}
            label={(c) => `${c.n}/${c.d}`}
            render={(c) => (
              <span className="rr-card__frac">
                <FracSym n={c.n} d={c.d} />
              </span>
            )}
            onRight={() => {
              sparkleOn(ref.current);
              window.setTimeout(done, 350);
            }}
            wrong={wrong}
          />
        ) : (
          <button type="button" className="rr-bottle rr-bottle--milk" data-part="susu" aria-label="Tuang susu untuk satu teko" onClick={pour}>
            <Bottle part="susu" drink="melon" className="rr-bottle__svg" />
            <span className="rr-bottle__txt rr-bottle__txt--row">
              Tuang <FracSym n={task.part.n} d={task.part.d} /> liter
            </span>
          </button>
        )}
      </div>
    </>
  );
}

/* ---------- split: bagi jumlah menurut rasio ---------- */

function SplitTask({ task, drink, pips, hint, done, wrong, say }: TaskProps<'split'>) {
  const { total, recipe } = task;
  const right = splitAnswer(task);
  // Mulai dari tengah: bukan jawaban (rasio 1 : 1 tidak pernah dipakai).
  const [n, setN] = useState(Math.floor(total / 2));
  const [line, setLine] = useState('');
  const [ok, setOk] = useState(false);
  const okRef = useRef(false);
  const nRef = useRef(n);
  const barRef = useRef<HTMLDivElement>(null);
  const now: Mix = { sirup: n, air: total - n };
  const group = totalOf(recipe);

  function move(v: number) {
    const next = Math.max(1, Math.min(total - 1, v));
    if (okRef.current || next === nRef.current) return;
    nRef.current = next;
    sfx('tick');
    setN(next);
    setLine('');
  }

  function track(e: ReactPointerEvent<HTMLDivElement>) {
    const r = barRef.current!.getBoundingClientRect();
    move(Math.round(((e.clientX - r.left) / r.width) * total));
  }

  const less = useHold(() => move(nRef.current - 1));
  const more = useHold(() => move(nRef.current + 1));

  function serve() {
    if (okRef.current) return;
    if (n === right) {
      okRef.current = true;
      setOk(true);
      setLine('Pas!');
      sparkleOn(barRef.current);
      window.setTimeout(done, REVEAL_MS);
      return;
    }
    const t = n > right ? 'sweet' : 'weak';
    setLine(RATIO_LINES[t]);
    wrong(true);
    say(RATIO_LINES[t]);
  }

  return (
    <>
      <div className="rr-stage">
        <Nota
          drink={drink}
          recipe={recipe}
          pips={pips}
          hint={hint >= 1 ? [`${recipe.sirup} + ${recipe.air} = ${group}`, `${total} ÷ ${group} = ${total / group}`] : null}
        >
          <span className="rr-nota__total">
            <b>{total}</b> takar
          </span>
        </Nota>
        <div className="rr-jugbox">
          <Jug level={0.78} color={mixColor(drink, now)} className="rr-jug" />
        </div>
      </div>
      <div className="rr-side">
        <div className={'rr-line' + (ok ? ' rr-line--ok' : '')} aria-live="polite">
          {line}
        </div>
        <div className="rr-split">
          <div className="rr-split__nums">
            <span>
              <b data-split="sirup">{n}</b> Sirup
            </span>
            <span>
              <b data-split="air">{total - n}</b> Air
            </span>
          </div>
          <div
            ref={barRef}
            className="rr-bar"
            role="slider"
            tabIndex={0}
            aria-label="Batas sirup dan air"
            aria-valuemin={1}
            aria-valuemax={total - 1}
            aria-valuenow={n}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') move(n - 1);
              if (e.key === 'ArrowRight') move(n + 1);
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              track(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) track(e);
            }}
          >
            {Array.from({ length: total }, (_, i) => (
              <span
                key={i}
                className={'rr-bar__cell' + (hint >= 1 && i > 0 && i % group === 0 ? ' rr-bar__cell--group' : '')}
                style={{ background: i < n ? DRINKS[drink].syrup : '#bfe3f4' }}
              />
            ))}
            {hint >= 2 && !ok && <span className="rr-bar__ghost" style={{ left: `${(right / total) * 100}%` }} />}
            <span className="rr-bar__grip" style={{ left: `${(n / total) * 100}%` }} />
          </div>
        </div>
        <div className="rr-actions">
          <button type="button" className="rr-btn rr-btn--undo" aria-label="Kurangi sirup" disabled={ok} {...less}>
            ◀
          </button>
          <button type="button" className="rr-btn rr-btn--undo" aria-label="Tambah sirup" disabled={ok} {...more}>
            ▶
          </button>
          <button type="button" className="rr-btn rr-btn--go" disabled={ok} onClick={serve}>
            Sajikan
          </button>
        </div>
      </div>
    </>
  );
}
