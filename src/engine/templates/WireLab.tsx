import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import type { Change, Circuit, CircuitPart, Terminal, Wire, WireGoal, WireTask, WireThing } from '@/engine/core/circuit';
import {
  BOARD,
  SNAP,
  WIRE_LINES,
  changeOf,
  closeAll,
  judge,
  litIds,
  loadsOf,
  nextMove,
  patch,
  sameWire,
  simulate,
  terminalsOf,
} from '@/engine/core/circuit';
import { sfx } from '@/engine/audio/sound';
import { sparkleAt } from '@/engine/ui/juice';
import { CircuitBoard, Diagram, WirePic, partName, wirePath } from '@/engine/ui/Circuit';
import '@/engine/ui/wire-lab.css';

/**
 * Bengkel Listrik (`sd3`, IPAS) — kontrak data, simulasi arus, dan penilaian
 * di `core/circuit.ts`; gambarnya di `ui/Circuit.tsx`.
 *
 * Papan selalu HIDUP: tiap kabel yang dipasang langsung dihitung, jadi lampu
 * menyala/meredup di depan mata anak sebelum dia menekan "Uji!".
 *
 * Salah merakit / memilah / menebak = SENYAP (`onWrong(true)`) dengan kalimat
 * sebabnya; salah memilih jawaban (`pick`, `tebak` sesudah dibuktikan) =
 * overlay "coba lagi". Korsleting hanya diberi tahu, tidak dihitung salah.
 *
 * Petunjuk bertingkat (P2): tingkat 1 = aturannya tertulis di bawah papan,
 * tingkat 2 = kabel berikutnya dibayangkan / bagian yang benar menyala.
 */

type Hint = 0 | 1 | 2;

interface TaskProps<K extends WireTask['kind']> {
  task: Extract<WireTask, { kind: K }>;
  hint: Hint;
  done: () => void;
  wrong: (silent?: boolean) => void;
  narrate: (text: string) => void;
}

function shuffle<T>(list: T[]): T[] {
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
  if (r.width) sparkleAt(r.left + r.width / 2, r.top + r.height / 2, n);
}

/** `setTimeout` yang batal sendiri saat soalnya ditinggalkan. */
function useLater() {
  const ids = useRef<number[]>([]);
  useEffect(
    () => () => {
      ids.current.forEach((id) => window.clearTimeout(id));
      ids.current = [];
    },
    [],
  );
  return (fn: () => void, ms: number) => {
    ids.current.push(window.setTimeout(fn, ms));
  };
}

function Thing({ thing, className = 'wl-pic' }: { thing: WireThing; className?: string }) {
  return (
    <>
      <WirePic thing={thing} className={className} />
      <span className="wl-label">{thing.label}</span>
    </>
  );
}

/** Baris keterangan di bawah papan — tingginya tetap, jadi papan tak melompat. */
function Status({ text, tone = 'info' }: { text: string; tone?: 'info' | 'warn' | 'good' }) {
  return (
    <div className={`wl-status wl-status--${tone}`} aria-live="polite">
      {text}
    </div>
  );
}

/* ================================================================== */
/*  Template                                                          */
/* ================================================================== */

export default function WireLab({ level, onCorrect, onWrong, narrate, setRepeat, hint }: TemplateProps<'wire-lab'>) {
  const steps = level.data.steps;
  const [stepIx, setStepIx] = useState(0);
  const [prompt, setPrompt] = useState(level.narration);
  const promptRef = useRef(prompt);
  const finished = useRef(false);
  const later = useLater();
  // Petunjuk dihitung per PERCOBAAN: salah di rakitan tidak boleh langsung
  // membocorkan jawaban pertanyaan sesudahnya. `hint` shell tetap batas atasnya.
  const [wrongs, setWrongs] = useState(0);
  const stepHint = Math.min(hint, wrongs >= 3 ? 2 : wrongs >= 2 ? 1 : 0) as Hint;

  function wrong(silent?: boolean) {
    setWrongs((n) => n + 1);
    onWrong(silent);
  }

  useEffect(() => {
    setRepeat(() => narrate(promptRef.current));
    return () => setRepeat(null);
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
    later(() => {
      const next = steps[stepIx + 1]!;
      setStepIx(stepIx + 1);
      setWrongs(0);
      if (next.say) {
        promptRef.current = next.say;
        setPrompt(next.say);
        narrate(next.say);
      }
    }, 900);
  }

  return (
    <div className="wl-wrap">
      <div className="game-prompt wl-prompt">
        <span>{prompt}</span>
        {steps.length > 1 && (
          <span className="wl-pips" aria-label={`Percobaan ${stepIx + 1} dari ${steps.length}`}>
            {steps.map((_, i) => (
              <span key={i} className={'wl-pip' + (i < stepIx ? ' wl-pip--done' : i === stepIx ? ' wl-pip--now' : '')} />
            ))}
          </span>
        )}
      </div>
      <div className="game-area wl-area">
        <TaskView key={stepIx} task={steps[stepIx]!.task} hint={stepHint} done={done} wrong={wrong} narrate={narrate} />
      </div>
    </div>
  );
}

function TaskView({ task, ...rest }: { task: WireTask } & Omit<TaskProps<'pick'>, 'task'>) {
  switch (task.kind) {
    case 'rakit':
      return <BuildTask task={task} {...rest} />;
    case 'cari':
      return <FaultTask task={task} {...rest} />;
    case 'bahan':
      return <MaterialTask task={task} {...rest} />;
    case 'tebak':
      return <GuessTask task={task} {...rest} />;
    case 'copot':
      return <RemoveTask task={task} {...rest} />;
    case 'hemat':
      return <SaveTask task={task} {...rest} />;
    case 'pick':
      return <PickTask task={task} {...rest} />;
  }
}

/* ---------- rakit: tarik kabel ---------- */

const DRAG_PX = 8;

const RULES: Record<WireGoal['type'], string> = {
  nyala: 'Arus keluar dari satu kutub dan pulang ke kutub lainnya.',
  seri: 'Seri: semua lampu berderet di satu jalur.',
  paralel: 'Paralel: tiap lampu punya jalur sendiri ke baterai.',
  saklar: 'Pasang saklar di jalur lampu yang diatur.',
  diagram: 'Ikuti garis diagram dari satu kutub ke kutub lainnya.',
};

function BuildTask({ task, hint, done, wrong, narrate }: TaskProps<'rakit'>) {
  const fixed = useMemo(() => task.fixed ?? [], [task.fixed]);
  const [parts, setParts] = useState<CircuitPart[]>(task.parts);
  const [wires, setWires] = useState<Wire[]>([]);
  const [sel, setSel] = useState<Terminal | null>(null);
  const [msg, setMsg] = useState<keyof typeof WIRE_LINES | null>(null);
  const [busy, setBusy] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const rubberRef = useRef<SVGPathElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const solved = useRef(false);
  const stopDrag = useRef<(() => void) | null>(null);
  const later = useLater();

  const ends = useMemo(() => terminalsOf(task.parts), [task.parts]);
  const circuit: Circuit = { parts, wires: [...fixed, ...wires] };
  const { short } = simulate(circuit);
  const hasSwitch = parts.some((p) => p.kind === 'saklar');
  const move = hint >= 2 && !solved.current ? nextMove(wires, fixed, task.solution) : null;

  useEffect(() => () => stopDrag.current?.(), []);

  function tell(key: keyof typeof WIRE_LINES) {
    setMsg(key);
    narrate(WIRE_LINES[key]);
  }

  function finish(list: CircuitPart[]) {
    solved.current = true;
    setBusy(true);
    setSel(null);
    const closed = closeAll({ parts: list, wires: [] }).parts;
    setParts(closed);
    // Bukti di depan mata: saklar dibuka satu per satu, atau satu lampu dicopot.
    const show: CircuitPart[][] = [];
    const only = (id: string, change: Partial<CircuitPart>) => closed.map((p) => (p.id === id ? { ...p, ...change } : p));
    if (task.goal.type === 'seri' || task.goal.type === 'paralel') {
      const first = closed.find((p) => p.kind === 'lampu');
      if (first) show.push(only(first.id, task.house ? { broken: true } : { removed: true }));
    } else {
      for (const s of closed.filter((p) => p.kind === 'saklar')) show.push(only(s.id, { closed: false }));
    }
    show.forEach((state, i) => {
      later(() => {
        sfx('tick');
        setParts(state);
      }, 500 + i * 1500);
      later(() => setParts(closed), 500 + i * 1500 + 1000);
    });
    later(() => {
      sparkleOn(boxRef.current, 14);
      done();
    }, 700 + show.length * 1500);
  }

  function test(list: CircuitPart[], ws: Wire[]) {
    const verdict = judge(task.goal, { parts: list, wires: [...fixed, ...ws] });
    if (verdict === 'ok') {
      setMsg(null);
      finish(list);
      return;
    }
    tell(verdict);
    wrong(true);
  }

  /** Tanpa tombol "Uji!": selesai begitu menyala. */
  function autoCheck(ws: Wire[]) {
    const c = { parts, wires: [...fixed, ...ws] };
    if (judge(task.goal, c) === 'ok') {
      setMsg(null);
      finish(parts);
    } else if (!simulate(c).short && ws.length >= task.solution.length) {
      tell('open');
      wrong(true);
    }
  }

  function connect(a: Terminal, b: Terminal) {
    if (busy || a === b) return;
    const w: Wire = [a, b];
    if ([...fixed, ...wires].some((x) => sameWire(x, w))) return;
    const ws = [...wires, w];
    sfx('tick');
    setWires(ws);
    setMsg(null);
    if (simulate({ parts, wires: [...fixed, ...ws] }).short) tell('short');
    if (task.auto) autoCheck(ws);
  }

  function onTerminal(id: Terminal, e: ReactPointerEvent<SVGElement>) {
    if (busy || (e.button !== 0 && e.pointerType === 'mouse')) return;
    e.preventDefault();
    const svg = svgRef.current!;
    const from = ends.find((t) => t.id === id)!;
    const pid = e.pointerId;
    const box = svg.getBoundingClientRect();
    const scale = BOARD.w / box.width;
    const x0 = e.clientX;
    const y0 = e.clientY;
    let x = x0;
    let y = y0;
    let moved = false;
    let raf = 0;
    const nearest = () => {
      const px = (x - box.left) * scale;
      const py = (y - box.top) * scale;
      let best: (typeof ends)[number] | null = null;
      let far: number = SNAP;
      for (const t of ends) {
        const d = Math.hypot(t.x - px, t.y - py);
        if (d < far && t.id !== id) {
          best = t;
          far = d;
        }
      }
      return best;
    };
    const paint = () => {
      raf = 0;
      if (!moved) return;
      const hit = nearest();
      const to = hit ?? { x: (x - box.left) * scale, y: (y - box.top) * scale, dx: 0, dy: 0 };
      rubberRef.current?.setAttribute('d', wirePath(from, to));
      rubberRef.current?.setAttribute('stroke', hit ? '#ffe066' : '#fff');
    };
    const mv = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      x = ev.clientX;
      y = ev.clientY;
      if (Math.hypot(x - x0, y - y0) > DRAG_PX) moved = true;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const stop = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', stop);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      rubberRef.current?.removeAttribute('d');
      stopDrag.current = null;
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      const hit = moved ? nearest() : null;
      stop();
      if (moved) {
        setSel(null);
        if (hit) connect(id, hit.id);
      } else if (sel && sel !== id) {
        connect(sel, id);
        setSel(null);
      } else {
        sfx('tap');
        setSel(sel === id ? null : id);
      }
    };
    stopDrag.current?.();
    stopDrag.current = stop;
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', stop);
  }

  function dropWire(i: number) {
    if (busy || i < fixed.length) return;
    sfx('tap');
    setMsg(null);
    setWires(wires.filter((_, k) => k !== i - fixed.length));
  }

  const status = msg
    ? WIRE_LINES[msg]
    : hint >= 1
      ? RULES[task.goal.type]
      : wires.length
        ? hasSwitch
          ? 'Ketuk saklar untuk mencobanya. Ketuk kabel untuk melepas.'
          : 'Ketuk kabel untuk melepasnya.'
        : 'Tarik kabel dari titik kuning ke titik kuning lain.';

  return (
    <div className="wl-row">
      <div ref={boxRef} className={'wl-stage' + (task.goal.type === 'diagram' ? ' wl-stage--diagram' : '')}>
        <CircuitBoard
          circuit={circuit}
          fixed={fixed.length}
          svgRef={svgRef}
          rubberRef={rubberRef}
          selected={sel}
          ghost={move?.add ?? null}
          glowTerminals={move?.add ? [...move.add] : []}
          markWire={move?.drop !== undefined ? move.drop + fixed.length : null}
          house={task.house}
          onTerminal={busy ? undefined : onTerminal}
          onWire={dropWire}
          touchable={(p) => p.kind === 'saklar'}
          onPart={(id) => {
            if (busy) return;
            sfx('tick');
            setParts(parts.map((p) => (p.id === id ? { ...p, closed: !p.closed } : p)));
          }}
        />
      </div>
      <div className="wl-side">
        {task.goal.type === 'diagram' && (
          <div className="wl-paper">
            <Diagram spec={task.goal.spec} className="wl-diagram" />
          </div>
        )}
        <Status text={status} tone={msg || short ? 'warn' : hint >= 1 ? 'good' : 'info'} />
        <div className="wl-actions">
          <button
            type="button"
            className="wl-btn wl-btn--soft"
            disabled={busy || !wires.length}
            onClick={() => {
              sfx('tap');
              setMsg(null);
              setWires([]);
            }}
          >
            Lepas semua
          </button>
          {!task.auto && (
            <button type="button" className="wl-btn wl-btn--go" disabled={busy || !wires.length} onClick={() => test(parts, wires)}>
              Uji!
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- cari: temukan yang rusak ---------- */

function FaultTask({ task, hint, done, wrong, narrate }: TaskProps<'cari'>) {
  const [fixedIds, setFixed] = useState<string[]>([]);
  const [msg, setMsg] = useState(false);
  const [shake, setShake] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const solved = useRef(false);
  const later = useLater();
  const left = task.faults.filter((f) => !fixedIds.includes(f));
  const loose = left.filter((f) => f.startsWith('kabel:')).map((f) => Number(f.slice(6)));
  let circuit = task.circuit;
  for (const id of fixedIds) if (!id.startsWith('kabel:')) circuit = patch(circuit, id, { dead: false, broken: false, closed: true });

  function touch(id: string) {
    if (solved.current || fixedIds.includes(id)) return;
    if (!left.includes(id)) {
      sfx('tap');
      setShake(id);
      later(() => setShake(null), 450);
      setMsg(true);
      narrate(WIRE_LINES.sehat);
      wrong(true);
      return;
    }
    sfx('tick');
    setMsg(false);
    setFixed([...fixedIds, id]);
    if (left.length === 1) {
      solved.current = true;
      later(() => {
        sparkleOn(boxRef.current, 14);
        done();
      }, 1100);
    }
  }

  const need = task.faults.length;
  return (
    <div className="wl-row">
      <div ref={boxRef} className="wl-stage">
        <CircuitBoard
          circuit={circuit}
          loose={loose}
          shakePart={shake}
          markPart={hint >= 2 ? (left[0] ?? null) : null}
          onPart={touch}
          onWire={(i) => touch(`kabel:${i}`)}
        />
      </div>
      <div className="wl-side">
        <Status
          tone={msg ? 'warn' : hint >= 1 ? 'good' : 'info'}
          text={
            msg
              ? WIRE_LINES.sehat
              : hint >= 1
                ? 'Lihat isi baterai, kawat di dalam lampu, dan ujung kabel.'
                : `Diperbaiki: ${fixedIds.length} dari ${need}`
          }
        />
      </div>
    </div>
  );
}

/* ---------- bahan: penghantar atau penyekat ---------- */

const MATERIAL_H = 150;
const MATERIAL_PARTS: CircuitPart[] = [
  { id: 'B', kind: 'baterai', x: 72, y: 112 },
  { id: 'L', kind: 'lampu', x: 228, y: 112 },
  { id: 'C', kind: 'celah', x: 150, y: 46 },
];
const MATERIAL_WIRES: Wire[] = [
  ['B.b', 'L.a'],
  ['L.b', 'C.b'],
  ['C.a', 'B.a'],
];

function MaterialTask({ task, hint, done, wrong, narrate }: TaskProps<'bahan'>) {
  const items = useMemo(() => shuffle(task.items.map((t, key) => ({ ...t, key }))), [task.items]);
  const [now, setNow] = useState<number | null>(null);
  const [placed, setPlaced] = useState<number[]>([]);
  const [msg, setMsg] = useState(false);
  const [shake, setShake] = useState<boolean | null>(null);
  const boxes = useRef<HTMLDivElement>(null);
  const solved = useRef(false);
  const later = useLater();
  const item = items.find((t) => t.key === now);
  const circuit: Circuit = {
    parts: MATERIAL_PARTS.map((p) => (p.kind === 'celah' ? { ...p, conducts: item?.conducts } : p)),
    wires: MATERIAL_WIRES,
  };

  function sort(conducts: boolean) {
    if (solved.current) return;
    if (!item) {
      setMsg(true);
      narrate(WIRE_LINES.ujiDulu);
      return;
    }
    if (item.conducts !== conducts) {
      sfx('tap');
      setShake(conducts);
      later(() => setShake(null), 450);
      wrong(true);
      return;
    }
    sfx('tick');
    const list = [...placed, item.key];
    setPlaced(list);
    setNow(null);
    if (list.length === items.length) {
      solved.current = true;
      later(() => {
        sparkleOn(boxes.current, 12);
        done();
      }, 600);
    }
  }

  const box = (conducts: boolean, name: string, rule: string) => (
    <button
      type="button"
      className={
        'wl-box' +
        (conducts ? ' wl-box--yes' : ' wl-box--no') +
        (shake === conducts ? ' wl-shake-html' : '') +
        (hint >= 2 && item?.conducts === conducts ? ' wl-glow' : '')
      }
      onClick={() => sort(conducts)}
    >
      <b>{name}</b>
      {hint >= 1 && <small>{rule}</small>}
      <span className="wl-box__in">
        {items
          .filter((t) => placed.includes(t.key) && t.conducts === conducts)
          .map((t) => (
            <WirePic key={t.key} thing={t} className="wl-pic wl-pic--xs" />
          ))}
      </span>
    </button>
  );

  return (
    <div className="wl-row">
      <div className="wl-stage wl-stage--low">
        <CircuitBoard circuit={circuit} h={MATERIAL_H}>
          {/* Di atas papan, bukan baris baru: layar 320 px tak punya sisa tinggi. */}
          {msg && <span className="wl-note">{WIRE_LINES.ujiDulu}</span>}
          {item && (
            <span className="wl-sample" key={item.key}>
              <WirePic thing={item} className="wl-sample__pic" />
            </span>
          )}
        </CircuitBoard>
      </div>
      <div className="wl-side">
        <div className="wl-tray">
          {items.map((t) => (
            <button
              key={t.key}
              type="button"
              data-item={t.label}
              className={'wl-item' + (now === t.key ? ' wl-item--now' : '') + (placed.includes(t.key) ? ' wl-item--gone' : '')}
              disabled={placed.includes(t.key)}
              onClick={() => {
                sfx('tap');
                setMsg(false);
                setNow(t.key);
              }}
            >
              <Thing thing={t} className="wl-pic wl-pic--sm" />
            </button>
          ))}
        </div>
        <div ref={boxes} className="wl-boxes">
          {box(true, 'Penghantar', 'lampunya menyala')}
          {box(false, 'Penyekat', 'lampunya tetap padam')}
        </div>
      </div>
    </div>
  );
}

/* ---------- tebak: lebih terang, sama, atau lebih redup ---------- */

const CHANGES: { id: Change; thing: WireThing }[] = [
  { id: 'terang', thing: { label: 'Lebih terang', art: 'lampu-terang' } },
  { id: 'sama', thing: { label: 'Sama terang', art: 'lampu-sama' } },
  { id: 'redup', thing: { label: 'Lebih redup', art: 'lampu-redup' } },
];

function GuessTask({ task, hint, done, wrong, narrate }: TaskProps<'tebak'>) {
  const truth = changeOf(task.before, task.after, task.lamp);
  const [guess, setGuess] = useState<Change | null>(null);
  const [proved, setProved] = useState(false);
  const [after, setAfter] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const solved = useRef(false);
  const later = useLater();

  function finish() {
    solved.current = true;
    later(() => {
      sparkleOn(boxRef.current, 12);
      done();
    }, 1300);
  }

  function prove() {
    if (!guess || solved.current) return;
    sfx('tick');
    setProved(true);
    setAfter(true);
    if (guess === truth) {
      finish();
      return;
    }
    setGuess(null);
    later(() => {
      narrate(WIRE_LINES.lihat);
      wrong(true);
    }, 900);
  }

  function choose(c: Change) {
    if (solved.current) return;
    if (!proved) {
      sfx('tap');
      setGuess(c);
      return;
    }
    if (c === truth) {
      setGuess(c);
      setAfter(true);
      finish();
    } else wrong();
  }

  return (
    <div className="wl-row">
      <div ref={boxRef} className="wl-stage wl-stage--mid">
        <CircuitBoard circuit={after ? task.after : task.before} />
      </div>
      <div className="wl-side">
        {proved ? (
          <div className="wl-toggle" role="group" aria-label="Bandingkan">
            <button type="button" aria-pressed={!after} className={after ? '' : 'on'} onClick={() => setAfter(false)}>
              Tadi
            </button>
            <button type="button" aria-pressed={after} className={after ? 'on' : ''} onClick={() => setAfter(true)}>
              Sekarang
            </button>
          </div>
        ) : null}
        <div className="wl-choices">
          {CHANGES.map((c) => (
            <button
              key={c.id}
              type="button"
              data-change={c.id}
              aria-pressed={guess === c.id}
              className={'wl-card' + (guess === c.id ? ' wl-card--on' : '') + (proved && hint >= 2 && c.id === truth ? ' wl-glow' : '')}
              onClick={() => choose(c.id)}
            >
              <Thing thing={c.thing} />
            </button>
          ))}
        </div>
        {!proved && (
          <button type="button" className="wl-btn wl-btn--go" disabled={!guess} onClick={prove}>
            {task.change}
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------- copot: siapa yang tetap menyala ---------- */

function RemoveTask({ task, hint, done, wrong, narrate }: TaskProps<'copot'>) {
  const others = loadsOf(task.circuit).filter((p) => p.id !== task.remove);
  const target = task.circuit.parts.find((p) => p.id === task.remove)!;
  const without = patch(task.circuit, task.remove, { removed: true });
  const lit = litIds(without);
  const [guess, setGuess] = useState<Record<string, boolean>>({});
  const [out, setOut] = useState(false);
  const [msg, setMsg] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const later = useLater();
  const ready = others.every((p) => guess[p.id] !== undefined);
  const live = simulate(without).flow.flatMap((f, i) => (Math.abs(f) > 0.15 ? [i] : []));

  function prove() {
    if (out || !ready) return;
    sfx('tick');
    setOut(true);
    setMsg(false);
    if (others.every((p) => guess[p.id] === lit.includes(p.id))) {
      later(() => {
        sparkleOn(boxRef.current, 12);
        done();
      }, 1500);
      return;
    }
    later(() => {
      setMsg(true);
      narrate(WIRE_LINES.lihatCopot);
      wrong(true);
    }, 900);
    later(() => {
      setOut(false);
      setGuess({});
    }, 3600);
  }

  return (
    <div className="wl-row">
      <div ref={boxRef} className={'wl-stage wl-stage--mid' + (others.length > 1 ? ' wl-stage--two' : '')}>
        <CircuitBoard circuit={out ? without : task.circuit} markPart={out ? null : task.remove} liveWires={hint >= 2 && !out ? live : undefined} />
      </div>
      <div className="wl-side">
        <Status
          tone={msg ? 'warn' : 'good'}
          text={msg ? WIRE_LINES.lihatCopot : hint >= 1 ? 'Telusuri: masih adakah jalur utuh tanpa lampu itu?' : `Kalau ${partName(target).toLowerCase().replace(/ (\S)$/, (_, c: string) => ` ${c.toUpperCase()}`)} dicopot:`}
        />
        <div className="wl-guesses">
          {others.map((p) => (
            <div key={p.id} className="wl-guess" data-guess={p.id}>
              <b>{partName(p)}</b>
              {[true, false].map((on) => (
                <button
                  key={String(on)}
                  type="button"
                  data-on={on}
                  aria-pressed={guess[p.id] === on}
                  className={'wl-chip' + (guess[p.id] === on ? ' wl-chip--on' : '')}
                  disabled={out}
                  onClick={() => {
                    sfx('tap');
                    setGuess({ ...guess, [p.id]: on });
                  }}
                >
                  {on ? 'Menyala' : 'Padam'}
                </button>
              ))}
            </div>
          ))}
        </div>
        <button type="button" className="wl-btn wl-btn--go" disabled={!ready || out} onClick={prove}>
          Copot lampunya!
        </button>
      </div>
    </div>
  );
}

/* ---------- hemat: matikan lampu di ruangan kosong ---------- */

function SaveTask({ task, hint, done, wrong, narrate }: TaskProps<'hemat'>) {
  const need = task.rooms.filter((r) => !r.person).length;
  const [off, setOff] = useState<number[]>([]);
  const [msg, setMsg] = useState(false);
  const [shake, setShake] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const solved = useRef(false);
  const later = useLater();
  const next = task.rooms.findIndex((r, i) => !r.person && !off.includes(i));

  function tap(i: number) {
    if (solved.current || off.includes(i)) return;
    if (task.rooms[i]!.person) {
      sfx('tap');
      setShake(i);
      later(() => setShake(null), 450);
      setMsg(true);
      narrate(WIRE_LINES.dipakai);
      wrong(true);
      return;
    }
    sfx('tick');
    setMsg(false);
    const list = [...off, i];
    setOff(list);
    if (list.length === need) {
      solved.current = true;
      later(() => {
        sparkleOn(boxRef.current, 14);
        done();
      }, 700);
    }
  }

  const used = (task.rooms.length - off.length) / task.rooms.length;
  return (
    <>
      <div className="wl-meter" aria-label="Listrik yang terpakai">
        <span>Listrik terpakai</span>
        <span className="wl-meter__bar">
          <span style={{ width: `${used * 100}%` }} />
        </span>
      </div>
      <div ref={boxRef} className="wl-house">
        {task.rooms.map((r, i) => {
          const dark = off.includes(i);
          return (
            <button
              key={r.label}
              type="button"
              aria-pressed={dark}
              className={'wl-room' + (dark ? ' wl-room--off' : '') + (shake === i ? ' wl-shake-html' : '') + (hint >= 2 && next === i ? ' wl-glow' : '')}
              onClick={() => tap(i)}
            >
              <WirePic thing={{ label: '', art: dark ? 'lampu-mati' : 'lampu-terang' }} className="wl-room__lamp" />
              <span className="wl-room__who" aria-hidden>
                {r.person ?? ''}
              </span>
              <span className="wl-label">{r.label}</span>
            </button>
          );
        })}
      </div>
      <Status
        tone={msg ? 'warn' : hint >= 1 ? 'good' : 'info'}
        text={msg ? WIRE_LINES.dipakai : hint >= 1 ? 'Cari ruangan yang tidak ada orangnya.' : `Dimatikan: ${off.length} dari ${need}`}
      />
    </>
  );
}

/* ---------- pick: pilih jawaban ---------- */

function PickTask({ task, hint, done, wrong }: TaskProps<'pick'>) {
  const list = useMemo(() => shuffle(task.choices.map((c, key) => ({ ...c, key }))), [task.choices]);
  const faded = hint >= 1 ? list.find((c) => !c.correct)?.key : undefined;
  const solved = useRef(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const later = useLater();
  // Jawaban berupa kalimat: satu kolom, supaya tak terpotong di HP kecil.
  const wide = task.choices.some((c) => c.label.length > 14) && !task.choices.some((c) => c.art);

  return (
    <>
      {task.cue && (
        <div className="wl-cue">
          <WirePic thing={task.cue} className="wl-pic wl-pic--lg" />
        </div>
      )}
      <div ref={boxRef} className={'wl-choices ' + (wide ? 'wl-choices--text' : 'wl-choices--pick')}>
        {list.map((c) => (
          <button
            key={c.key}
            type="button"
            data-correct={c.correct ? '1' : undefined}
            className={'wl-card' + (c.key === faded ? ' wl-out' : '') + (hint >= 2 && c.correct ? ' wl-glow' : '')}
            disabled={c.key === faded}
            onClick={() => {
              if (solved.current) return;
              if (!c.correct) {
                wrong();
                return;
              }
              solved.current = true;
              sparkleOn(boxRef.current);
              later(done, 450);
            }}
          >
            {c.art || c.eco || c.lab || c.item || c.emoji ? <Thing thing={c} /> : <span className="wl-label wl-label--big">{c.label}</span>}
          </button>
        ))}
      </div>
    </>
  );
}
