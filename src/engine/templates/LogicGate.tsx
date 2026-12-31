import { useEffect, useMemo, useRef, useState } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import {
  GATE_LINES,
  cardText,
  firstWrong,
  gateResults,
  meaning,
  nearest,
  parseVisitor,
  resolve,
  wanted,
  results,
  type CardId,
  type GateStep,
  type Pick,
  type Ref,
  type Thing,
} from '@/engine/core/gate';
import { sfx, speak, speakNext } from '@/engine/audio/sound';
import { buzz, sparkleAt } from '@/engine/ui/juice';
import { CardPic, DoorScene, ThingPic, VisitorPic, type Walker } from '@/engine/ui/GateArt';
import '@/engine/ui/logic-gate.css';

/**
 * GERBANG LOGIKA (`logic-gate`). Aturan & kontrak datanya `core/gate.ts`.
 *
 * - `build`: sentuh kotak kosong → kartunya muncul di bawah → sentuh kartu.
 *   `mark`: sentuh semua pengunjung yang boleh masuk. `table`: isi buka/tutup.
 * - Buka pintu = pengunjung lewat satu per satu dengan aturan yang terpasang.
 *   Berhenti di orang pertama yang diperlakukan salah, dan orang itu dibiarkan
 *   bertanda merah sampai jawabannya diubah.
 * - Semua salah = SENYAP (`onWrong(true)`); isian anak tidak dihapus.
 * - Dua gerbang: gerbang pertama cuma LAMPU di papan aturan, bukan pintu
 *   kedua. Di "(A dan B) atau C" orang bisa masuk walau gerbang pertama merah.
 * - P2 dihitung per bagian: tingkat 1 = arti kata penghubung + kotak yang perlu
 *   dilihat menyala, tingkat 2 = kartu / orangnya ikut berdenyut.
 */

const WALK = 420;
const SHOW = 560;

export default function LogicGate({ level, onCorrect, onWrong, setRepeat, hint }: TemplateProps<'logic-gate'>) {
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
      onMiss={() => onWrong(true)}
      onDone={() => (ix + 1 < steps.length ? setIx(ix + 1) : onCorrect())}
    />
  );
}

interface StepProps {
  step: GateStep;
  first: boolean;
  say: string;
  hint: 0 | 1 | 2;
  challenge?: boolean;
  setRepeat: (fn: (() => void) | null) => void;
  onMiss: () => void;
  onDone: () => void;
}

type Phase = 'find' | 'play' | 'run' | 'done';

function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function StepPlay({ step, first, say, hint: levelHint, challenge, setRepeat, onMiss, onDone }: StepProps) {
  const people = useMemo(() => step.people.map(parseVisitor), [step]);
  const want = useMemo(() => wanted(step), [step]);
  const [phase, setPhase] = useState<Phase>(step.given ? 'find' : 'play');
  const [picks, setPicks] = useState<Pick[]>(() => step.given ?? step.slots.map(() => null));
  const [active, setActive] = useState<number | null>(null);
  /** Jawaban anak per orang / per baris (`mark`: tak disentuh = tidak boleh). */
  const [answers, setAnswers] = useState<(boolean | null)[]>(() => step.people.map(() => (step.kind === 'mark' ? false : null)));
  const [walker, setWalker] = useState<Walker | null>(null);
  const [seen, setSeen] = useState<(boolean | null)[]>(() => step.people.map(() => null));
  const [bad, setBad] = useState(-1);
  const [note, setNote] = useState<string | null>(null);
  const [blanks, setBlanks] = useState(false);
  const [isFast, setIsFast] = useState(false);
  const fast = useRef(false);
  const [misses, setMisses] = useState(0);
  const hint = Math.min(levelHint, misses >= 3 ? 2 : misses >= 2 ? 1 : 0);
  const stage = useRef<HTMLDivElement>(null);

  const timers = useRef<number[]>([]);
  const later = (fn: () => void, t: number) => timers.current.push(window.setTimeout(fn, t));
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  // Kalimat pertama level dibacakan shell; perintah l6 menyusul sesudahnya.
  const finding = phase === 'find';
  useEffect(() => {
    if (!first) speak(say);
    if (!step.given) return undefined;
    const t = window.setTimeout(() => speakNext(GATE_LINES.find), 60);
    return () => window.clearTimeout(t);
  }, [first, say, step]);
  useEffect(() => {
    setRepeat(() => {
      speak(say);
      if (finding) speakNext(GATE_LINES.find);
    });
    return () => setRepeat(null);
  }, [say, finding, setRepeat]);

  const options = useMemo(() => step.slots.map((s) => (s.includes('dan') ? s : shuffle(s))), [step]);

  // ---------- Petunjuk ----------
  const near = useMemo(() => (hint >= 1 && phase === 'play' && step.kind === 'build' ? nearest(step, picks) : null), [hint, phase, step, picks]);
  const look = near ? near.findIndex((c, i) => c !== picks[i]) : -1;
  /** Orang / baris yang masih keliru, untuk petunjuk kedua. */
  const lookAt = hint < 2 ? -1 : finding ? firstWrong(results(step, picks), want) : phase === 'play' && step.kind !== 'build' ? firstWrong(answers, want) : -1;

  function miss(text: string) {
    const n = misses + 1;
    setMisses(n);
    onMiss();
    sfx('wrong');
    speak(text);
    // Orang yang keliru sudah bertanda merah, jadi yang ditulis artinya.
    const more = n >= 2 ? meaning(step) : null;
    if (more) speakNext(more);
    setNote(more ?? text);
  }
  function remind(text: string) {
    sfx('tap');
    setBlanks(true);
    setNote(text);
    speak(text);
  }
  function edited() {
    setNote(null);
    setBlanks(false);
    setBad(-1);
    setWalker(null);
    setSeen(step.people.map(() => null));
  }

  // ---------- Isian anak ----------
  function openSlot(i: number) {
    if (phase !== 'play') return;
    sfx('tap');
    setActive(active === i ? null : i);
  }
  function put(card: CardId) {
    if (active === null || phase !== 'play') return;
    const next = picks.map((p, i) => (i === active ? card : p));
    sfx('tick');
    setPicks(next);
    const empty = next.indexOf(null);
    setActive(empty >= 0 ? empty : null);
    edited();
  }
  function touchPerson(i: number) {
    if (finding) {
      const treated = results(step, picks)[i]!;
      if (treated === want[i]) {
        setBad(-1);
        setSeen((s) => s.map((x, k) => (k === i ? treated : x)));
        setMisses((m) => m + 1);
        onMiss();
        sfx('wrong');
        setNote(GATE_LINES.notProof);
        speak(GATE_LINES.notProof);
        return;
      }
      // Buktikan: orang itu benar-benar lewat dengan aturan yang keliru.
      setPhase('run');
      setNote(null);
      sfx('tap');
      setWalker({ index: i, bag: people[i]!, open: null });
      later(() => setWalker({ index: i, bag: people[i]!, open: treated }), WALK);
      later(() => {
        sfx('correct');
        setBad(i);
        setMisses(0);
        setNote(GATE_LINES.fix);
        speak(GATE_LINES.fix);
        setPhase('play');
      }, WALK + SHOW);
      return;
    }
    if (phase !== 'play' || step.kind !== 'mark') return;
    sfx('tick');
    setAnswers((a) => a.map((x, k) => (k === i ? !x : x)));
    edited();
  }
  function flipRow(i: number) {
    if (phase !== 'play' || step.kind !== 'table') return;
    sfx('tick');
    setAnswers((a) => a.map((x, k) => (k === i ? !x : x)));
    edited();
  }

  // ---------- Pengunjung lewat ----------
  function run() {
    if (phase !== 'play') return;
    if (step.kind === 'build' && picks.includes(null)) return remind(GATE_LINES.blank);
    if (step.kind === 'table' && answers.includes(null)) return remind(GATE_LINES.blankTable);
    if (step.kind === 'mark' && !answers.includes(true)) return remind(GATE_LINES.nobody);
    sfx('tap');
    edited();
    setActive(null);
    fast.current = false;
    setIsFast(false);
    setPhase('run');
    const got = step.kind === 'build' ? results(step, picks) : want;
    const said = step.kind === 'build' ? got : answers;
    const stop = firstWrong(said, want);
    const go = (i: number) => {
      const pace = fast.current ? 0.35 : 1;
      setWalker({ index: i, bag: people[i]!, open: null });
      later(() => {
        setWalker({ index: i, bag: people[i]!, open: got[i]! });
        setSeen((s) => s.map((x, k) => (k === i ? got[i]! : x)));
        sfx('tick');
        later(() => {
          if (i === stop) {
            setBad(i);
            setPhase('play');
            miss(fault(got[i]!));
          } else if (i + 1 < people.length) go(i + 1);
          else finish();
        }, SHOW * pace);
      }, WALK * pace);
    };
    go(0);
  }
  function fault(entered: boolean): string {
    if (step.kind === 'mark') return entered ? GATE_LINES.missed : GATE_LINES.extra;
    if (step.kind === 'table') return GATE_LINES.row;
    if (step.show === 'log') return GATE_LINES.wrongLog;
    if (step.show === 'table') return GATE_LINES.wrongTable;
    return entered ? GATE_LINES.wrongIn : GATE_LINES.wrongOut;
  }
  function finish() {
    setPhase('done');
    sfx('correct');
    buzz();
    const r = stage.current?.getBoundingClientRect();
    if (r) sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 14);
    later(onDone, 1000);
  }

  // ---------- Papan aturan ----------
  const lamps = walker && walker.open !== null ? gateResults(step.gates, picks, walker.bag) : null;
  function tile(ref: Ref) {
    const card = resolve(ref, picks);
    const isSlot = typeof ref !== 'string';
    const join = card === 'dan' || card === 'atau' || (isSlot && step.slots[ref.slot]!.includes('dan'));
    const not = card?.startsWith('!');
    const body = card ? (
      <>
        <CardPic card={card} />
        <span className="gl-tile__text">
          {not && <b className="gl-not">BUKAN </b>}
          {cardText(card).replace('BUKAN ', '')}
        </span>
      </>
    ) : (
      '?'
    );
    const kind = join ? ' gl-tile--join' : card === 'lolos' ? ' gl-tile--pass' : '';
    if (!isSlot) return <span className={`gl-tile${kind}`}>{body}</span>;
    const n = ref.slot;
    return (
      <button
        type="button"
        data-slot={n}
        className={
          `gl-tile gl-slot${kind}` +
          (card ? ' gl-slot--full' : '') +
          (active === n ? ' gl-slot--active' : '') +
          (blanks && !card ? ' gl-slot--need' : '') +
          (look === n ? ' gl-slot--look' : '')
        }
        disabled={phase !== 'play'}
        onClick={() => openSlot(n)}
        aria-label={card ? `${cardText(card)}, sentuh untuk mengganti` : 'Kotak kosong, sentuh untuk mengisi'}
      >
        {body}
      </button>
    );
  }
  const two = step.gates.length > 1;

  // ---------- Pengunjung ----------
  const asTable = step.kind === 'table' || step.show === 'table';
  const things = useMemo(() => [...new Set((step.goal.match(/[a-z]+/g) ?? []).filter((w) => w !== 'dan' && w !== 'atau'))] as Thing[], [step]);
  const touchable = finding || (phase === 'play' && step.kind === 'mark');
  const flags = (i: number) => (bad === i ? ' gl-is-bad' : '') + (walker?.index === i && phase === 'run' ? ' gl-is-now' : '') + (lookAt === i ? ' gl-pulse' : '');
  const mark = (open: boolean) => (
    <span className={`gl-badge${open ? '' : ' gl-badge--no'}`} aria-hidden>
      {open ? '✓' : '✗'}
    </span>
  );

  const crowd = asTable ? (
    <div className="gl-table" role="table">
      <div className="gl-tr gl-tr--head" role="row">
        {things.map((t) => (
          <span key={t} className="gl-th">
            <ThingPic thing={t} />
            {cardText(t)}
          </span>
        ))}
        <span className="gl-th">pintu</span>
      </div>
      {people.map((bag, i) => {
        const state = step.show ? want[i]! : answers[i]!;
        const text = state === null ? '?' : state ? 'buka' : 'tutup';
        const tone = state === null ? '' : state ? ' gl-door--open' : ' gl-door--shut';
        return (
          <div key={i} className={`gl-tr${flags(i)}`} role="row">
            {things.map((t) => (
              <span key={t} className={`gl-td${bag.includes(t) ? ' gl-td--yes' : ''}`} aria-label={bag.includes(t) ? 'bawa' : 'tidak'}>
                {bag.includes(t) ? '✓' : '✗'}
              </span>
            ))}
            {step.show ? (
              <span className={`gl-door${tone}`}>{text}</span>
            ) : (
              <button
                type="button"
                data-row={i}
                className={`gl-door gl-door--btn${tone}${blanks && state === null ? ' gl-slot--need' : ''}`}
                disabled={phase !== 'play'}
                onClick={() => flipRow(i)}
              >
                {text}
              </button>
            )}
          </div>
        );
      })}
    </div>
  ) : (
    <div className="gl-crowd" data-count={people.length}>
      {people.map((bag, i) => {
        const badge = step.show === 'log' ? want[i]! : seen[i];
        const on = step.kind === 'mark' && answers[i];
        return (
          <button
            key={i}
            type="button"
            data-person={i}
            className={`gl-visitor${on ? ' gl-visitor--on' : ''}${touchable ? ' gl-visitor--touch' : ''}${flags(i)}`}
            disabled={!touchable}
            aria-pressed={step.kind === 'mark' ? !!on : undefined}
            onClick={() => touchPerson(i)}
            aria-label={`Pengunjung membawa ${bag.map(cardText).join(', ') || 'tidak ada'}`}
          >
            <VisitorPic seed={i} sad={badge === false} />
            <span className="gl-bag">
              {bag.map((t) => (
                <ThingPic key={t} thing={t} />
              ))}
            </span>
            {badge !== null && badge !== undefined && mark(badge)}
          </button>
        );
      })}
    </div>
  );

  // ---------- Bagian bawah ----------
  const bottom = finding ? (
    <p className="gl-task">{GATE_LINES.find}</p>
  ) : active !== null && phase === 'play' ? (
    <div className="gl-cards">
      {options[active]!.map((card) => (
        <button
          key={card}
          type="button"
          data-card={card}
          className={
            'gl-card' +
            (card === 'dan' || card === 'atau' ? ' gl-card--join' : '') +
            (picks[active] === card ? ' gl-card--on' : '') +
            (hint >= 2 && look === active && near![active] === card ? ' gl-pulse' : '')
          }
          onClick={() => put(card)}
        >
          <CardPic card={card} />
          <span>
            {card.startsWith('!') && <b className="gl-not">BUKAN </b>}
            {cardText(card).replace('BUKAN ', '')}
          </span>
        </button>
      ))}
    </div>
  ) : phase === 'run' ? (
    <button
      type="button"
      className="gl-run gl-run--fast"
      onClick={() => {
        fast.current = !fast.current;
        setIsFast(fast.current);
      }}
    >
      {isFast ? 'Pelan' : 'Percepat'}
    </button>
  ) : (
    <button type="button" className="gl-run" onClick={run} disabled={phase === 'done'}>
      Buka pintu
    </button>
  );

  return (
    <div className="gl-wrap" data-phase={phase} data-kind={step.kind} data-gates={step.gates.length} data-table={asTable || undefined}>
      <div className="gl-bg" aria-hidden />
      <div className="gl-head">
        {challenge && <span className="gl-chip">Tantangan</span>}
        <p className="gl-prompt">{say}</p>
        <p className={`gl-note${note ? '' : ' gl-note--empty'}`} aria-live="polite">
          {note ?? ''}
        </p>
      </div>
      <div className="gl-stage" ref={stage}>
        <DoorScene walker={walker} />
      </div>
      {crowd}
      <div className="gl-rule" aria-label="Aturan pintu">
        <span className="gl-rule__title">Syarat pintu terbuka</span>
        {step.gates.map((g, i) => (
          <div key={i} className="gl-gate" data-lamp={lamps ? (lamps[i] ? 'on' : 'off') : undefined}>
            {two && (
              <span className="gl-gate__name">
                <i className="gl-lamp" aria-hidden />
                {i + 1}
              </span>
            )}
            {tile(g.a)}
            {g.op && tile(g.op)}
            {g.b && tile(g.b)}
          </div>
        ))}
      </div>
      <div className="gl-bottom">{bottom}</div>
    </div>
  );
}
