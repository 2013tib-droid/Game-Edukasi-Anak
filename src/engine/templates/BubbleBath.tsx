import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { TemplateProps } from '@/engine/core/GameShell';
import {
  BATH_BODY,
  DECOR,
  REST_MS,
  friendsOf,
  isVehicle,
  stageLine,
  type BathWho,
  type DecorId,
} from '@/engine/core/bath';
import { bathLoop, bathPlop, primeBathSounds } from '@/engine/audio/bathSounds';
import { sfx, speak } from '@/engine/audio/sound';
import { BathPainter, type Rect, type WashStage } from '@/engine/ui/bathPainter';
import { BathTool, BigBubble, DecorArt, HintHand } from '@/engine/ui/BathArt';
import { ITEMS, itemImageUrl } from '@/engine/ui/items';
import { buzz, sparkleAt } from '@/engine/ui/juice';
import Scene from '@/engine/ui/Scene';
import '@/engine/ui/bubble-bath.css';

/**
 * MANDI BUSA (`bubble-bath`): gosok → siram → handuk → hias. Aturannya di
 * `core/bath.ts`, semua yang bergerak digambar `ui/bathPainter.ts`; komponen
 * ini cuma mengurus urutan tahap, kalimat, dan hiasan.
 *
 * REFRESHING, bukan soal: `onWrong` tidak pernah dipanggil, tidak ada tombol
 * yang bisa ditekan "keliru", dan selesai selalu berarti tiga bintang.
 */

type Placed = Partial<Record<DecorId, { x: number; y: number }>>;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Seni yang gagal dimuat: emojinya digambar ke canvas supaya tetap bisa dimandikan. */
function emojiBody(who: BathWho): HTMLCanvasElement {
  const [w, h] = BATH_BODY[who].size;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.font = `${Math.min(w, h) * 0.8}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ITEMS[who]?.emoji ?? '🫧', w / 2, h / 2);
  return c;
}

export default function BubbleBath({ level, onCorrect, setRepeat }: TemplateProps<'bubble-bath'>) {
  const { data } = level;
  const friends = friendsOf(data);
  const [friend, setFriend] = useState(0);
  const [stageIx, setStageIx] = useState(0);
  const [won, setWon] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const who = friends[friend]!;
  const stage = data.stages[stageIx]!;
  const hasDecor = data.stages.includes('hias');
  const line = won ? (level.cheer ?? level.narration) : stageLine(who, stage, friend);

  // Kalimat pembuka level dibacakan shell; sisanya di sini.
  const opening = friend === 0 && stageIx === 0;
  useEffect(() => {
    if (!won && !opening) speak(line);
    setRepeat(() => speak(line));
  }, [line, opening, won, setRepeat]);
  useEffect(() => () => setRepeat(null), [setRepeat]);

  const [rect, setRect] = useState<Rect | null>(null);
  const [fallback, setFallback] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const underRef = useRef<HTMLCanvasElement>(null);
  const coverRef = useRef<HTMLCanvasElement>(null);
  const sparkRef = useRef<HTMLCanvasElement>(null);
  const toolRef = useRef<HTMLDivElement>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const bigRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const painter = useRef<BathPainter | null>(null);
  const timers = useRef(new Set<number>());
  const after = useCallback((ms: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }, []);
  useEffect(() => {
    const pending = timers.current;
    const release = primeBathSounds();
    return () => {
      release();
      bathLoop(null, true);
      pending.forEach((id) => window.clearTimeout(id));
      pending.clear();
    };
  }, []);

  /** Mainkan satu gerakan badan (`geli` dipasang terpisah). */
  const react = (name: 'hop' | 'shake') => {
    const el = bodyRef.current;
    if (!el) return;
    el.classList.remove('bb-body--hop', 'bb-body--shake');
    void el.offsetWidth;
    el.classList.add(`bb-body--${name}`);
  };

  const finishFriend = () => {
    const end = () => {
      react('hop');
      if (friend + 1 < friends.length) {
        // Teman pertama pulang bersih, yang berikutnya masuk.
        after(REST_MS, () => setLeaving(true));
        after(REST_MS + 420, () => {
          setLeaving(false);
          setReady(false);
          setRect(null);
          setStageIx(0);
          setFriend(friend + 1);
        });
        return;
      }
      setWon(true);
      onCorrect();
    };
    const last = data.stages[data.stages.length - 1]!;
    // Berakhir sesudah gosok/siram: busa & airnya beterbangan dulu, supaya
    // hewannya benar-benar terlihat bersih saat pujiannya dibacakan.
    if (last === 'gosok' || last === 'siram') {
      react('shake');
      painter.current?.shed(end);
    } else end();
  };

  const stageDone = () => {
    buzz(18);
    const el = stageRef.current?.getBoundingClientRect();
    if (el && rect) sparkleAt(el.left + rect.x + rect.w / 2, el.top + rect.y + rect.h * 0.4, 8);
    if (stageIx + 1 >= data.stages.length) {
      after(260, finishFriend);
      return;
    }
    react(stage === 'siram' ? 'shake' : 'hop');
    after(REST_MS, () => setStageIx(stageIx + 1));
  };
  const doneRef = useRef(stageDone);
  doneRef.current = stageDone;
  const stageNow = useRef(stage);
  stageNow.current = stage;

  /* Satu pelukis per teman. */
  useEffect(() => {
    const [under, cover, spark] = [underRef.current, coverRef.current, sparkRef.current];
    const box = stageRef.current;
    if (!under || !cover || !spark || !box) return;
    let gone = false;
    const place = (el: HTMLElement | null, x: number, y: number) => {
      if (el) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };
    const p = new BathPainter({ under, cover, spark }, who, data.seed + friend * 7919, bigRef.current, reducedMotion(), hasDecor ? 32 : 16, {
      onProgress: (v) => {
        const bar = barRef.current;
        if (!bar) return;
        bar.style.setProperty('--p', v.toFixed(3));
        bar.setAttribute('aria-valuenow', String(Math.floor(v * 100)));
      },
      onDone: () => doneRef.current(),
      onRub: (on) => {
        bodyRef.current?.classList.toggle('bb-body--rub', on);
        const s = stageNow.current;
        bathLoop(on && s !== 'hias' ? s : null);
      },
      onTool: (x, y, held) => {
        const t = toolRef.current;
        if (!t) return;
        t.classList.toggle('bb-tool--held', held);
        place(t, x, y);
      },
      onHint: (at) => {
        const h = handRef.current;
        if (!h) return;
        h.classList.toggle('bb-hand--on', !!at);
        if (at) place(h, at.x, at.y);
      },
      onPop: (x, y) => {
        bathPlop();
        const r = box.getBoundingClientRect();
        sparkleAt(r.left + x, r.top + y, 6);
      },
    });
    painter.current = p;
    const fit = () => {
      const r = p.layout(box.clientWidth, box.clientHeight);
      setRect({ ...r });
    };
    let watch: ResizeObserver | null = null;
    const go = (src: HTMLImageElement | HTMLCanvasElement) => {
      if (gone) return;
      p.setBody(src);
      fit();
      watch = new ResizeObserver(() => {
        if (!gone) fit();
      });
      watch.observe(box);
      setReady(true);
    };
    const img = new Image();
    img.onload = () => go(img);
    img.onerror = () => {
      if (gone) return;
      const c = emojiBody(who);
      setFallback(c.toDataURL());
      go(c);
    };
    setFallback(null);
    img.src = itemImageUrl(who);
    return () => {
      gone = true;
      watch?.disconnect();
      p.destroy();
      painter.current = null;
      bathLoop(null, true);
    };
    // Satu pelukis per teman — tahapnya diganti efek di bawah.
  }, [who, friend, data.seed, hasDecor]);

  useEffect(() => {
    if (!ready || !painter.current) return;
    if (stage === 'hias') painter.current.rest();
    else painter.current.begin(stage);
  }, [ready, stage, friend]);

  /* ---------- Jari di panggung ---------- */
  const washing = stage !== 'hias' && !won;
  const at = (e: ReactPointerEvent): [number, number] => {
    const r = stageRef.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const down = (e: ReactPointerEvent) => {
    if (!washing || !ready) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pointer sudah dilepas */
    }
    painter.current?.down(e.pointerId, ...at(e));
  };
  const move = (e: ReactPointerEvent) => {
    if (!washing) return;
    const r = stageRef.current!.getBoundingClientRect();
    const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const c of all.length ? all : [e.nativeEvent]) painter.current?.move(e.pointerId, c.clientX - r.left, c.clientY - r.top);
  };
  const up = (e: ReactPointerEvent) => painter.current?.up(e.pointerId);

  /* ---------- Hiasan ---------- */
  const [placed, setPlaced] = useState<Placed>({});
  const [held, setHeld] = useState<DecorId | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const grab = useRef<{ id: DecorId; pid: number; x0: number; y0: number; moved: boolean; from: 'tray' | 'body' } | null>(null);
  const face = BATH_BODY[who].face;
  const size = BATH_BODY[who].size;
  const decorW = (id: DecorId) => (face && rect ? DECOR[id].place(face, size).w * rect.w : 60);

  const startDecor = (id: DecorId, from: 'tray' | 'body') => (e: ReactPointerEvent) => {
    if (won || grab.current || (from === 'tray' && placed[id])) return;
    e.stopPropagation();
    grab.current = { id, pid: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, from };
    if (from === 'body') sfx('tap');
  };
  // Dipasang di window: jari yang keluar panggung tetap bisa melepas.
  useEffect(() => {
    if (stage !== 'hias' || won) return;
    const onMove = (e: PointerEvent) => {
      const g = grab.current;
      if (!g || g.pid !== e.pointerId) return;
      if (!g.moved && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 8) return;
      if (!g.moved) {
        g.moved = true;
        setHeld(g.id);
      }
      if (ghost.current) ghost.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    };
    const drop = (e: PointerEvent) => {
      const g = grab.current;
      if (!g || g.pid !== e.pointerId) return;
      grab.current = null;
      setHeld(null);
      const box = stageRef.current?.getBoundingClientRect();
      if (!box || !rect || !face) return;
      if (e.type === 'pointercancel') return;
      if (!g.moved) {
        // Cukup diketuk: langsung mendarat di tempat yang pantas.
        if (g.from !== 'tray') return;
        const spot = DECOR[g.id].place(face, size);
        setPlaced((p) => ({ ...p, [g.id]: { x: spot.x, y: spot.y } }));
        stick(box.left + rect.x + spot.x * rect.w, box.top + rect.y + spot.y * rect.h);
        return;
      }
      const inside = e.clientX > box.left && e.clientX < box.right && e.clientY > box.top && e.clientY < box.bottom;
      setPlaced((p) => {
        const next = { ...p };
        // Diseret keluar panggung = dilepas, kembali ke baki.
        if (inside) next[g.id] = { x: (e.clientX - box.left - rect.x) / rect.w, y: (e.clientY - box.top - rect.y) / rect.h };
        else delete next[g.id];
        return next;
      });
      if (inside) stick(e.clientX, e.clientY);
      else sfx('tap');
    };
    const stick = (x: number, y: number) => {
      bathPlop();
      buzz(14);
      sparkleAt(x, y, 6);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
    };
  }, [stage, won, rect, face, size]);

  const art = (id: DecorId) => {
    const w = decorW(id);
    return { width: w, height: w / DECOR[id].ar };
  };

  return (
    <div
      className={`bb-wrap${hasDecor ? ' bb-wrap--decor' : ''}`}
      data-stage={won ? 'won' : stage}
      data-friend={friend}
      data-ready={ready ? '1' : undefined}
    >
      <Scene id={data.scene ?? 'rumah'} />
      <p className="bb-prompt">{line}</p>
      <div
        ref={stageRef}
        className={`bb-stage${washing ? ' bb-stage--wash' : ''}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        role="img"
        aria-label={`${ITEMS[who]?.label ?? 'Teman'} sedang mandi`}
      >
        {rect && <div className="bb-puddle" style={{ top: Math.min(rect.y + rect.h * 0.9, (stageRef.current?.clientHeight ?? 0) - 40) }} />}
        <div key={friend} className={`bb-enter${leaving ? ' bb-enter--out' : ''}`}>
          <div ref={bodyRef} className={`bb-body${isVehicle(who) ? ' bb-body--car' : ''}`}>
            {rect && (
              <img
                className="bb-pic"
                src={fallback ?? itemImageUrl(who)}
                alt=""
                draggable={false}
                style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
              />
            )}
            <canvas ref={underRef} className="bb-canvas" />
            <canvas ref={coverRef} className="bb-canvas" />
            {rect &&
              face &&
              (Object.keys(placed) as DecorId[]).map((id) => {
                const spot = placed[id]!;
                const { rot } = DECOR[id].place(face, size);
                return (
                  <button
                    key={id}
                    type="button"
                    className={`bb-on${held === id ? ' bb-on--held' : ''}`}
                    data-on={id}
                    aria-label={DECOR[id].label}
                    style={{ left: rect.x + spot.x * rect.w, top: rect.y + spot.y * rect.h, ...art(id), rotate: `${rot.toFixed(1)}deg` }}
                    onPointerDown={startDecor(id, 'body')}
                  >
                    <DecorArt id={id} />
                  </button>
                );
              })}
          </div>
        </div>
        <canvas ref={sparkRef} className="bb-spark" />
        <div ref={bigRef} className="bb-big">
          <BigBubble />
        </div>
        {washing && ready && (
          <div key={`${friend}-${stage}`} ref={toolRef} className={`bb-tool bb-tool--${stage}`}>
            <div className="bb-tool__art">
              <BathTool stage={stage as WashStage} />
            </div>
          </div>
        )}
        <div ref={handRef} className="bb-hand">
          <div className="bb-hand__art">
            <HintHand />
          </div>
        </div>
      </div>
      <div className="bb-foot">
        {stage === 'hias' ? (
          <div className="bb-tray">
            {(data.decor ?? []).map((id) => (
              <button
                key={id}
                type="button"
                className={`bb-decor${placed[id] || held === id ? ' bb-decor--used' : ''}`}
                data-decor={id}
                aria-label={DECOR[id].label}
                disabled={won}
                onPointerDown={startDecor(id, 'tray')}
              >
                <DecorArt id={id} />
              </button>
            ))}
            <button
              type="button"
              className="bb-done"
              disabled={won}
              onClick={() => {
                sfx('tap');
                finishFriend();
              }}
            >
              <svg viewBox="0 0 30 30" className="bb-done__icon" aria-hidden>
                <path d="M6 16 L12.5 22.5 L25 8" fill="none" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Selesai
            </button>
          </div>
        ) : (
          <div ref={barRef} className="bb-bar" role="progressbar" aria-label="Kemajuan mandi" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
            <div className="bb-bar__track">
              <div className="bb-bar__fill" />
            </div>
            <div className="bb-bar__slide">
              <div className="bb-bar__bubble">
                <BigBubble />
              </div>
            </div>
          </div>
        )}
      </div>
      {held &&
        createPortal(
          <div ref={ghost} className="bb-ghost" style={grab.current ? { transform: `translate(${grab.current.x0}px, ${grab.current.y0}px)` } : undefined}>
            <div className="bb-ghost__art" style={art(held)}>
              <DecorArt id={held} />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
