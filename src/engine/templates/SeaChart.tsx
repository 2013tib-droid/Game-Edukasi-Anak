import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import {
  SEA_LINES,
  deepFirst,
  diveFault,
  gapAnswer,
  keyText,
  num,
  pointFault,
  sail,
  same,
  solutions,
  valuesOf,
  type Pt,
  type SeaGrid,
  type SeaMark,
  type SeaStep,
  type SeaTask,
} from '@/engine/core/sea';
import { sfx, speak } from '@/engine/audio/sound';
import { buzz, sparkleAt } from '@/engine/ui/juice';
import {
  CraneArt,
  Depths,
  HookArt,
  LampArt,
  MarkArt,
  ReefArt,
  RULER,
  SeaMap,
  ShipArt,
  SubArt,
  fromXY,
  meterAt,
  toXY,
  unitOf,
  yOf,
} from '@/engine/ui/SeaArt';
import '@/engine/ui/sea-chart.css';

/**
 * KAPAL PENJELAJAH (`sea-chart`). Kontrak data & aturannya `core/sea.ts`.
 *
 * - `place`: tarik kapal (atau sentuh petanya), lalu "Buang jangkar". Letak
 *   kapal BARU tertulis di buku log sesudah itu, supaya jawabannya tidak bocor.
 * - `write` / `route`: isi titiknya lewat papan angka. Titik yang salah
 *   benar-benar ditandai bendera / dilayari kapal sampai kena karang.
 * - `dive`: tarik kapal selam atau kait derek; skalanya baru berangka penuh
 *   sesudah petunjuk (kecuali kait).
 * - Salah = SENYAP (`onWrong(true)`) + kalimat yang menyebut salahnya di mana.
 *   Kekecualian: kartu jarak (`gap`) → overlay biasa.
 * - P2 dihitung ulang tiap langkah (`misses` lokal): tingkat 1 = cara membaca
 *   (angka mendatar biru, tegak jingga; garis bantu), tingkat 2 = satu langkah
 *   (kolomnya menyala / tombol pertama berdenyut / satu kartu pudar).
 */

const SHOW_MS = 1700;
const PROOF_MS = 1300;

function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const px = ([x, y]: readonly [number, number]) => `translate(${x}px, ${y}px)`;

/** Letak jari di satuan gambar SVG. */
function svgPoint(svg: SVGSVGElement, e: { clientX: number; clientY: number }): [number, number] {
  const m = svg.getScreenCTM();
  if (!m) return [0, 0];
  return [(e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d];
}

function sparkleOn(el: Element | null) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 12);
}

export default function SeaChart({ level, onCorrect, onWrong, setRepeat, hint }: TemplateProps<'sea-chart'>) {
  const { steps, challenge } = level.data;
  const [ix, setIx] = useState(0);
  return (
    <StepPlay
      key={`${level.id}-${ix}`}
      step={steps[ix]!}
      first={ix === 0}
      say={ix === 0 ? level.narration : (steps[ix]!.say ?? level.narration)}
      hint={hint}
      setRepeat={setRepeat}
      onMiss={onWrong}
      onDone={() => (ix + 1 < steps.length ? setIx(ix + 1) : onCorrect())}
      top={
        (challenge || steps.length > 1) && (
          <div className="kp-top">
            {challenge && <span className="kp-chip">Tantangan</span>}
            {steps.length > 1 && (
              <span className="kp-pips" role="img" aria-label={`Langkah ${ix + 1} dari ${steps.length}`}>
                {steps.map((_, i) => (
                  <i key={i} className={i < ix ? 'kp-pip kp-pip--done' : i === ix ? 'kp-pip kp-pip--now' : 'kp-pip'} />
                ))}
              </span>
            )}
          </div>
        )
      }
    />
  );
}

interface StepProps {
  step: SeaStep;
  first: boolean;
  say: string;
  hint: 0 | 1 | 2;
  setRepeat: (fn: (() => void) | null) => void;
  onMiss: (silent?: boolean) => void;
  onDone: () => void;
  top: ReactNode;
}

type LineId = keyof typeof SEA_LINES;

/** Yang dipakai bersama semua jenis tugas. */
interface Play {
  hint: 0 | 1 | 2;
  /** Benar & selesai: layar tak menerima sentuhan lagi. */
  done: boolean;
  /** Akibat dari yang salah sedang diperlihatkan. */
  busy: boolean;
  miss: (line: LineId, ms?: number, back?: () => void) => void;
  missCard: () => void;
  win: (el: Element | null, ms?: number) => void;
  clearNote: () => void;
  later: (fn: () => void, ms: number) => void;
  setBusy: (b: boolean) => void;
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
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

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

  const play: Play = {
    hint,
    done,
    busy,
    later,
    setBusy,
    clearNote: () => setNote(null),
    miss: (line, ms = SHOW_MS, back) => {
      const text = SEA_LINES[line];
      setMisses((m) => m + 1);
      setNote(text);
      setBusy(true);
      onMiss(true);
      sfx('wrong');
      speak(text);
      later(() => {
        setBusy(false);
        back?.();
      }, ms);
    },
    missCard: () => {
      setMisses((m) => m + 1);
      onMiss();
    },
    win: (el, ms = PROOF_MS) => {
      setNote(null);
      setDone(true);
      sfx('correct');
      buzz();
      sparkleOn(el);
      later(onDone, ms);
    },
    layout: (stage, info, panel) => (
      <div className="kp-wrap" data-kind={step.task.kind} data-busy={busy || done ? '' : undefined}>
        <div className="kp-bg" aria-hidden />
        <div className="kp-head">
          {top}
          <p className={`kp-prompt${note ? ' kp-prompt--note' : ''}`} aria-live="polite">
            {note ?? say}
          </p>
        </div>
        <div className="kp-stage">{stage}</div>
        <div className="kp-info">{info}</div>
        <div className="kp-panel">{panel}</div>
      </div>
    ),
  };

  const t = step.task;
  switch (t.kind) {
    case 'place':
      return <Place t={t} p={play} />;
    case 'write':
      return <Write t={t} p={play} />;
    case 'route':
      return <Route t={t} p={play} />;
    case 'dive':
      return <Dive t={t} p={play} />;
    case 'order':
      return <Order t={t} p={play} />;
    case 'gap':
      return <Gap t={t} p={play} />;
  }
}

type Task<K extends SeaTask['kind']> = Extract<SeaTask, { kind: K }>;
interface TaskProps<K extends SeaTask['kind']> {
  t: Task<K>;
  p: Play;
}

/* ================= bagian bersama ================= */

/** Satu benda di peta. */
function At({ grid, at, k = 1, children, className, r }: { grid: SeaGrid; at: Pt; k?: number; children: ReactNode; className?: string; r?: RefObject<SVGGElement> }) {
  return (
    <g ref={r} className={className} style={{ transform: px(toXY(grid, at)) }}>
      <g transform={`scale(${k})`}>{children}</g>
    </g>
  );
}
const scaleOf = (grid: SeaGrid) => (grid === 'empat' ? 1 : 1.25);
const Marks = ({ grid, marks }: { grid: SeaGrid; marks: SeaMark[] }) => (
  <>
    {marks.map((m) => (
      <At key={`${m.id}${m.at}`} grid={grid} at={m.at} k={scaleOf(grid)}>
        <MarkArt id={m.id} />
      </At>
    ))}
  </>
);

/** "C4" / "(−3, 2)". Petunjuk 1 mewarnai angka mendatar & tegak seperti di peta. */
function PtText({ grid, at, tinted }: { grid: SeaGrid; at: Pt; tinted?: boolean }) {
  const [a, b] = [keyText(grid, 0, at[0]), keyText(grid, 1, at[1])];
  const c = (v: string): CSSProperties | undefined => (tinted ? { color: `var(--kp-${v})` } : undefined);
  return grid === 'petak' ? (
    <b>
      <span style={c('x')}>{a}</span>
      <span style={c('y')}>{b}</span>
    </b>
  ) : (
    <b>
      (<span style={c('x')}>{a}</span>, <span style={c('y')}>{b}</span>)
    </b>
  );
}

function Paper({ title, children, tone }: { title: string; children: ReactNode; tone?: 'log' | 'ok' | 'bad' }) {
  return (
    <div className={`kp-paper${tone ? ` kp-paper--${tone}` : ''}`}>
      <small>{title}</small>
      <span className="kp-paper__v">{children}</span>
    </div>
  );
}

/** Garis bantu cermin: dari benda tegak lurus ke garisnya, tembus ke seberang. */
function MirrorHelp({ t, hint }: { t: Task<'place'> | Task<'write'>; hint: number }) {
  const m = t.mirror!;
  const [x, y] = toXY('empat', m.from);
  const [ox, oy] = toXY('empat', [0, 0]);
  const end = toXY('empat', m.axis === 'tegak' ? [m.from[0] > 0 ? -4 : 4, m.from[1]] : [m.from[0], m.from[1] > 0 ? -4 : 4]);
  const mid: [number, number] = m.axis === 'tegak' ? [(x + ox) / 2, y] : [x, (y + oy) / 2];
  const d = Math.abs(m.axis === 'tegak' ? m.from[0] : m.from[1]);
  return (
    <g pointerEvents="none">
      <line x1={x} y1={y} x2={end[0]} y2={end[1]} className="kp-help" />
      {hint >= 2 && (
        <g transform={`translate(${mid[0]} ${mid[1]})`}>
          <circle r="16" fill="#fff8e6" stroke="#c9622b" strokeWidth="3" />
          <text y="8" fontSize="23" fontWeight="900" textAnchor="middle" fill="#c9622b">{d}</text>
        </g>
      )}
    </g>
  );
}

/** Petunjuk 1: titik sebuah benda ditulis di petanya, bukan di kotak baru (petanya jangan mengecil). */
function PtTag({ at }: { at: Pt }) {
  const [x, y] = toXY('empat', at);
  return (
    <text x={Math.max(101, Math.min(336, x))} y={y < 60 ? y + 42 : y - 22} className="kp-tag" textAnchor="middle" pointerEvents="none">
      (<tspan fill="var(--kp-x)">{num(at[0])}</tspan>, <tspan fill="var(--kp-y)">{num(at[1])}</tspan>)
    </text>
  );
}

/** Garis bantu dari sebuah titik ke angka mendatar (biru) dan tegak (jingga). */
function Cross({ grid, at }: { grid: SeaGrid; at: Pt }) {
  const [x, y] = toXY(grid, at);
  return (
    <g pointerEvents="none">
      <line x1={x} y1={y} x2={x} y2={358} className="kp-help" style={{ stroke: 'var(--kp-x)' }} />
      <line x1={x} y1={y} x2={42} y2={y} className="kp-help" style={{ stroke: 'var(--kp-y)' }} />
    </g>
  );
}

/* ---------- papan tulis: isian + papan angka ---------- */

type Vals = (number | null)[];

function useSlots(n: number, p: Play) {
  const [vals, setVals] = useState<Vals>(() => Array<number | null>(n).fill(null));
  const [active, setActive] = useState(0);
  return {
    vals,
    active,
    setActive,
    full: vals.every((v) => v !== null),
    points: () => Array.from({ length: n / 2 }, (_, i): Pt => [vals[i * 2]!, vals[i * 2 + 1]!]),
    put(v: number) {
      if (p.busy || p.done) return;
      sfx('tick');
      p.clearNote();
      const next = vals.map((o, i) => (i === active ? v : o));
      setVals(next);
      // Lompat ke isian kosong berikutnya; kalau sudah penuh, ke sebelahnya.
      const empty = next.findIndex((o, i) => i > active && o === null);
      setActive(empty >= 0 ? empty : Math.min(active + 1, n - 1));
    },
  };
}

function SlotRow({ grid, s, p, tinted, go, onGo, title }: {
  grid: SeaGrid;
  s: ReturnType<typeof useSlots>;
  p: Play;
  tinted: boolean;
  go: string;
  onGo: () => void;
  title: string;
}) {
  const box = (i: number) => (
    <button
      type="button"
      data-slot={i}
      className={`kp-slot${s.active === i && !p.done ? ' kp-slot--on' : ''}`}
      style={tinted ? { color: `var(--kp-${i % 2 ? 'y' : 'x'})`, borderColor: `var(--kp-${i % 2 ? 'y' : 'x'})` } : undefined}
      aria-label={i % 2 ? 'Isian tegak' : 'Isian mendatar'}
      onClick={() => !p.busy && !p.done && s.setActive(i)}
    >
      {s.vals[i] === null ? '' : keyText(grid, (i % 2) as 0 | 1, s.vals[i]!)}
    </button>
  );
  const pairs = s.vals.length / 2;
  return (
    <div className={`kp-write kp-write--${pairs}`}>
      <div className={`kp-log${p.done ? ' kp-log--ok' : ''}`} aria-label={title}>
        {Array.from({ length: pairs }, (_, i) => (
          <span key={i} className="kp-pair">
            {grid !== 'petak' && '('}
            {box(i * 2)}
            {grid !== 'petak' && ','}
            {box(i * 2 + 1)}
            {grid !== 'petak' && ')'}
          </span>
        ))}
      </div>
      <button type="button" className="kp-go" disabled={!s.full || p.busy || p.done} onClick={onGo}>
        {go}
      </button>
    </div>
  );
}

function Keys({ grid, axis, onKey, glow }: { grid: SeaGrid; axis: 0 | 1; onKey: (v: number) => void; glow?: number | null }) {
  const list = valuesOf(grid);
  return (
    <div className={`kp-keys kp-keys--${grid}`}>
      {list.map((v) => (
        <button key={v} type="button" data-key={v} className={`kp-key${glow === v ? ' kp-pulse' : ''}`} onClick={() => onKey(v)}>
          {keyText(grid, axis, v)}
        </button>
      ))}
    </div>
  );
}

/* ================= place ================= */

function Place({ t, p }: TaskProps<'place'>) {
  const [pos, setPos] = useState<Pt>(t.start);
  const [log, setLog] = useState<{ at: Pt; ok: boolean } | null>(null);
  const [moved, setMoved] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const ship = useRef<SVGGElement>(null);
  const ring = useRef<SVGGElement>(null);
  const drag = useRef(false);
  const near = useRef<Pt>(t.start);

  function follow(e: ReactPointerEvent) {
    if (!svg.current) return;
    const [x, y] = svgPoint(svg.current, e);
    near.current = fromXY(t.grid, x, y);
    const at = toXY(t.grid, near.current);
    // Langsung ke DOM, bukan state: tarikan jari tak boleh merender ulang peta.
    if (ship.current) ship.current.style.transform = px([Math.max(20, Math.min(380, x)), Math.max(20, Math.min(380, y))]);
    if (ring.current) ring.current.style.transform = px(at);
  }
  function down(e: ReactPointerEvent) {
    if (p.busy || p.done) return;
    drag.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    ship.current?.classList.add('kp-drag');
    follow(e);
    p.clearNote();
    setLog(null);
  }
  function up() {
    if (!drag.current) return;
    drag.current = false;
    ship.current?.classList.remove('kp-drag');
    if (ship.current) ship.current.style.transform = px(toXY(t.grid, near.current));
    sfx('tick');
    setPos(near.current);
    setMoved(true);
  }

  function anchor() {
    if (p.busy || p.done) return;
    const ok = same(pos, t.target);
    setLog({ at: pos, ok });
    if (ok) p.win(ship.current);
    else p.miss(pointFault(t, pos), 600);
  }

  const tinted = p.hint >= 1;
  const m = t.mirror;
  return p.layout(
    <div className="kp-touch" onPointerDown={down} onPointerMove={(e) => drag.current && follow(e)} onPointerUp={up} onPointerCancel={up}>
      <SeaMap grid={t.grid} svgRef={svg} tinted={tinted && !m} axis={m?.axis}>
        {p.hint >= 2 && !m && (
          <rect
            className="kp-band"
            x={toXY(t.grid, t.target)[0] - unitOf(t.grid) * (t.grid === 'petak' ? 0.5 : 0.36)}
            y="12"
            width={unitOf(t.grid) * (t.grid === 'petak' ? 1 : 0.72)}
            height="346"
          />
        )}
        {m && tinted && <MirrorHelp t={t} hint={p.hint} />}
        <Marks grid={t.grid} marks={t.marks} />
        <g ref={ring} style={{ transform: px(toXY(t.grid, pos)) }}>
          <circle r={t.grid === 'petak' ? 27 : 20} className="kp-ring" />
        </g>
        <At grid={t.grid} at={pos} k={scaleOf(t.grid)} r={ship} className="kp-ship">
          <ShipArt />
        </At>
        {p.done && m && (
          <At grid={t.grid} at={t.target} k={1.15} className="kp-pop">
            <MarkArt id={m.shows} />
          </At>
        )}
      </SeaMap>
    </div>,
    <>
      {!m && (
        <Paper title="Tujuan">
          <PtText grid={t.grid} at={t.target} tinted={tinted} />
        </Paper>
      )}
      <Paper title="Buku log" tone={log ? (log.ok ? 'ok' : 'bad') : 'log'}>
        {log ? <PtText grid={t.grid} at={log.at} tinted={tinted && !m} /> : <span className="kp-dots" aria-hidden>…</span>}
      </Paper>
    </>,
    <button type="button" className="kp-go kp-go--wide" disabled={!moved || p.busy || p.done} onClick={anchor}>
      Buang jangkar
    </button>,
  );
}

/* ================= write ================= */

function Write({ t, p }: TaskProps<'write'>) {
  const s = useSlots(2, p);
  const [flag, setFlag] = useState<{ at: Pt; ok: boolean } | null>(null);
  const flagRef = useRef<SVGGElement>(null);
  const seen = !t.shift && !t.mirror;

  function check() {
    if (p.busy || p.done || !s.full) return;
    const at = s.points()[0]!;
    const ok = same(at, t.target);
    setFlag({ at, ok });
    if (ok) {
      // Terkunci sejak sekarang: ketukan ganda tak boleh menang dua kali.
      p.setBusy(true);
      p.later(() => p.win(flagRef.current), 30);
    } else {
      p.miss(pointFault(t, at), 600);
      s.setActive(0);
    }
  }

  const tinted = p.hint >= 1;
  const m = t.mirror;
  const sh = t.shift;
  const bend: Pt | null = sh ? [sh.from[0] + sh.by[0], sh.from[1]] : null;
  return p.layout(
    <SeaMap grid={t.grid} tinted={tinted} axis={m?.axis}>
      {tinted && seen && <Cross grid={t.grid} at={t.target} />}
      {tinted && m && <MirrorHelp t={t} hint={p.hint} />}
      {tinted && sh && bend && (
        // Loncatan mendatar satu per satu: petak awal tidak ikut dihitung.
        <g pointerEvents="none" fontSize="24" fontWeight="900" textAnchor="middle">
          {Array.from({ length: Math.abs(sh.by[0]) }, (_, i) => {
            const [x, y] = toXY(t.grid, [sh.from[0] + Math.sign(sh.by[0]) * (i + 1), sh.from[1]]);
            return (
              <g key={i} transform={`translate(${x} ${y})`}>
                <circle r="17" fill="#fff8e6" stroke="var(--kp-x)" strokeWidth="3" />
                <text y="8" fill="var(--kp-x)">{i + 1}</text>
              </g>
            );
          })}
        </g>
      )}
      <Marks grid={t.grid} marks={t.marks} />
      {tinted && m && <PtTag at={m.from} />}
      {flag && (
        <At grid={t.grid} at={flag.at} k={scaleOf(t.grid)} r={flagRef} className="kp-pop">
          <MarkArt id={flag.ok && m ? m.shows : 'bendera'} />
        </At>
      )}
    </SeaMap>,
    null,
    <>
      <SlotRow grid={t.grid} s={s} p={p} tinted={tinted} go="Catat" title="Buku log" onGo={check} />
      <Keys
        grid={t.grid}
        axis={(s.active % 2) as 0 | 1}
        onKey={(v) => {
          setFlag(null);
          s.put(v);
        }}
        glow={p.hint >= 2 && s.active === 0 && !p.done ? t.target[0] : null}
      />
    </>,
  );
}

/* ================= route ================= */

function Route({ t, p }: TaskProps<'route'>) {
  const s = useSlots(t.turns * 2, p);
  const [ship, setShip] = useState<{ at: Pt; ms: number }>({ at: t.start, ms: 0 });
  const [trail, setTrail] = useState<Pt[]>([]);
  const [flags, setFlags] = useState<Pt[]>([]);
  const [crash, setCrash] = useState<Pt | null>(null);
  const shipRef = useRef<SVGGElement>(null);
  const answer = useMemo(() => solutions(t)[0]!, [t]);

  function go() {
    if (p.busy || p.done || !s.full) return;
    const turns = s.points();
    const { path, fault } = sail(t, turns);
    p.clearNote();
    p.setBusy(true);
    setFlags(turns);
    setTrail([t.start]);
    let at = 120;
    path.slice(1).forEach((to, i) => {
      const from = path[i]!;
      const ms = 240 + (Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1])) * 130;
      p.later(() => {
        setShip({ at: to, ms });
        setTrail(path.slice(0, i + 2));
      }, at);
      at += ms + 60;
    });
    p.later(() => {
      if (!fault) {
        p.win(shipRef.current);
        return;
      }
      if (fault === 'reef') setCrash(path[path.length - 1]!);
      p.miss(fault, SHOW_MS, () => {
        setShip({ at: t.start, ms: 350 });
        setTrail([]);
        setCrash(null);
        s.setActive(0);
      });
    }, at);
  }

  const tinted = p.hint >= 1;
  return p.layout(
    <SeaMap grid="empat" tinted={tinted}>
      {t.reefs.map((r) => (
        <At key={String(r)} grid="empat" at={r}>
          <ReefArt />
        </At>
      ))}
      {trail.length > 1 && <polyline className="kp-trail" points={trail.map((q) => toXY('empat', q).join(',')).join(' ')} />}
      <At grid="empat" at={t.goal}>
        <MarkArt id="peti" />
      </At>
      {flags.map((f, i) => (
        <At key={i} grid="empat" at={f} k={0.9}>
          <MarkArt id="bendera" />
        </At>
      ))}
      <g ref={shipRef} style={{ transform: px(toXY('empat', ship.at)), transition: `transform ${ship.ms}ms ease-in-out` }}>
        <g className={crash ? 'kp-shake' : undefined}>
          <ShipArt />
        </g>
      </g>
      {tinted && !p.busy && !p.done && (
        <>
          <PtTag at={t.start} />
          <PtTag at={t.goal} />
        </>
      )}
    </SeaMap>,
    null,
    <>
      <SlotRow grid="empat" s={s} p={p} tinted={tinted} go="Berlayar" title="Titik belok" onGo={go} />
      <Keys
        grid="empat"
        axis={(s.active % 2) as 0 | 1}
        onKey={(v) => {
          setFlags([]);
          s.put(v);
        }}
        glow={p.hint >= 2 && s.active === 0 && !p.done && !p.busy ? answer[0]![0] : null}
      />
    </>,
  );
}

/* ================= dive ================= */

const MID = 215;

function Dive({ t, p }: TaskProps<'dive'>) {
  const [pos, setPos] = useState(t.start);
  const [log, setLog] = useState<{ at: number; ok: boolean } | null>(null);
  const [moved, setMoved] = useState(false);
  const [lift, setLift] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const tool = useRef<SVGGElement>(null);
  const rope = useRef<SVGLineElement>(null);
  const drag = useRef<number | null>(null);
  const near = useRef(t.start);
  const max = t.tool === 'selam' ? 0 : 30;

  const draw = (y: number) => {
    if (tool.current) tool.current.style.transform = px([0, y]);
    rope.current?.setAttribute('y2', String(y - 16));
  };
  function follow(e: ReactPointerEvent) {
    if (!svg.current || drag.current === null) return;
    const y = Math.max(yOf(max), Math.min(yOf(-60), svgPoint(svg.current, e)[1] - drag.current));
    near.current = meterAt(y, max);
    draw(yOf(near.current));
  }
  function down(e: ReactPointerEvent) {
    if (p.busy || p.done || !svg.current) return;
    const y = svgPoint(svg.current, e)[1];
    // Dipegang di alatnya = ditarik dari situ; disentuh di tempat lain = ke sana.
    const off = y - yOf(pos);
    drag.current = Math.abs(off) < 34 ? off : 0;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    p.clearNote();
    setLog(null);
    follow(e);
  }
  function up() {
    if (drag.current === null) return;
    drag.current = null;
    sfx('tick');
    setPos(near.current);
    setMoved(true);
  }
  function stop() {
    if (p.busy || p.done) return;
    const ok = pos === t.target;
    setLog({ at: pos, ok });
    if (ok) {
      p.win(tool.current, t.chest ? 2300 : PROOF_MS);
      if (t.chest) p.later(() => setLift(true), 700);
    } else p.miss(diveFault(t, pos), 600);
  }

  const y = yOf(lift ? 30 : pos);
  const down_ = (t.by ?? 0) < 0;
  return p.layout(
    <div className="kp-touch" onPointerDown={down} onPointerMove={follow} onPointerUp={up} onPointerCancel={up}>
      <Depths svgRef={svg} labels={t.tool === 'kait' || p.hint >= 1 ? 'all' : 'few'}>
        {t.tool === 'kait' && (
          <>
            <CraneArt />
            <line ref={rope} x1={MID} x2={MID} y1="14" y2={y - 16} stroke="#26373d" strokeWidth="4" className={lift ? 'kp-lift' : undefined} />
          </>
        )}
        {p.hint >= 2 && !p.done && (
          // Sampai nol dulu: separuh perjalanan yang melewati permukaan laut.
          <g pointerEvents="none">
            <line x1={RULER + 34} x2={RULER + 34} y1={yOf(t.start)} y2={yOf(t.by ? 0 : t.target)} className="kp-help" />
            <circle cx={RULER + 34} cy={yOf(t.by ? 0 : t.target)} r="8" fill="#c9622b" />
            <text x={RULER + 46} y={(yOf(t.start) + yOf(t.by ? 0 : t.target)) / 2 + 9} className="kp-help-n">
              {Math.abs(t.by ? t.start : t.target)}
            </text>
          </g>
        )}
        <g ref={tool} className={lift ? 'kp-lift' : undefined} style={{ transform: px([0, y]) }}>
          <line x1={RULER} x2={MID - 12} y1="0" y2="0" className="kp-pointer" />
          <g transform={`translate(${MID} 0)`}>
            {t.tool === 'selam' ? <SubArt /> : <HookArt />}
            {p.done && t.chest && (
              <g className="kp-pop" style={{ transform: 'translate(0px, 30px)' }}>
                <g transform="scale(1.5)">
                  <MarkArt id="peti" />
                </g>
              </g>
            )}
          </g>
        </g>
      </Depths>
    </div>,
    <>
      <Paper title={t.by ? 'Kait' : 'Tujuan'}>
        <b>
          {num(t.by ? t.start : t.target)} m
          {t.by && (
            <i className="kp-by">
              {down_ ? '↓' : '↑'} {Math.abs(t.by)} m
            </i>
          )}
        </b>
      </Paper>
      <Paper title="Buku log" tone={log ? (log.ok ? 'ok' : 'bad') : 'log'}>
        {log ? <b>{num(log.at)} m</b> : <span className="kp-dots" aria-hidden>…</span>}
      </Paper>
    </>,
    <button type="button" className="kp-go kp-go--wide" disabled={!moved || p.busy || p.done} onClick={stop}>
      Berhenti di sini
    </button>,
  );
}

/* ================= order ================= */

/** Tanda kedalaman yang jatuh ke letak sebenarnya. */
function Tag({ m, x, bad }: { m: number; x: number; bad?: boolean }) {
  return (
    <g className="kp-drop" style={{ transform: px([x, yOf(m)]) }}>
      <line x1={RULER - x} x2="-30" y1="0" y2="0" className="kp-pointer" />
      <rect x="-36" y="-18" width="72" height="36" rx="10" fill={bad ? '#ffe1cf' : '#fff8e6'} stroke={bad ? '#c9622b' : '#24566a'} strokeWidth="4" />
      <text y="9" fontSize="25" fontWeight="900" textAnchor="middle" fill="#26373d">{num(m)}</text>
    </g>
  );
}

function Order({ t, p }: TaskProps<'order'>) {
  const cards = useMemo(() => shuffle(t.levels), [t]);
  const [picks, setPicks] = useState<number[]>([]);
  const [tags, setTags] = useState<{ m: number; bad: boolean }[]>([]);
  const right = deepFirst(t.levels);
  const stage = useRef<HTMLDivElement>(null);

  const free = !p.busy && !p.done;
  function add(m: number) {
    if (!free || picks.includes(m)) return;
    sfx('tick');
    p.clearNote();
    setTags([]);
    setPicks([...picks, m]);
  }
  function check() {
    if (!free) return;
    const at = picks.findIndex((m, i) => m !== right[i]);
    if (at < 0) {
      setTags(picks.map((m) => ({ m, bad: false })));
      p.win(stage.current, 1700);
      return;
    }
    // Berhenti di kesalahan pertama; yang sudah benar tetap terpasang.
    setTags(picks.slice(0, at + 1).map((m, i) => ({ m, bad: i === at })));
    p.miss('order', SHOW_MS, () => setPicks(picks.slice(0, at)));
  }

  const next = right[picks.length];
  return p.layout(
    <div ref={stage} className="kp-touch">
      <Depths labels={p.hint >= 1 || p.done ? 'all' : 'zero'}>
        {tags.map((g, i) => (
          <Tag key={g.m} m={g.m} x={140 + i * 86} bad={g.bad} />
        ))}
      </Depths>
    </div>,
    <div className="kp-order">
      <div className="kp-order__row">
        {[0, 1, 2].map((i) => (
          <button
            key={i}
            type="button"
            data-slot={i}
            className={`kp-slot kp-slot--m${i === picks.length && !p.done ? ' kp-slot--on' : ''}`}
            aria-label={`Urutan ${i + 1}`}
            onClick={() => {
              if (!free || picks[i] === undefined) return;
              sfx('tap');
              p.clearNote();
              setTags([]);
              setPicks(picks.filter((_, k) => k !== i));
            }}
          >
            {picks[i] === undefined ? '' : `${num(picks[i]!)} m`}
          </button>
        ))}
      </div>
      <div className="kp-order__ends">
        <span>paling dalam</span>
        <span aria-hidden>→</span>
        <span>paling atas</span>
      </div>
    </div>,
    <>
      <div className="kp-cards">
        {cards.map((m) => (
          <button
            key={m}
            type="button"
            data-m={m}
            className={`kp-card${picks.includes(m) ? ' kp-card--used' : ''}${p.hint >= 2 && m === next && free ? ' kp-pulse' : ''}`}
            onClick={() => add(m)}
          >
            {num(m)} m
          </button>
        ))}
      </div>
      <button type="button" className="kp-go kp-go--wide" disabled={picks.length < 3 || !free} onClick={check}>
        Periksa
      </button>
    </>,
  );
}

/* ================= gap ================= */

function Gap({ t, p }: TaskProps<'gap'>) {
  const right = gapAnswer(t);
  const cards = useMemo(() => shuffle(t.choices), [t]);
  const [bad, setBad] = useState<number | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const out = p.hint >= 2 ? cards.find((c) => c !== right) : undefined;
  const span = (a: number, b: number, n: number) => (
    <g pointerEvents="none">
      <line x1="170" x2="170" y1={yOf(a)} y2={yOf(b)} className="kp-help" />
      <text x="158" y={(yOf(a) + yOf(b)) / 2 + 9} className="kp-help-n" textAnchor="end">{n}</text>
    </g>
  );

  function pick(c: number) {
    if (p.busy || p.done || c === out) return;
    if (c === right) {
      p.win(stage.current);
      return;
    }
    setBad(c);
    p.later(() => setBad(null), 500);
    p.missCard();
  }

  return p.layout(
    <div ref={stage} className="kp-touch">
      <Depths labels="all">
        <path d={`M${MID} ${yOf(0)} V14`} stroke="#26373d" strokeWidth="9" />
        <path d={`M${MID} ${yOf(0)} V14`} stroke="#fffaf0" strokeWidth="4" />
        <path d={`M${MID - 36} ${yOf(0) - 3} H${MID + 60} L${MID + 48} ${yOf(0) + 15} H${MID - 24} Z`} fill="#c8452f" stroke="#26373d" strokeWidth="3" strokeLinejoin="round" />
        <path d={`M${MID + 6} ${yOf(t.bottom) + 26} Q${MID + 40} ${yOf(t.bottom) + 16} ${MID + 130} ${yOf(t.bottom) + 24} L400 ${yOf(t.bottom) + 34} V400 H${MID + 30} Z`} fill="#8d7f68" clipPath="url(#kp-inner)" />
        <line x1={RULER} x2={MID - 8} y1={yOf(t.top)} y2={yOf(t.top)} className="kp-pointer" />
        <line x1={RULER} x2={MID + 40} y1={yOf(t.bottom)} y2={yOf(t.bottom)} className="kp-pointer" />
        <g transform={`translate(${MID} ${yOf(t.top)})`}>
          <LampArt />
        </g>
        <g transform={`translate(${MID + 70} ${yOf(t.bottom)}) scale(1.6)`}>
          <MarkArt id="peti" />
        </g>
        {(p.hint >= 1 || p.done) && span(t.top, 0, t.top)}
        {(p.hint >= 2 || p.done) && span(0, t.bottom, -t.bottom)}
      </Depths>
    </div>,
    null,
    <div className="kp-cards">
      {cards.map((c) => (
        <button
          key={c}
          type="button"
          data-m={c}
          className={`kp-card${c === out ? ' kp-card--out' : ''}${c === bad ? ' kp-shake' : ''}${p.done && c === right ? ' kp-card--ok' : ''}`}
          onClick={() => pick(c)}
        >
          {c} m
        </button>
      ))}
    </div>,
  );
}
