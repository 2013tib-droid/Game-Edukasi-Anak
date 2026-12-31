import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import {
  CATCH_LINES,
  GOLD,
  createCatch,
  laneX,
  layoutFor,
  poolItems,
  stepCatch,
  tapButterfly,
  type CatchLayout,
  type CatchState,
} from '@/engine/core/catchFall';
import { speakNext } from '@/engine/audio/sound';
import { playTone, primeTones, stopTone, type ToneSpec } from '@/engine/audio/tones';
import { buzz, sparkleAt } from '@/engine/ui/juice';
import { BasketBack, BasketFront, BranchArt, ButterflyArt, CloudArt, GoldFruit, GrassArt, LeavesArt } from '@/engine/ui/CatchArt';
import ItemPic from '@/engine/ui/ItemPic';
import Scene from '@/engine/ui/Scene';
import '@/engine/ui/catch-fall.css';

/**
 * TANGKAP BUAH (`catch-fall`). Kontrak data & SELURUH aturannya
 * `core/catchFall.ts`; berkas ini cuma menggambar dan mendengarkan jari.
 *
 * - Jari di mana pun pada panggung menggeser keranjang (tombol panah juga).
 * - Tak ada yang bisa salah: `onWrong` tidak pernah dipanggil. Buah yang lolos
 *   dipungut ayam; buah yang bukan pesanan memantul "boing".
 * - SATU loop rAF menulis `transform` langsung ke DOM. Kolam elemennya tetap
 *   (`poolItems`), tiap elemen memegang satu gambar seumur level. State React
 *   cuma berubah saat buah tertangkap (tumpukan + bayangan di atas).
 */

/** Pentatonik: tangkapan beruntun = nada makin tinggi, tak pernah sumbang. */
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
const note = (streak: number): ToneSpec => {
  const n = Math.max(1, streak) - 1;
  return { kind: 'tangkap', hz: SCALE[n < SCALE.length ? n : 6 + (n % 3)]!, gain: 0.7 };
};
const BOING: ToneSpec = { kind: 'boing', hz: 180, gain: 0.7 };
const TWINKLE: ToneSpec = { kind: 'kerlip', hz: 784, gain: 0.7 };

interface Geo extends CatchLayout {
  w: number;
  h: number;
  /** Tepi kiri daerah main di dalam panggung. */
  ox: number;
  hangY: number;
  rimY: number;
  groundY: number;
  basketH: number;
  topH: number;
}

function geometry(w: number, h: number): Geo {
  const l = layoutFor(w, h);
  const basketH = Math.round(l.basketPx * 0.62);
  const topH = Math.round(Math.max(46, Math.min(104, h * 0.17)));
  const rim = h - 8 - basketH;
  return {
    ...l,
    w,
    h,
    ox: (w - l.play) / 2,
    basketH,
    topH,
    hangY: topH * 0.9,
    rimY: rim - l.fruitPx * 0.12,
    groundY: h - 10 - l.fruitPx * 0.44,
  };
}

/** Tempat buah ke-i di tumpukan keranjang (persen keranjang): 5 · 4 · 3 · 2. */
function pileSpot(i: number): { left: number; top: number; tilt: number } {
  const rows = [5, 4, 3, 2];
  let row = 0;
  let k = i;
  while (row < rows.length - 1 && k >= rows[row]!) {
    k -= rows[row]!;
    row += 1;
  }
  const n = rows[row]!;
  // Dari tengah ke tepi, supaya tumpukannya selalu berbentuk gunung.
  const order = Array.from({ length: n }, (_, c) => c).sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2));
  const col = order[k % n]!;
  return { left: 50 + (col - (n - 1) / 2) * 16.5, top: 12 - row * 19, tilt: ((i * 47) % 40) - 20 };
}

function reducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function Pic({ item, className }: { item: string; className: string }) {
  if (item === GOLD) return <GoldFruit className={className} />;
  return <ItemPic id={item} className={className} fallbackClassName={`${className} tb-emoji`} />;
}

export default function CatchFall({ level, onCorrect }: TemplateProps<'catch-fall'>) {
  const data = level.data;
  const pool = useMemo(() => poolItems(data), [data]);
  const calm = useMemo(reducedMotion, []);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [caught, setCaught] = useState<string[]>([]);

  const stageRef = useRef<HTMLDivElement>(null);
  const fruitRefs = useRef<(HTMLDivElement | null)[]>([]);
  const laneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const basketRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const chickenRef = useRef<HTMLDivElement>(null);
  const butterflyRef = useRef<HTMLDivElement>(null);

  const sim = useRef<CatchState | null>(null);
  const geoRef = useRef<Geo | null>(null);
  const finger = useRef<number | null>(null);
  const pointer = useRef<{ id: number; hold: number | null } | null>(null);
  const left = useRef(0);
  const key = useRef(0);
  /** Bingkai lalu digeser tombol panah — begitu dilepas, keranjang berhenti. */
  const keyMoved = useRef(false);
  const finish = useRef(onCorrect);
  finish.current = onCorrect;
  const ready = geo !== null;

  // Ukuran panggung (juga saat HP diputar di tengah permainan).
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return;
      left.current = r.left;
      const g = geometry(r.width, r.height);
      geoRef.current = g;
      if (sim.current) sim.current.layout = g;
      setGeo(g);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Tombol panah (laptop / keyboard tablet).
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        key.current = e.key === 'ArrowLeft' ? -1 : 1;
        touched();
        e.preventDefault();
      } else if (e.key === ' ' && sim.current?.butterfly.on) {
        catchButterfly();
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') key.current = 0;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    primeTones([...SCALE.map((_, i) => note(i + 1)), BOING, ...(data.gold || data.butterfly ? [TWINKLE] : [])]);
    return stopTone;
  }, [data]);

  // Permainannya.
  useEffect(() => {
    const first = geoRef.current;
    const stage = stageRef.current;
    if (!ready || !first || !stage) return;
    const s = createCatch(data, first, calm);
    sim.current = s;
    stage.dataset.wind = data.wind && !calm ? String(s.windDir) : '';
    const shown: string[] = [];
    let raf = 0;
    let last = 0;
    let after = 0; // lama sesudah keranjang penuh
    let timer = 0;
    let saidGold = false;
    let saidButterfly = false;

    /** Titik layar bibir keranjang (untuk percikan). */
    const rimPoint = () => {
      const g = geoRef.current!;
      const r = stage.getBoundingClientRect();
      return { x: r.left + g.ox + s.basket * g.play, y: r.top + g.rimY };
    };
    const bump = (big: boolean) => {
      if (calm) return;
      bodyRef.current?.animate?.(
        [
          { transform: 'scale(1, 1)' },
          { transform: big ? 'scale(1.14, 0.8)' : 'scale(1.08, 0.88)', offset: 0.3 },
          { transform: 'scale(0.97, 1.06)', offset: 0.65 },
          { transform: 'scale(1, 1)' },
        ],
        { duration: big ? 420 : 280, easing: 'ease-out' },
      );
    };

    const draw = () => {
      const g = geoRef.current!;
      const toY = (y: number) => (y <= 1 ? g.hangY + y * (g.rimY - g.hangY) : g.rimY + (y - 1) * (g.groundY - g.rimY));
      s.fruits.forEach((f, i) => {
        const el = fruitRefs.current[i];
        if (!el) return;
        if (shown[i] !== f.phase) {
          // Hanya saat fasenya berganti — bukan tiap bingkai.
          if (f.phase === 'idle') el.style.visibility = 'hidden';
          else if (!shown[i] || shown[i] === 'idle') el.style.visibility = 'visible';
          el.dataset.phase = f.phase;
          el.dataset.x = String(Math.round(left.current + g.ox + f.landX * g.play));
          el.dataset.due = String(Math.round(f.due));
          shown[i] = f.phase;
        }
        if (f.phase === 'idle') return;
        let px = g.ox + f.x * g.play;
        let py = toY(f.y);
        let rot = 0;
        let scale = 1;
        if (f.phase === 'rustle') {
          const u = Math.min(1, f.t / 550);
          scale = 0.35 + 0.65 * u;
          py -= (1 - u) * g.topH * 0.3;
          rot = calm ? 0 : Math.sin(f.t / 45) * 7 * u;
        } else if (f.phase === 'fall') {
          rot = calm ? 0 : Math.sin(f.t / 260) * 9 * f.dir;
        } else if (f.phase === 'rain') {
          rot = f.t * 0.25;
          scale = 0.9;
        } else if (f.phase === 'boing') {
          rot = f.t * 0.6 * Math.sign(f.landX - f.fromX || 1);
        } else if (f.phase === 'caught') {
          const u = Math.min(1, f.t / 220);
          px += (g.ox + s.basket * g.play - px) * u;
          py += g.basketH * 0.25 * u;
          scale = 1 - 0.45 * u;
        } else if (f.phase === 'ground') {
          // Memantul pelan di rumput.
          py -= calm ? 0 : Math.abs(Math.sin(f.t / 120)) * 24 * Math.exp(-f.t / 260);
          rot = f.dir * 12;
        } else if (f.phase === 'picked') {
          const u = Math.min(1, f.t / 320);
          py -= u * g.fruitPx * 0.35;
          scale = 1 - 0.85 * u;
        }
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      });
      if (basketRef.current) basketRef.current.style.transform = `translate3d(${(g.ox + s.basket * g.play).toFixed(1)}px, 0, 0)`;
      if (chickenRef.current) {
        const c = s.chicken;
        const running = c.goal >= 0 && c.busy <= 0;
        const hop = running && !calm ? Math.abs(Math.sin(s.now / 75)) * 9 : 0;
        const nod = c.busy > 0 ? 24 * Math.sin((c.busy / 440) * Math.PI) : running ? Math.sin(s.now / 75) * 5 : 0;
        chickenRef.current.style.transform = `translate3d(${(g.ox + c.x * g.play).toFixed(1)}px, ${(-hop).toFixed(1)}px, 0) scaleX(${c.dir}) rotate(${nod.toFixed(1)}deg)`;
      }
      const b = butterflyRef.current;
      if (b) {
        if (s.butterfly.on) {
          b.style.transform = `translate3d(${(g.ox + s.butterfly.x * g.play).toFixed(1)}px, ${toY(s.butterfly.y).toFixed(1)}px, 0)`;
        }
        const on = s.butterfly.on ? '1' : '';
        if (b.dataset.on !== on) b.dataset.on = on;
      }
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(50, now - last) : 16;
      last = now;
      if (key.current) finger.current = Math.max(0, Math.min(1, s.basket + key.current * 0.22));
      else if (finger.current !== null && pointer.current === null && keyMoved.current) finger.current = s.basket;
      keyMoved.current = key.current !== 0;
      for (const e of stepCatch(s, dt, finger.current)) {
        if (e.type === 'spawn') {
          if (!calm) {
            laneRefs.current[e.lane]?.animate?.(
              [
                { transform: 'translate(-50%, 0) rotate(0deg)' },
                { transform: 'translate(-50%, 3px) rotate(-5deg)' },
                { transform: 'translate(-50%, -1px) rotate(5deg)' },
                { transform: 'translate(-50%, 4px) rotate(-4deg)' },
                { transform: 'translate(-50%, 0) rotate(0deg)' },
              ],
              { duration: 620, easing: 'ease-in-out' },
            );
          }
        } else if (e.type === 'catch') {
          setCaught((c) => [...c, e.item]);
          playTone(e.item === GOLD ? TWINKLE : note(e.streak));
          bump(e.item === GOLD);
          buzz(12);
          const p = rimPoint();
          sparkleAt(p.x, p.y, e.item === GOLD ? 12 : 4);
        } else if (e.type === 'boing') {
          playTone(BOING);
          bump(false);
        } else if (e.type === 'gold') {
          stage.dataset.rain = '1';
        } else if (e.type === 'rain-end') {
          stage.dataset.rain = '';
        } else if (e.type === 'wide-end') {
          stage.dataset.wide = '';
        } else if (e.type === 'gold-seen') {
          if (!saidGold) speakNext(CATCH_LINES.gold);
          saidGold = true;
        } else if (e.type === 'butterfly') {
          if (!saidButterfly) speakNext(CATCH_LINES.butterfly);
          saidButterfly = true;
        } else if (e.type === 'done') {
          stage.dataset.done = '1';
          stage.dataset.rain = '';
          const p = rimPoint();
          sparkleAt(p.x, p.y - 20, 14);
          buzz([20, 40, 30]);
          timer = window.setTimeout(() => finish.current(), 800);
        }
      }
      draw();
      if (s.done) after += dt;
      raf = after < 1500 ? requestAnimationFrame(tick) : 0;
    };
    const start = () => {
      last = 0; // waktu selama tab disembunyikan tidak dihitung
      if (!raf && !document.hidden) raf = requestAnimationFrame(tick);
    };
    const visibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
        key.current = 0;
      } else start();
    };
    document.addEventListener('visibilitychange', visibility);
    start();
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      cancelAnimationFrame(raf);
      raf = 0;
      window.clearTimeout(timer);
      sim.current = null;
    };
  }, [data, ready, calm]);

  /** Anak sudah tahu caranya: tangan petunjuk menghilang. */
  function touched() {
    const el = stageRef.current;
    if (el && !el.dataset.touched) el.dataset.touched = '1';
  }

  function catchButterfly() {
    const s = sim.current;
    const g = geoRef.current;
    const stage = stageRef.current;
    if (!s || !g || !stage) return;
    const { x, y } = s.butterfly;
    if (!tapButterfly(s)) return;
    stage.dataset.wide = '1';
    playTone(TWINKLE);
    buzz(16);
    const r = stage.getBoundingClientRect();
    sparkleAt(r.left + g.ox + x * g.play, r.top + g.hangY + y * (g.rimY - g.hangY), 8);
  }

  /** Jari di atas kupu-kupu? Daerahnya sengaja lebih besar dari gambarnya. */
  function onButterfly(e: ReactPointerEvent, radius: number): boolean {
    const s = sim.current;
    const g = geoRef.current;
    const r = stageRef.current?.getBoundingClientRect();
    if (!s?.butterfly.on || !g || !r) return false;
    const bx = r.left + g.ox + s.butterfly.x * g.play;
    const by = r.top + g.hangY + s.butterfly.y * (g.rimY - g.hangY);
    return Math.hypot(e.clientX - bx, e.clientY - by) <= radius;
  }

  const at = (clientX: number) => {
    const g = geoRef.current!;
    return (clientX - left.current - g.ox) / g.play;
  };

  function handleDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!geoRef.current) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    touched();
    if (onButterfly(e, 52)) {
      catchButterfly();
      // Ketukan ini untuk kupu-kupu: keranjang baru ikut kalau jarinya digeser.
      if (!pointer.current) pointer.current = { id: e.pointerId, hold: e.clientX };
      return;
    }
    pointer.current = { id: e.pointerId, hold: null };
    finger.current = at(e.clientX);
  }

  function handleMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!geoRef.current) return;
    const p = pointer.current;
    // Tetikus menggeser keranjang tanpa ditekan; jari cukup yang terakhir turun.
    if (p ? p.id !== e.pointerId : e.pointerType !== 'mouse') return;
    if (p && p.hold !== null) {
      if (Math.abs(e.clientX - p.hold) < 10) return;
      p.hold = null;
    }
    touched();
    finger.current = at(e.clientX);
    if (onButterfly(e, 38)) catchButterfly();
  }

  function handleUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (pointer.current?.id === e.pointerId) pointer.current = null;
  }

  const Clump = data.from === 'awan' ? CloudArt : LeavesArt;
  const ghosts = data.wanted ?? data.fruits;
  const vars = geo
    ? ({
        '--fruit': `${geo.fruitPx}px`,
        '--basket': `${geo.basketPx}px`,
        '--basket-h': `${geo.basketH}px`,
        '--top': `${geo.topH}px`,
        '--clump': `${Math.round(Math.min((geo.play / geo.lanes) * 1.12, geo.topH * 1.6))}px`,
      } as CSSProperties)
    : undefined;

  return (
    <div className="tb-wrap">
      <Scene id={data.scene ?? 'kebun'} />
      <div className="tb-head">
        <p className="game-prompt tb-prompt">
          {data.wanted && (
            <span className="tb-order" aria-hidden>
              {data.wanted.map((w) => (
                <ItemPic key={w} id={w} className="tb-order__pic" fallbackClassName="tb-order__pic tb-emoji" />
              ))}
            </span>
          )}
          <span>{level.narration}</span>
        </p>
        <div className="tb-progress" role="img" aria-label={`Isi keranjang: ${Math.min(caught.length, data.target)} dari ${data.target} buah`} data-caught={caught.length} data-target={data.target}>
          {Array.from({ length: data.target }, (_, i) => {
            const item = caught[i];
            return (
              <span key={item ? `f${i}` : `g${i}`} className={'tb-ghost' + (item ? ' tb-ghost--in' : '')}>
                <Pic item={item ?? ghosts[i % ghosts.length]!} className="tb-ghost__pic" />
              </span>
            );
          })}
        </div>
      </div>
      <div
        ref={stageRef}
        className="tb-stage"
        style={vars}
        role="application"
        aria-label="Geser keranjang ke kiri dan kanan untuk menangkap buah"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
      >
        {geo && (
          <>
            {data.from === 'pohon' && <BranchArt />}
            <div className="tb-canopy" style={{ left: geo.ox, width: geo.play }}>
              {/* Lebih dua di tiap ujung: layar yang lebih lebar dari daerah main. */}
              {Array.from({ length: geo.lanes + 5 }, (_, i) => (
                <div key={`b${i}`} className="tb-clump tb-clump--back" style={{ left: `${((i - 2) / geo.lanes) * 100}%` }}>
                  <Clump dark />
                </div>
              ))}
            </div>
            {data.wind && !calm && (
              <div className="tb-wind" aria-hidden>
                {Array.from({ length: 8 }, (_, i) => (
                  <span key={i} className="tb-leaf" style={{ top: `${8 + i * 10}%`, animationDelay: `${-i * 0.83}s`, animationDuration: `${4.6 + (i % 3) * 1.1}s` }} />
                ))}
              </div>
            )}
            <div className="tb-grass">
              <GrassArt />
            </div>
            <div className="tb-shower" aria-hidden>
              {Array.from({ length: 18 }, (_, i) => (
                <span key={i} style={{ left: `${3 + i * 5.5}%`, animationDelay: `${-((i * 37) % 100) / 100}s` }} />
              ))}
            </div>
            <div ref={chickenRef} className="tb-chicken">
              <ItemPic id="chicken" className="tb-pic" fallbackClassName="tb-pic tb-emoji" />
            </div>
            {pool.map((item, i) => (
              <div
                key={i}
                ref={(el) => {
                  fruitRefs.current[i] = el;
                }}
                className={'tb-fruit' + (item === GOLD ? ' tb-fruit--gold' : '')}
                data-item={item}
              >
                <Pic item={item} className="tb-pic" />
              </div>
            ))}
            <div className="tb-canopy tb-canopy--front" style={{ left: geo.ox, width: geo.play }}>
              {Array.from({ length: geo.lanes }, (_, i) => (
                <div
                  key={`f${i}`}
                  ref={(el) => {
                    laneRefs.current[i] = el;
                  }}
                  className="tb-clump"
                  style={{ left: `${laneX(i, geo.lanes) * 100}%` }}
                >
                  <Clump />
                </div>
              ))}
            </div>
            <div ref={basketRef} className="tb-basket">
              <div ref={bodyRef} className="tb-basket__body">
                <div className="tb-basket__art">
                  <BasketBack />
                </div>
                <div className="tb-pile" aria-hidden>
                  {caught.map((item, i) => {
                    const p = pileSpot(i);
                    return (
                      <span key={i} className="tb-pile__item" style={{ left: `${p.left}%`, top: `${p.top}%`, zIndex: 10 - Math.round(p.top / 19), rotate: `${p.tilt}deg` }}>
                        <Pic item={item} className="tb-pic" />
                      </span>
                    );
                  })}
                </div>
                <div className="tb-basket__art tb-basket__art--front">
                  <BasketFront />
                </div>
              </div>
              <span className="tb-hand" aria-hidden>
                👆
              </span>
            </div>
            <div ref={butterflyRef} className="tb-butterfly" data-on="">
              <ButterflyArt />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
