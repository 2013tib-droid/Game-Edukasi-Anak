import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import {
  CUBE_ASK,
  CUBE_LINES,
  MAX_H,
  OPEN_PAIR,
  ROWS,
  answers,
  area,
  close,
  emptyLike,
  firstWrong,
  matchFault,
  numberFault,
  openFlaps,
  opposite,
  outline,
  pieces,
  raiseFault,
  sameCells,
  sides,
  viewCells,
  viewFault,
  type CubeFault,
  type CubeStep,
  type CubeTask,
  type CutWay,
  type Plan,
  type Side,
} from '@/engine/core/cubes';
import { sfx, speak } from '@/engine/audio/sound';
import { buzz, sparkleAt } from '@/engine/ui/juice';
import {
  CutIcon,
  DEG,
  HOME,
  HOME_LEFT,
  LOOK,
  Stage3D,
  TONE,
  fillScene,
  lookAt,
  lotScene,
  netScene,
  solidScene,
  wingScene,
  type Cam,
  type StageHandle,
} from '@/engine/ui/CubeArt';
import '@/engine/ui/cube-city.css';

/**
 * KOTA KUBUS (`cube-city`). Kontrak data & aturannya `core/cubes.ts`, panggung
 * 3D-nya `ui/CubeArt.tsx`.
 *
 * - Membangun: sentuh petak tanah (atau gedungnya) untuk menumpuk / mengambil
 *   satu kubus. Geser jari = memutar gedung.
 * - Salah = SENYAP (`onWrong(true)`) + akibatnya diperlihatkan: gedung dilihat
 *   dari sisi yang belum cocok, jaring-jaringnya benar-benar melipat dan bolong.
 * - Tampak yang benar dibuktikan: kameranya turun sampai gedungnya jadi gambar
 *   yang baru diwarnai anak.
 * - P2 dihitung ulang tiap langkah (`misses` lokal): tingkat 1 = cara melihat
 *   (warna per lantai, gedung dibuka / dipotong), tingkat 2 = satu langkah.
 */

const SHOW_MS = 1700;
const PROOF_MS = 1300;
const SIDES: Side[] = ['depan', 'samping', 'atas'];
const SIDE_TITLE: Record<Side, string> = { depan: 'Depan', samping: 'Samping', atas: 'Atas' };
const COLORS = [TONE.biru, TONE.jingga, TONE.hijau];

export default function CubeCity({ level, onCorrect, onWrong, setRepeat, hint }: TemplateProps<'cube-city'>) {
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
        <div className="kk-top">
          {challenge && <span className="kk-chip">Tantangan</span>}
          <span className="kk-pips" role="img" aria-label={`Langkah ${ix + 1} dari ${steps.length}`}>
            {steps.map((_, i) => (
              <i key={i} className={i < ix ? 'kk-pip kk-pip--done' : i === ix ? 'kk-pip kk-pip--now' : 'kk-pip'} />
            ))}
          </span>
        </div>
      }
    />
  );
}

interface StepProps {
  step: CubeStep;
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
  /** Benar & selesai: layar tak menerima sentuhan lagi. */
  done: boolean;
  /** Akibat dari yang salah sedang diperlihatkan. */
  busy: boolean;
  /** Boleh disentuh. */
  free: boolean;
  miss: (line: CubeFault, ms?: number, back?: () => void) => void;
  win: (ms?: number) => void;
  /** Paruh kedua langkah: kalimat barunya menggantikan soalnya. */
  ask: (text: string) => void;
  clearNote: () => void;
  later: (fn: () => void, ms: number) => void;
  setBusy: (b: boolean) => void;
  stage: RefObject<StageHandle>;
  layout: (stage: ReactNode, info: ReactNode, panel: ReactNode) => ReactNode;
}

function StepPlay({ step, first, say, hint: levelHint, setRepeat, onMiss, onDone, top }: StepProps) {
  const [line, setLine] = useState(say);
  const [note, setNote] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const hint = Math.min(levelHint, misses >= 3 ? 2 : misses >= 2 ? 1 : 0) as 0 | 1 | 2;
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<StageHandle>(null);

  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  // Kalimat pertama di level sudah dibacakan shell.
  const spoken = useRef(first ? say : '');
  useEffect(() => {
    if (spoken.current !== line) {
      spoken.current = line;
      speak(line);
    }
    setRepeat(() => speak(line));
    return () => setRepeat(null);
  }, [line, setRepeat]);

  const play: Play = {
    hint,
    done,
    busy,
    free: !done && !busy,
    later,
    setBusy,
    stage,
    clearNote: () => setNote(null),
    ask: (text) => {
      setNote(null);
      setLine(text);
    },
    miss: (id, ms = SHOW_MS, back) => {
      const text = CUBE_LINES[id];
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
    win: (ms = PROOF_MS) => {
      setNote(null);
      setDone(true);
      sfx('correct');
      buzz();
      const r = box.current?.getBoundingClientRect();
      if (r) sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 12);
      later(onDone, ms);
    },
    layout: (view, info, panel) => (
      <div className="kk-wrap" data-kind={step.task.kind} data-busy={busy || done ? '' : undefined}>
        <div className="kk-bg" aria-hidden />
        <div className="kk-head">
          {top}
          <p className={`kk-prompt${note ? ' kk-prompt--note' : ''}`} aria-live="polite">
            {note ?? line}
          </p>
        </div>
        <div className="kk-stage" ref={box}>
          {view}
        </div>
        <div className="kk-info">{info}</div>
        <div className="kk-panel">{panel}</div>
      </div>
    ),
  };

  const t = step.task;
  switch (t.kind) {
    case 'count':
      return <Count t={t} p={play} />;
    case 'raise':
    case 'match':
      return <Build t={t} p={play} />;
    case 'view':
      return <Views t={t} p={play} />;
    case 'fill':
    case 'box':
      return <Volume t={t} p={play} />;
    case 'cut':
    case 'joint':
      return <Wings t={t} p={play} />;
    case 'net':
      return <Net t={t} p={play} />;
    case 'open':
    case 'coat':
      return <Coat t={t} p={play} />;
    case 'skin':
      return <Skin t={t} p={play} />;
  }
}

type Task<K extends CubeTask['kind']> = Extract<CubeTask, { kind: K }>;
interface TaskProps<K extends CubeTask['kind']> {
  t: Task<K>;
  p: Play;
}

/* ================= bagian bersama ================= */

function TurnButton({ p }: { p: Play }) {
  return (
    <button
      type="button"
      className="kk-tool kk-turn"
      aria-label="Putar gedung"
      onClick={() => {
        sfx('tick');
        p.stage.current?.turn();
      }}
    >
      <svg viewBox="0 0 40 40" aria-hidden>
        <path d="M7 21 C7 13 13 9 20 9 S33 13 33 20 S27 30 21 30" fill="none" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" />
        <path d="M24 22.5 L15 30 L24 37.5 Z" fill="currentColor" />
      </svg>
    </button>
  );
}

/** Kertas berpetak: denah (angka) atau tampak (petak berwarna). */
function Sheet({ title, cells, tone, foot, mark, note, onCell, glow }: {
  title?: string;
  cells: (number | boolean)[][];
  tone?: 'ok' | 'bad';
  /** Tepi bawahnya = sisi depan gedung. */
  foot?: boolean;
  mark?: [number, number] | null;
  note?: string;
  onCell?: (r: number, c: number) => void;
  glow?: (r: number, c: number) => boolean;
}) {
  return (
    <div className={`kk-sheet${tone ? ` kk-sheet--${tone}` : ''}${onCell ? ' kk-sheet--edit' : ''}`}>
      {(title || note) && <small>{note ? <b>{note}</b> : title}</small>}
      <div className="kk-grid" style={{ '--cols': cells[0]!.length } as CSSProperties}>
        {cells.flatMap((row, r) =>
          row.map((v, c) => {
            const cls = `kk-cell${typeof v === 'number' ? ' kk-cell--n' : v ? ' kk-cell--on' : ''}${mark && mark[0] === r && mark[1] === c ? ' kk-cell--mark' : ''}${glow?.(r, c) ? ' kk-cell--glow' : ''}`;
            const body = typeof v === 'number' ? v : null;
            return onCell ? (
              <button key={`${r},${c}`} type="button" data-cell={`${r},${c}`} className={cls} aria-pressed={!!v} aria-label={`Petak ${c + 1}, ${r + 1}`} onClick={() => onCell(r, c)} />
            ) : (
              <span key={`${r},${c}`} className={cls}>
                {body}
              </span>
            );
          }),
        )}
      </div>
      {foot && <em>DEPAN</em>}
    </div>
  );
}

/* ---------- isian & papan angka ---------- */

function useNumbers(n: number) {
  const [vals, setVals] = useState<string[]>(() => Array<string>(n).fill(''));
  const [active, setActive] = useState(0);
  const [bad, setBad] = useState<number | null>(null);
  const [ok, setOk] = useState(0);
  // Sesudah diperiksa / dipilih, angka berikutnya menggantikan isi lamanya.
  const fresh = useRef(true);
  return { vals, active, bad, ok, setVals, setActive, setBad, setOk, fresh, full: vals.every((v) => v !== '') };
}
type Numbers = ReturnType<typeof useNumbers>;

function NumPad({ t, way, p, s, unit, colors, onRight }: {
  t: CubeTask;
  way?: CutWay;
  p: Play;
  s: Numbers;
  unit: string;
  /** Warna tiap kotak isian; undefined = kotak jawaban akhir. */
  colors?: string[];
  onRight: () => void;
}) {
  const right = answers(t, way);
  const last = right.length - 1;
  function pick(i: number) {
    if (!p.free) return;
    s.setActive(i);
    s.fresh.current = true;
  }
  function put(d: string) {
    if (!p.free) return;
    sfx('tick');
    p.clearNote();
    s.setBad(null);
    const old = s.fresh.current ? '' : s.vals[s.active]!;
    s.fresh.current = false;
    if (old.length >= 3) return;
    const next = old === '0' ? d : old + d;
    s.setVals(s.vals.map((v, i) => (i === s.active ? next : v)));
  }
  function wipe() {
    if (!p.free) return;
    sfx('tick');
    p.clearNote();
    s.setBad(null);
    s.fresh.current = false;
    s.setVals(s.vals.map((v, i) => (i === s.active ? v.slice(0, -1) : v)));
  }
  function check() {
    if (!p.free) return;
    // Kotak yang masih kosong dulu: "Cek" memindahkan anak ke sana.
    const at = s.vals.findIndex((v, i) => v === '' || Number(v) !== right[i]);
    if (at < 0) {
      s.setOk(right.length);
      p.setBusy(true);
      p.later(onRight, 30);
      return;
    }
    s.setOk(at);
    s.setActive(at);
    s.fresh.current = true;
    if (s.vals[at] === '') {
      sfx('tap');
      return;
    }
    s.setBad(at);
    p.miss(numberFault(t, at, Number(s.vals[at])), 700);
  }
  const filled = s.vals[s.active] !== '';
  return (
    <>
      <div className={`kk-write kk-write--${right.length}`}>
        {right.map((_, i) => (
          <span key={i} className="kk-item">
            {i > 0 && i < last && right.length === 3 && <i>+</i>}
            {i === last && right.length > 1 && <i>{right.length === 3 ? '=' : '→'}</i>}
            <button
              type="button"
              data-slot={i}
              className={`kk-slot${s.active === i && !p.done ? ' kk-slot--on' : ''}${s.bad === i ? ' kk-slot--bad' : ''}${i < s.ok ? ' kk-slot--ok' : ''}`}
              style={colors && i < last ? { borderColor: colors[i], boxShadow: `inset 0 -8px 0 ${colors[i]}` } : undefined}
              aria-label={i === last ? 'Jawaban' : `Isian ${i + 1}`}
              onClick={() => pick(i)}
            >
              {s.vals[i]}
            </button>
          </span>
        ))}
        <span className="kk-unit">{unit}</span>
      </div>
      <div className="kk-keys">
        {['1', '2', '3', '4', '5'].map((d) => (
          <button key={d} type="button" data-key={d} className="kk-key" onClick={() => put(d)}>
            {d}
          </button>
        ))}
        <button type="button" data-key="del" className="kk-key kk-key--del" aria-label="Hapus" onClick={wipe}>
          ⌫
        </button>
        {['6', '7', '8', '9', '0'].map((d) => (
          <button key={d} type="button" data-key={d} className="kk-key" onClick={() => put(d)}>
            {d}
          </button>
        ))}
        <button type="button" data-key="ok" className="kk-key kk-key--ok" disabled={!filled || !p.free} onClick={check}>
          Cek
        </button>
      </div>
    </>
  );
}

const Chip = ({ children }: { children: ReactNode }) => <span className="kk-tip">{children}</span>;

/* ================= count ================= */

function Count({ t, p }: TaskProps<'count'>) {
  const s = useNumbers(1);
  return p.layout(
    <>
      <Stage3D ref={p.stage} spin label="Gedung kubus" scene={() => lotScene(t.plan, { layers: p.hint >= 1 || p.done, heights: p.hint >= 2 || p.done })} />
      <TurnButton p={p} />
    </>,
    null,
    <NumPad t={t} p={p} s={s} unit={t.m3 ? 'm³' : 'kubus'} onRight={() => p.win()} />,
  );
}

/* ================= raise & match ================= */

function Build({ t, p }: { t: Task<'raise'> | Task<'match'>; p: Play }) {
  const [built, setBuilt] = useState<Plan>(() => emptyLike(t.plan));
  const [take, setTake] = useState(false);
  const [bad, setBad] = useState<Side | null>(null);
  const raise = t.kind === 'raise';
  const wrong = raise && p.hint >= 2 && !p.done ? firstWrong(t.plan, built) : null;

  function tap(id: string) {
    if (!p.free) return;
    const [r, c] = id.split(',').map(Number) as [number, number];
    const h = built[r]![c]!;
    const next = Math.max(0, Math.min(MAX_H, h + (take ? -1 : 1)));
    p.clearNote();
    if (next === h) {
      sfx('tap');
      return;
    }
    sfx('tick');
    setBuilt(built.map((row, i) => row.map((v, j) => (i === r && j === c ? next : v))));
  }
  function check() {
    if (!p.free) return;
    if (t.kind === 'raise') {
      const fault = raiseFault(t.plan, built);
      if (!fault) {
        p.win();
        return;
      }
      // Dilihat dari depan-atas: arahnya sama dengan denahnya.
      p.stage.current?.look({ yaw: 0, pitch: 42 * DEG });
      p.miss(fault, SHOW_MS);
      return;
    }
    const side = matchFault(t.plan, built);
    if (!side) {
      p.win();
      return;
    }
    setBad(side);
    p.stage.current?.look(LOOK[side]);
    p.miss(side, 2300, () => {
      setBad(null);
      p.stage.current?.look(HOME);
    });
  }

  const blank = built.every((row) => row.every((h) => !h));
  const foot = (r: number, c: number) => t.plan[r]![c]! > 0;
  return p.layout(
    <>
      <Stage3D
        ref={p.stage}
        spin
        label="Tanah kosong, sentuh untuk menumpuk kubus"
        onTap={tap}
        scene={() =>
          lotScene(built, {
            touch: true,
            sides: !raise,
            heights: p.hint >= 1 && raise && !p.done,
            mark: wrong ? (r, c) => r === wrong[0] && c === wrong[1] : !raise && p.hint >= 2 && !p.done ? foot : undefined,
          })
        }
      />
      <TurnButton p={p} />
    </>,
    t.kind === 'raise' ? (
      <Sheet cells={t.plan} foot mark={wrong} />
    ) : (
      SIDES.map((side) => {
        const want = viewCells(t.plan, side, MAX_H);
        const same = sameCells(want, viewCells(built, side, MAX_H));
        return <Sheet key={side} title={SIDE_TITLE[side]} cells={want} tone={bad === side ? 'bad' : p.done || (p.hint >= 1 && same) ? 'ok' : undefined} />;
      })
    ),
    <div className="kk-tools">
      <div className="kk-switch" role="group" aria-label="Alat">
        {[false, true].map((v) => (
          <button
            key={String(v)}
            type="button"
            data-tool={v ? 'take' : 'add'}
            className={`kk-tool${take === v ? ' kk-tool--on' : ''}`}
            aria-pressed={take === v}
            aria-label={v ? 'Ambil kubus' : 'Tambah kubus'}
            onClick={() => {
              sfx('tap');
              setTake(v);
            }}
          >
            {v ? '−' : '+'}
          </button>
        ))}
      </div>
      <button type="button" className="kk-go" disabled={blank || !p.free} onClick={check}>
        Periksa
      </button>
    </div>,
  );
}

/* ================= view ================= */

function Views({ t, p }: TaskProps<'view'>) {
  const want = useMemo(() => viewCells(t.plan, t.side), [t]);
  const [paint, setPaint] = useState(() => want.map((row) => row.map(() => false)));
  const flatSide = t.side === 'atas' ? null : t.side;
  // Petunjuk 1: kamera pindah ke sisi yang ditanya, tapi masih agak dari atas.
  const { stage } = p;
  useEffect(() => {
    if (p.hint >= 1) stage.current?.look({ yaw: LOOK[t.side].yaw, pitch: (t.side === 'atas' ? 64 : 24) * DEG });
  }, [p.hint, t.side, stage]);

  function toggle(r: number, c: number) {
    if (!p.free) return;
    sfx('tick');
    p.clearNote();
    setPaint(paint.map((row, i) => row.map((v, j) => (i === r && j === c ? !v : v))));
  }
  function check() {
    if (!p.free) return;
    const fault = viewFault(t.plan, t.side, paint);
    if (fault) {
      p.miss(fault, 700);
      return;
    }
    // Buktinya: gedungnya sendiri berubah jadi gambar itu.
    stage.current?.look(LOOK[t.side], 900);
    p.win(2100);
  }

  const first = flatSide ? outline(t.plan, flatSide)[0]! : 0;
  return p.layout(
    <>
      <Stage3D ref={stage} spin label="Gedung kubus" scene={() => lotScene(t.plan, { sides: true, facing: flatSide ?? 'depan' })} />
      <TurnButton p={p} />
    </>,
    null,
    <div className="kk-paint">
      <Sheet
        cells={paint}
        foot={t.side === 'atas'}
        tone={p.done ? 'ok' : undefined}
        onCell={toggle}
        glow={p.hint >= 2 && !p.done ? (r, c) => (flatSide ? c === 0 && r === ROWS - first : want[r]![c]! && r === want.length - 1) : undefined}
      />
      <button type="button" className="kk-go" disabled={!p.free || paint.every((row) => row.every((v) => !v))} onClick={check}>
        Periksa
      </button>
    </div>,
  );
}

/* ================= fill & box ================= */

function Volume({ t, p }: { t: Task<'fill'> | Task<'box'>; p: Play }) {
  const [w, l, h] = t.box;
  const total = l * h;
  const [rows, setRows] = useState(0);
  const s = useNumbers(1);
  const filling = t.kind === 'fill' && rows < total;

  function pour(n: number) {
    if (!p.free) return;
    sfx('tick');
    const next = Math.min(total, rows + n);
    setRows(next);
    if (next === total) p.later(() => p.ask(CUBE_ASK.fill), 350);
  }
  const showFloor = t.kind === 'box' && p.hint >= 1 && !p.done;
  return p.layout(
    <Stage3D
      ref={p.stage}
      label="Gedung berbentuk balok"
      scene={() =>
        t.kind === 'fill' ? fillScene(t.box, rows, p.hint >= 1 || p.done) : p.done ? fillScene(t.box, total, true) : showFloor ? fillScene(t.box, l, true) : solidScene(t.box)
      }
    />,
    p.hint >= 2 && !p.done && <Chip>1 lantai = {w * l} m³</Chip>,
    filling ? (
      <div className="kk-tools">
        <button type="button" data-pour="row" className="kk-go" disabled={rows >= l || !p.free} onClick={() => pour(1)}>
          + Baris
        </button>
        <button type="button" data-pour="floor" className="kk-go" disabled={rows < l || !p.free} onClick={() => pour(l)}>
          + Lantai
        </button>
      </div>
    ) : (
      <NumPad t={t} p={p} s={s} unit="m³" onRight={() => p.win()} />
    ),
  );
}

/* ================= cut & joint ================= */

function Wings({ t, p }: { t: Task<'cut'> | Task<'joint'>; p: Play }) {
  const [way, setWay] = useState<CutWay | null>(null);
  const s = useNumbers(t.kind === 'cut' ? 3 : 1);
  const shown: CutWay | null = way ?? (p.hint >= 1 || p.done ? 'tegak' : null);
  const parts = shown && pieces(t.wing, shown);
  const target = Math.min(s.ok, 1);
  const tip = !parts || p.hint < 2 || p.done ? null : t.kind === 'joint' ? 0 : s.ok < 2 ? target : null;

  function cut(v: CutWay) {
    if (!p.free) return;
    sfx('tick');
    setWay(v);
    p.later(() => p.ask(CUBE_ASK.cut), 500);
  }
  return p.layout(
    <Stage3D ref={p.stage} start={t.wing.flip ? HOME_LEFT : HOME} label="Gedung bertingkat dua" t={shown ? 1 : 0} ms={600} scene={(k) => wingScene(t.wing, shown, k, t.kind === 'cut', true)} />,
    tip !== null && parts && (
      <Chip>
        <i style={{ background: COLORS[tip] }} /> {parts[tip]![0]} × {parts[tip]![1]} × {parts[tip]![2]}
      </Chip>
    ),
    t.kind === 'cut' && !way ? (
      <div className="kk-tools">
        {(['tegak', 'datar'] as const).map((v) => (
          <button key={v} type="button" data-cut={v} className="kk-cut" aria-label={`Potong ${v}`} onClick={() => cut(v)}>
            <CutIcon wing={t.wing} way={v} />
          </button>
        ))}
      </div>
    ) : (
      <NumPad t={t} way={way ?? 'tegak'} p={p} s={s} unit="m³" colors={t.kind === 'cut' ? COLORS : undefined} onRight={() => p.win()} />
    ),
  );
}

/* ================= net ================= */

const FLAT: Cam = { yaw: 0, pitch: 90 * DEG };
const FOLD_MS = 1300;

function Net({ t, p }: TaskProps<'net'>) {
  const [pick, setPick] = useState<number | null>(null);
  const [folded, setFolded] = useState(false);
  const all = pick === null ? t.flaps : [...t.flaps, t.options[pick]!];
  const result = useMemo(() => (pick === null ? null : close([...t.flaps, t.options[pick]!], t.box)), [pick, t]);

  // Petunjuk 1: sisi yang akan berhadapan sewarna, jadi yang sendirian ketahuan.
  const colors = useMemo(() => {
    const plain = t.flaps.map(() => TONE.biru as string);
    if (p.hint < 1) return plain;
    const opp = opposite(t.flaps);
    let n = 0;
    return opp.map((o, i) => (o < 0 ? TONE.merah : o < i ? plain[o]! : (plain[i] = [TONE.biru, TONE.hijau][n++]!)));
  }, [t, p.hint]);
  // Petunjuk 2: separuh pilihan yang salah dihilangkan.
  const faded = useMemo(() => {
    const bad = t.options.flatMap((o, i) => (close([...t.flaps, o], t.box).ok ? [] : [i]));
    return p.hint >= 2 ? new Set(bad.slice(0, Math.ceil(bad.length / 2))) : new Set<number>();
  }, [t, p.hint]);

  function tap(id: string) {
    if (!p.free || folded || !id.startsWith('o')) return;
    sfx('tick');
    p.clearNote();
    setPick(Number(id.slice(1)));
  }
  function go() {
    if (!p.free || !result) return;
    p.setBusy(true);
    p.clearNote();
    setFolded(true);
    sfx('tick');
    p.stage.current?.look({ yaw: 32 * DEG, pitch: 34 * DEG }, FOLD_MS);
    p.later(() => {
      if (result.ok) {
        p.win(1700);
        return;
      }
      if (result.holes[0]) p.stage.current?.look(lookAt(result.holes[0].n), 600);
      p.miss(result.stacked ? 'stack' : 'gap', 2900, () => {
        setFolded(false);
        p.stage.current?.look(FLAT, 700);
        p.later(() => setPick(null), 700);
      });
    }, FOLD_MS + 100);
  }
  return p.layout(
    <Stage3D
      ref={p.stage}
      start={FLAT}
      t={folded ? 1 : 0}
      ms={FOLD_MS}
      label="Jaring-jaring"
      onTap={tap}
      scene={(k) =>
        netScene(all, k, {
          colors: pick === null ? colors : [...colors, TONE.jingga],
          options: t.options.map((flap, i) => ({ flap, faded: i === pick || faded.has(i) })),
          added: pick === null ? undefined : t.flaps.length,
          holes: result && !result.ok ? result.holes : undefined,
        })
      }
    />,
    null,
    <button type="button" className="kk-go kk-go--wide" disabled={pick === null || !p.free} onClick={go}>
      Lipat
    </button>,
  );
}

/* ================= open & coat ================= */

function Coat({ t, p }: { t: Task<'open'> | Task<'coat'>; p: Play }) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const s = useNumbers(t.kind === 'open' ? 4 : 1);
  const flaps = useMemo(() => openFlaps(t.box), [t]);
  const each = sides(t.box);
  const { stage } = p;

  function unfold() {
    setOpen(true);
    stage.current?.look(FLAT, 1100);
  }
  // Petunjuk 1 di balok yang tertutup: baloknya terbuka sendiri.
  const auto = t.kind === 'coat' && p.hint >= 1;
  useEffect(() => {
    if (auto) unfold();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  return p.layout(
    <Stage3D
      ref={stage}
      t={open ? 0 : 1}
      ms={1100}
      start={{ yaw: 38 * DEG, pitch: 30 * DEG }}
      label="Balok dengan enam sisi"
      scene={(k) =>
        t.kind === 'coat' && k > 0.98
          ? solidScene(t.box)
          : netScene(flaps, k, {
              colors: OPEN_PAIR.map((i) => COLORS[i]!),
              texts: (p.hint >= 2 && (t.kind === 'coat' || s.ok >= 3)) || p.done ? OPEN_PAIR.map((i) => String(each[i])) : undefined,
            })
      }
    />,
    t.kind === 'open' && p.hint >= 2 && s.ok < 3 && !p.done && (
      <Chip>
        <i style={{ background: COLORS[s.ok] }} /> {s.ok === 1 ? t.box[1] : t.box[0]} × {s.ok === 2 ? t.box[1] : t.box[2]}
      </Chip>
    ),
    t.kind === 'open' && !ready ? (
      <button
        type="button"
        className="kk-go kk-go--wide"
        disabled={open}
        onClick={() => {
          sfx('tick');
          unfold();
          p.later(() => {
            setReady(true);
            p.ask(CUBE_ASK.open);
          }, 1200);
        }}
      >
        Buka
      </button>
    ) : (
      <NumPad t={t} p={p} s={s} unit="m²" colors={t.kind === 'open' ? COLORS : undefined} onRight={() => p.win()} />
    ),
  );
}

/* ================= skin ================= */

function Skin({ t, p }: TaskProps<'skin'>) {
  const s = useNumbers(1);
  return p.layout(
    <>
      <Stage3D ref={p.stage} spin label="Menara kubus" scene={() => lotScene(t.plan, { sides: true })} />
      <TurnButton p={p} />
    </>,
    SIDES.map((side) => {
      const cells = viewCells(t.plan, side, MAX_H);
      const note = p.hint >= 2 || p.done ? `${area(cells)} × 2` : p.hint >= 1 ? '× 2' : undefined;
      return <Sheet key={side} title={SIDE_TITLE[side]} note={note} cells={cells} tone={p.done ? 'ok' : undefined} />;
    }),
    <NumPad t={t} p={p} s={s} unit="m²" onRight={() => p.win()} />,
  );
}
