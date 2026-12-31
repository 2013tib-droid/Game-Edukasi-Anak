import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, MutableRefObject, PointerEvent as ReactPointerEvent } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import { PAINT_HEX, paintName, type PaintColor } from '@/engine/core/paint';
import {
  addBand,
  clonePot,
  gripAt,
  gripTarget,
  H_MAX,
  HEIGHTS,
  LUMPS,
  MATCH,
  MOTIF_ART,
  MOTIFS,
  newPot,
  paintRing,
  POT_SHAPES,
  POTTERY_LINES,
  press,
  profile,
  RINGS,
  samplePot,
  similarity,
  type Grip,
  type MotifId,
  type Pot,
  type PotteryStep,
} from '@/engine/core/pottery';
import { sfx, speak } from '@/engine/audio/sound';
import { playTone, primeTones, type ToneSpec } from '@/engine/audio/tones';
import { sparkleAt } from '@/engine/ui/juice';
import { drawPot, drawWheel, fitView, TILT, type View } from '@/engine/ui/PotArt';
import ItemPic from '@/engine/ui/ItemPic';
import Scene from '@/engine/ui/Scene';
import '@/engine/ui/pottery.css';

/**
 * BENGKEL GERABAH (`pottery`) — kontrak datanya `PotteryData`, aturannya di
 * `src/engine/core/pottery.ts`.
 *
 * Game yang MENENANGKAN: tak ada salah (`onWrong` tidak pernah dipanggil), tak
 * ada waktu, tak ada nilai kemiripan di layar. Potnya hidup di ref dan digambar
 * satu loop rAF; React hanya tahu langkah mana yang sedang tampil dan warna/cap
 * mana yang terpilih.
 */

/** Karya sesi — memori modul saja, sengaja TIDAK disimpan di HP maupun server. */
const shelf = new Map<number, Pot>();

const SPIN = 0.6 * Math.PI * 2;
const TING: ToneSpec = { kind: 'gelas', hz: 880 };
/** Kalimat paling lama ditunggu, ms. */
const LINE_WAIT = 5000;

const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

type Mode = 'bentuk' | 'warna' | 'motif' | 'pamer';

/** Perintah tombol untuk panggung (dibaca loop, tanpa render ulang). */
interface Bench {
  pot: Pot;
  color: PaintColor;
  motif: MotifId;
  /** Bentuk/tinggi tujuan yang didatangi perlahan (ulang dari gumpalan, tinggi). */
  morph: number[] | null;
  toH: number;
  touched: boolean;
  match: boolean;
  undo: Pot[];
  dirty: boolean;
}

export default function Pottery({ level, onCorrect, narrate, setRepeat }: TemplateProps<'pottery'>) {
  const data = level.data;
  const [ix, setIx] = useState(0);
  const [pamer, setPamer] = useState(false);
  const [prompt, setPrompt] = useState(level.narration);
  const promptRef = useRef(prompt);
  const alive = useRef(true);
  const timers = useRef<number[]>([]);
  const done = useRef(onCorrect);
  done.current = onCorrect;
  const tried = useRef(false);
  const ended = useRef(false);

  const bench = useRef<Bench | null>(null);
  if (!bench.current) {
    const pot = startPot(data.steps[0]!);
    bench.current = {
      pot,
      color: data.colors[0]!,
      motif: MOTIFS[0]!,
      morph: null,
      toH: pot.h,
      touched: false,
      match: false,
      undo: [],
      dirty: true,
    };
  }
  const b = bench.current;

  useEffect(() => {
    alive.current = true;
    if (data.shelf === 0) shelf.clear();
    setRepeat(() => narrate(promptRef.current));
    return () => {
      alive.current = false;
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
      setRepeat(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(
      window.setTimeout(() => {
        if (alive.current) run();
      }, ms),
    );
  }, []);

  function say(text: string) {
    promptRef.current = text;
    setPrompt(text);
  }

  const step = data.steps[ix]!;

  /** Selesai: potnya dipamerkan sambil selipannya dibacakan, baru "Hebat!". */
  function finish() {
    if (ended.current) return;
    ended.current = true;
    // Penutupnya `cheer`, dibacakan shell — tulisannya ikut tampil di sini.
    const close = () => {
      if (level.cheer) say(level.cheer);
      done.current();
    };
    if (step.kind === 'rak') {
      close();
      return;
    }
    shelf.set(data.shelf, clonePot(b.pot));
    b.dirty = true;
    setPamer(true);
    let shown = false;
    let heard = !data.fact;
    let gone = false;
    const go = () => {
      if (!shown || !heard || gone || !alive.current) return;
      gone = true;
      close();
    };
    later(1700, () => {
      shown = true;
      go();
    });
    if (data.fact) {
      say(data.fact);
      // `onCorrect` membacakan penutupnya dan memotong kalimat apa pun.
      speak(data.fact, () => {
        heard = true;
        go();
      });
      later(LINE_WAIT, () => {
        heard = true;
        go();
      });
    }
  }

  function next() {
    const after = data.steps[ix + 1];
    if (!after) {
      finish();
      return;
    }
    sfx('tick');
    b.undo = [];
    if (after.kind === 'rak') shelf.set(data.shelf, clonePot(b.pot));
    setIx(ix + 1);
    if (after.say) {
      say(after.say);
      narrate(after.say);
    }
  }

  function doneShaping() {
    if (step.kind !== 'bentuk') return;
    const ready = step.mode === 'contoh' ? b.match : b.touched;
    // Tak ada anak yang tertahan: tekanan kedua diterima apa adanya.
    if (!ready && !tried.current) {
      tried.current = true;
      sfx('tap');
      narrate(step.mode === 'contoh' ? POTTERY_LINES.near : promptRef.current);
      return;
    }
    next();
  }

  const mode: Mode | null = pamer
    ? 'pamer'
    : step.kind === 'bentuk' || step.kind === 'warna' || step.kind === 'motif'
      ? step.kind
      : null;

  return (
    <div className={`pt-wrap pt-wrap--${pamer ? 'pamer' : step.kind}`} data-step={pamer ? 'pamer' : step.kind}>
      <Scene id="rumah" />
      <div className="pt-head">
        {data.customer && <Order customer={data.customer} step={data.steps[0]!} />}
        <p className="pt-prompt">{prompt}</p>
      </div>
      {mode && <Stage key="stage" bench={bench as MutableRefObject<Bench>} mode={mode} first={data.steps[0]!} />}
      {!pamer && step.kind === 'bentuk' && (
        <ShapeTools bench={b} step={step} onDone={doneShaping} />
      )}
      {!pamer && step.kind === 'warna' && <PaintTools bench={b} colors={data.colors} onDone={next} />}
      {!pamer && step.kind === 'motif' && <MotifTools bench={b} onDone={next} />}
      {!pamer && step.kind === 'bakar' && <Kiln pot={b.pot} later={later} onDone={next} />}
      {step.kind === 'rak' && <Shelf current={data.shelf} onDone={finish} />}
    </div>
  );
}

function startPot(step: PotteryStep): Pot {
  if (step.kind !== 'bentuk') return samplePot(0);
  if (step.mode === 'contoh') return newPot(LUMPS.contoh.p, POT_SHAPES[step.shape].h);
  const l = LUMPS[step.lump];
  return newPot(l.p, l.h);
}

/* ================================================================== */
/*  Panggung: roda putar + pot                                        */
/* ================================================================== */

function sizeCanvas(c: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  // Paling banyak 1,2 juta piksel: tablet murah berlayar rapat tak perlu lebih.
  const dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(1.2e6 / Math.max(1, w * h)));
  c.width = Math.max(1, Math.round(w * dpr));
  c.height = Math.max(1, Math.round(h * dpr));
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function Stage({ bench, mode, first }: { bench: MutableRefObject<Bench>; mode: Mode; first: PotteryStep }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const potRef = useRef<HTMLCanvasElement>(null);
  const wheelRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const finger = useRef<{ id: number; x: number; y: number; grip: Grip | null; last: number | null } | null>(null);
  const view = useRef<View>({ cx: 0, baseY: 0, s: 1 });
  const target = first.kind === 'bentuk' && first.mode === 'contoh' ? POT_SHAPES[first.shape] : null;
  const shapeId = first.kind === 'bentuk' && first.mode === 'contoh' ? first.shape : 'bebas';

  useEffect(() => {
    bench.current.dirty = true;
  }, [mode, bench]);

  useLayoutEffect(() => {
    const box = boxRef.current!;
    const canvas = potRef.current!;
    const wheel = wheelRef.current!;
    let ctx: CanvasRenderingContext2D | null = null;
    let wctx: CanvasRenderingContext2D | null = null;
    let w = 0;
    let h = 0;
    let wheelTop = 0;
    let wheelH = 0;
    let raf = 0;
    let last = 0;
    let spin = 0;
    let frames = 0;
    const still = reduced();
    const goal = target ? profile(target.p) : null;

    // Ukur ulang MENGHAPUS isi kanvas; potnya hidup di ref, jadi cukup digambar lagi.
    const measure = () => {
      w = box.clientWidth;
      h = box.clientHeight;
      ctx = sizeCanvas(canvas, w, h);
      view.current = fitView(w, h, target ? target.h : H_MAX, 12, 6);
      // Kanvas roda cuma setinggi rodanya: lebih sedikit piksel tiap frame di tablet.
      const v = view.current;
      wheelTop = Math.floor(v.baseY - 8 * v.s);
      wheelH = Math.ceil(30 * v.s);
      wheel.style.top = `${wheelTop}px`;
      wheel.style.height = `${wheelH}px`;
      wctx = sizeCanvas(wheel, w, wheelH);
      box.style.setProperty('--floor', `${Math.round(view.current.baseY - 4 * view.current.s)}px`);
      bench.current.dirty = true;
      report();
    };
    /** Untuk uji otomatis: isi kanvas tak terbaca dari DOM. */
    const report = () => {
      const b = bench.current;
      box.dataset.r = b.pot.r.map((x) => x.toFixed(2)).join(',');
      box.dataset.h = b.pot.h.toFixed(1);
      box.dataset.match = b.match ? '1' : '0';
      box.dataset.paint = String(b.pot.color.filter(Boolean).length);
      box.dataset.bands = String(b.pot.bands.length);
      const v = view.current;
      box.dataset.view = `${v.cx.toFixed(1)},${v.baseY.toFixed(1)},${v.s.toFixed(4)}`;
    };
    box.addEventListener('pt-report', report);

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      const b = bench.current;
      const k = 1 - 0.86 ** (dt * 60);
      if (!still) spin += SPIN * dt;

      if (b.morph) {
        let far = 0;
        b.pot.r = b.pot.r.map((v, i) => {
          const d = b.morph![i]! - v;
          far = Math.max(far, Math.abs(d));
          return v + d * k;
        });
        if (far < 0.15) b.morph = null;
        b.dirty = true;
      }
      if (Math.abs(b.toH - b.pot.h) > 0.05) {
        b.pot.h += (b.toH - b.pot.h) * k;
        b.dirty = true;
      }

      const f = finger.current;
      if (f && f.grip && modeRef.current === 'bentuk') {
        const p = locate(f.x, f.y);
        b.pot.r = press(b.pot.r, p.ring, gripTarget(f.grip, p.x), dt);
        b.dirty = true;
      }
      frames += 1;
      if (goal && modeRef.current === 'bentuk' && frames % 6 === 0) {
        const ok = similarity(b.pot.r, goal) >= MATCH;
        if (ok !== b.match) {
          b.match = ok;
          b.dirty = true;
          if (ok && !sparkled) {
            sparkled = true;
            sfx('tick');
            const r = box.getBoundingClientRect();
            sparkleAt(r.left + r.width / 2, r.top + r.height * 0.35, 10);
          }
        }
      }

      if (!ctx || !wctx || (still && !b.dirty)) return;
      b.dirty = false;
      const v = view.current;
      ctx.clearRect(0, 0, w, h);
      drawPot(ctx, v, b.pot, {
        spin,
        guide: goal && target && modeRef.current === 'bentuk' ? { r: goal, h: target.h, done: b.match } : undefined,
      });
      wctx.clearRect(0, 0, w, wheelH);
      drawWheel(wctx, { ...v, baseY: v.baseY - wheelTop }, spin);
    };
    let sparkled = bench.current.match;

    const start = () => {
      if (raf || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onHide = () => {
      if (document.hidden) {
        finger.current = null;
        stop();
      } else start();
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    document.addEventListener('visibilitychange', onHide);
    start();
    return () => {
      stop();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onHide);
      box.removeEventListener('pt-report', report);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Titik layar → jarak bertanda dari sumbu & cincin pot. */
  function locate(clientX: number, clientY: number): { x: number; ring: number } {
    const rect = boxRef.current!.getBoundingClientRect();
    const v = view.current;
    const { r, h } = bench.current.pot;
    const x = (clientX - rect.left - v.cx) / v.s;
    const up = (v.baseY - (clientY - rect.top)) / v.s;
    const clampRing = (t: number) => Math.max(0, Math.min(RINGS - 1, (t / h) * (RINGS - 1)));
    // Bagian depan pot tergambar lebih rendah dari sisinya (dilihat dari atas).
    const R = r[Math.round(clampRing(up))]!;
    return { x, ring: clampRing(up + TILT * Math.sqrt(Math.max(0, R * R - x * x))) };
  }

  const report = () => boxRef.current?.dispatchEvent(new Event('pt-report'));

  function onDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (finger.current || mode === 'pamer') return;
    const b = bench.current;
    const p = locate(e.clientX, e.clientY);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* jari sudah terangkat */
    }
    finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, grip: null, last: null };
    if (mode === 'bentuk') {
      b.touched = true;
      b.morph = null;
      finger.current.grip = gripAt(b.pot.r, p.x, p.ring);
      return;
    }
    b.undo = [...b.undo.slice(-19), clonePot(b.pot)];
    if (mode === 'warna') {
      paintRing(b.pot.color, p.ring, b.color);
      finger.current.last = p.ring;
    } else {
      b.pot.bands = addBand(b.pot.bands, Math.round(p.ring), b.motif, b.pot.h);
      sfx('tick');
    }
    b.dirty = true;
  }

  function onMove(e: ReactPointerEvent<HTMLDivElement>) {
    const f = finger.current;
    if (!f || f.id !== e.pointerId) return;
    f.x = e.clientX;
    f.y = e.clientY;
    if (mode !== 'warna' || f.last === null) return;
    const b = bench.current;
    const { ring } = locate(e.clientX, e.clientY);
    // Sapuan cepat melompati cincin — isi semua di antaranya.
    const n = Math.max(1, Math.ceil(Math.abs(ring - f.last)));
    for (let i = 1; i <= n; i += 1) paintRing(b.pot.color, f.last + ((ring - f.last) * i) / n, b.color);
    f.last = ring;
    b.dirty = true;
  }

  function onUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (finger.current?.id !== e.pointerId) return;
    finger.current = null;
    report();
  }

  return (
    <div
      ref={boxRef}
      className={`pt-stage pt-stage--${mode}`}
      data-shape={shapeId}
      role="img"
      aria-label={target ? `Tanah liat, contohnya ${target.name}` : 'Tanah liat di roda putar'}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <span className="pt-bench" aria-hidden />
      <canvas ref={wheelRef} className="pt-canvas" />
      <canvas ref={potRef} className="pt-canvas pt-canvas--pot" />
    </div>
  );
}

/* ================================================================== */
/*  Tombol di bawah panggung                                          */
/* ================================================================== */

const ICONS = {
  undo: 'M13 17 H26 a8 8 0 0 1 0 16 H15 M18 9 L9 17 L18 25',
  up: 'M20 34 V8 M9 19 L20 7 L31 19',
  down: 'M20 6 V32 M9 21 L20 33 L31 21',
};

function IconButton({ icon, label, onClick, disabled }: { icon: keyof typeof ICONS; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="pt-btn pt-btn--icon" aria-label={label} onClick={onClick} disabled={disabled}>
      <svg viewBox="0 0 40 40" aria-hidden>
        <path d={ICONS[icon]} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

function DoneButton({ onClick, label = 'Sudah' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="pt-btn pt-btn--done" onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M5 13 L10 18 L20 6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </button>
  );
}

function ShapeTools({ bench: b, step, onDone }: { bench: Bench; step: Extract<PotteryStep, { kind: 'bentuk' }>; onDone: () => void }) {
  const free = step.mode === 'bebas';
  const [h, setH] = useState(b.toH);
  const at = HEIGHTS.reduce((best, v, i) => (Math.abs(v - h) < Math.abs(HEIGHTS[best]! - h) ? i : best), 0);
  const move = (d: 1 | -1) => {
    const to = HEIGHTS[at + d];
    if (!to) return;
    sfx('tick');
    b.toH = to;
    b.touched = true;
    setH(to);
  };
  return (
    <div className={`pt-tools${free ? ' pt-tools--four' : ''}`}>
      <IconButton
        icon="undo"
        label="Ulang dari gumpalan"
        onClick={() => {
          sfx('tap');
          const start = startPot(step);
          b.morph = start.r;
          b.toH = start.h;
          setH(start.h);
        }}
      />
      {free && <IconButton icon="up" label="Lebih tinggi" onClick={() => move(1)} disabled={at === HEIGHTS.length - 1} />}
      {free && <IconButton icon="down" label="Lebih pendek" onClick={() => move(-1)} disabled={at === 0} />}
      <DoneButton onClick={onDone} />
    </div>
  );
}

/** Kembalikan satu langkah warna/motif. */
function undo(b: Bench) {
  sfx('tap');
  const back = b.undo.pop();
  if (!back) return;
  b.pot.color = back.color;
  b.pot.bands = back.bands;
  b.dirty = true;
}

function PaintTools({ bench: b, colors, onDone }: { bench: Bench; colors: PaintColor[]; onDone: () => void }) {
  const [sel, setSel] = useState(b.color);
  return (
    <div className="pt-panel">
      <div className="pt-swatches">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            className={`pt-swatch${sel === c ? ' pt-swatch--on' : ''}`}
            aria-label={`Warna ${paintName(c)}`}
            aria-pressed={sel === c}
            data-color={c}
            onClick={() => {
              sfx('tap');
              b.color = c;
              setSel(c);
            }}
          >
            <span className="pt-blob" style={{ '--c': PAINT_HEX[c] } as CSSProperties} />
          </button>
        ))}
      </div>
      <div className="pt-tools">
        <IconButton icon="undo" label="Batalkan warna terakhir" onClick={() => undo(b)} />
        <button
          type="button"
          className="pt-btn pt-btn--all"
          onClick={() => {
            sfx('tick');
            b.undo = [...b.undo.slice(-19), clonePot(b.pot)];
            b.pot.color = b.pot.color.map(() => b.color);
            b.dirty = true;
          }}
        >
          Warnai semua
        </button>
        <DoneButton onClick={onDone} />
      </div>
    </div>
  );
}

const MOTIF_NAME: Record<MotifId, string> = {
  garis: 'garis',
  titik: 'titik',
  gelombang: 'gelombang',
  tumpal: 'tumpal',
  daun: 'daun',
};

function MotifIcon({ id }: { id: MotifId }) {
  return (
    <svg viewBox="0 0 40 24" aria-hidden>
      {[0, 1].map((n) =>
        MOTIF_ART[id].map((s, i) => {
          const d = s.pts.map(([u, v], k) => `${k ? 'L' : 'M'}${((u + n) * 20).toFixed(1)} ${(24 - (0.08 + v * 0.84) * 24).toFixed(1)}`).join('');
          return s.fill ? (
            <path key={`${n}-${i}`} d={`${d}Z`} fill="#fff6e3" />
          ) : (
            <path key={`${n}-${i}`} d={d} fill="none" stroke="#fff6e3" strokeWidth={(s.width ?? 0.1) * 20} strokeLinejoin="round" strokeLinecap="round" />
          );
        }),
      )}
    </svg>
  );
}

function MotifTools({ bench: b, onDone }: { bench: Bench; onDone: () => void }) {
  const [sel, setSel] = useState(b.motif);
  return (
    <div className="pt-panel">
      <div className="pt-swatches">
        {MOTIFS.map((m) => (
          <button
            key={m}
            type="button"
            className={`pt-swatch pt-swatch--motif${sel === m ? ' pt-swatch--on' : ''}`}
            aria-label={`Motif ${MOTIF_NAME[m]}`}
            aria-pressed={sel === m}
            data-motif={m}
            onClick={() => {
              sfx('tap');
              b.motif = m;
              setSel(m);
            }}
          >
            <MotifIcon id={m} />
          </button>
        ))}
      </div>
      <div className="pt-tools">
        <IconButton icon="undo" label="Batalkan motif terakhir" onClick={() => undo(b)} />
        <DoneButton onClick={onDone} />
      </div>
    </div>
  );
}

/* ================================================================== */
/*  Pot diam: gelembung pemesan, tungku, rak                          */
/* ================================================================== */

/** Pot yang digambar sekali; digambar ulang kalau kotaknya berubah ukuran. */
function PotPic({ pot, className, unitsH, spin = 0.6 }: { pot: Pot; className?: string; unitsH?: number; spin?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!;
    const paint = () => {
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (!w || !h) return;
      const ctx = sizeCanvas(c, w, h);
      ctx.clearRect(0, 0, w, h);
      // Alasnya selalu di dasar kotak, supaya pot-pot di rak berdiri sejajar.
      const v = fitView(w, h, unitsH ?? pot.h, 1, 1);
      drawPot(ctx, { ...v, baseY: h - 2 - pot.r[0]! * TILT * v.s }, pot, { spin });
    };
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(c);
    return () => ro.disconnect();
  }, [pot, unitsH, spin]);
  return <canvas ref={ref} className={className} aria-hidden />;
}

function Order({ customer, step }: { customer: string; step: PotteryStep }) {
  const [pot] = useState(() => {
    const s = step.kind === 'bentuk' && step.mode === 'contoh' ? POT_SHAPES[step.shape] : POT_SHAPES.vas;
    return { ...newPot(s.p, s.h), fired: true };
  });
  return (
    <div className="pt-order" aria-hidden>
      <ItemPic id={customer} className="pt-order__img" fallbackClassName="pt-order__emoji" />
      <span className="pt-order__bubble">
        <PotPic pot={pot} className="pt-order__pot" />
      </span>
    </div>
  );
}

type KilnPhase = 'siap' | 'masuk' | 'bakar' | 'jadi';

function Kiln({ pot, later, onDone }: { pot: Pot; later: (ms: number, run: () => void) => void; onDone: () => void }) {
  const [phase, setPhase] = useState<KilnPhase>('siap');
  const [cooked] = useState(() => ({ ...clonePot(pot), fired: true }));
  const [raw] = useState(() => clonePot(pot));
  const kilnRef = useRef<HTMLDivElement>(null);
  const potRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ id: number; x0: number; y0: number; x: number; y: number; raf: number } | null>(null);
  const started = useRef(false);

  useEffect(() => {
    primeTones([TING]);
    return () => {
      if (drag.current) cancelAnimationFrame(drag.current.raf);
      drag.current = null;
    };
  }, []);

  function fire() {
    if (started.current) return;
    started.current = true;
    sfx('tick');
    setPhase('masuk');
    later(650, () => setPhase('bakar'));
    later(2750, () => {
      pot.fired = true;
      setPhase('jadi');
      playTone(TING);
      const r = kilnRef.current?.getBoundingClientRect();
      if (r) sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 12);
    });
    later(4300, onDone);
  }

  function move(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.x = e.clientX;
    d.y = e.clientY;
    if (!d.raf)
      d.raf = requestAnimationFrame(() => {
        d.raf = 0;
        if (potRef.current && drag.current === d) potRef.current.style.transform = `translate(${d.x - d.x0}px, ${d.y - d.y0}px)`;
      });
  }

  function drop(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    cancelAnimationFrame(d.raf);
    drag.current = null;
    if (potRef.current) potRef.current.style.transform = '';
    const r = kilnRef.current!.getBoundingClientRect();
    const tapped = Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8;
    const inKiln = e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20;
    if (e.type === 'pointerup' && (tapped || inKiln)) fire();
  }

  return (
    <div className="pt-kilnroom" data-phase={phase}>
      <div ref={kilnRef} className={`pt-kiln pt-kiln--${phase}`}>
        <svg viewBox="0 0 200 200" className="pt-kiln__body" aria-hidden>
          <rect x="128" y="0" width="30" height="44" rx="5" fill="#a35a3c" />
          <rect x="122" y="0" width="42" height="11" rx="5" fill="#874629" />
          <path d="M10 194 V96 Q10 26 100 26 Q190 26 190 96 V194 Z" fill="#c97650" stroke="#874629" strokeWidth="5" />
          <g stroke="#a35a3c" strokeWidth="3" strokeLinecap="round">
            <path d="M22 92 h24 M56 62 h26 M118 60 h28 M154 92 h26 M18 126 h20 M162 126 h22 M18 160 h20 M162 160 h22 M84 42 h30" />
          </g>
          <path d="M44 194 V112 Q44 64 100 64 Q156 64 156 112 V194 Z" fill="#3d1d12" stroke="#874629" strokeWidth="6" />
          <rect x="2" y="188" width="196" height="12" rx="5" fill="#874629" />
        </svg>
        <span className="pt-kiln__glow" aria-hidden />
        {phase !== 'siap' && <PotPic pot={phase === 'jadi' ? cooked : raw} unitsH={H_MAX} className="pt-kiln__pot" />}
        <span className="pt-kiln__door" aria-hidden />
      </div>
      <button
        ref={potRef}
        type="button"
        className={`pt-carry${phase === 'siap' ? '' : ' pt-carry--gone'}`}
        aria-label="Masukkan pot ke tungku"
        disabled={phase !== 'siap'}
        onPointerDown={(e) => {
          if (drag.current) return;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* jari sudah terangkat */
          }
          drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, raf: 0 };
        }}
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={drop}
        onClick={(e) => {
          if (e.detail === 0) fire();
        }}
      >
        <PotPic pot={raw} unitsH={H_MAX} className="pt-carry__pot" />
      </button>
    </div>
  );
}

function Shelf({ current, onDone }: { current: number; onDone: () => void }) {
  // Karya yang hilang (halaman dimuat ulang) diganti pot contoh; di rak semuanya matang.
  const [pots] = useState(() =>
    Array.from({ length: current + 1 }, (_, i) => {
      const own = shelf.get(i);
      return { own: !!own, pot: own ? { ...clonePot(own), fired: true } : samplePot(i) };
    }),
  );
  useEffect(() => {
    sfx('tick');
  }, []);
  const rows = [pots.slice(0, 4), pots.slice(4)];
  return (
    <>
      <div className="pt-shelf" role="img" aria-label="Rak gerabah">
        {rows.map((row, k) => (
          <div key={k} className="pt-shelf__row">
            {row.map(({ pot, own }, i) => {
              const slot = k * 4 + i;
              return (
                <span key={slot} className={`pt-shelf__cell${slot === current ? ' pt-shelf__cell--new' : ''}`} data-own={own ? 1 : 0}>
                  <PotPic pot={pot} unitsH={H_MAX} className="pt-shelf__pot" spin={slot * 0.7} />
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div className="pt-tools">
        <DoneButton onClick={onDone} label="Selesai" />
      </div>
    </>
  );
}
