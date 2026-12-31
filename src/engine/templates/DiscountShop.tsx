import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import {
  MAX_PCT,
  SHOP_LINES,
  SNAP,
  bestPromo,
  cheaper,
  cutFault,
  cutOf,
  cutTarget,
  fillAnswer,
  fillFault,
  lightFirst,
  modalOf,
  netOf,
  partsFor,
  payOf,
  promoFault,
  salesOf,
  tenths,
  tipOf,
  type FillTask,
  type LineId,
  type Offer,
  type ShopStep,
  type ShopTask,
  type Task,
} from '@/engine/core/discount';
import { formatRp } from '@/engine/core/money';
import { sfx, speak } from '@/engine/audio/sound';
import { buzz, sparkleAt } from '@/engine/ui/juice';
import { FracSym } from '@/engine/ui/Fraction';
import ItemPic from '@/engine/ui/ItemPic';
import '@/engine/ui/fraction-kitchen.css';
import '@/engine/ui/discount-shop.css';

/**
 * TOKO DISKON (`discount-shop`). Kontrak data & aturannya `core/discount.ts`.
 *
 * - PITA HARGA: seluruh pita = 100% harga. Gunting memotong dari KIRI, jadi
 *   angka persen di bawahnya langsung = diskonnya (jingga = potongan, hijau
 *   toska = yang dibayar, di mana pun).
 * - `cut`: persen di gunting tampil hanya kalau persennya itu JAWABAN. Di soal
 *   "pasang diskon 30%" tidak ditulis: anak menghitung kotaknya.
 * - `bill` / `weigh` / `sell`: ketik ribuannya di papan angka.
 * - Salah = SENYAP (`onWrong(true)`), akibatnya diperlihatkan (bendera di pita,
 *   harga jadinya), dan kalimatnya menyebut salahnya. Kekecualian: dua kartu
 *   (toko mana, untung/rugi) → overlay biasa.
 * - P2 dihitung ulang tiap langkah (`misses` lokal), teksnya `tipOf`. Baris
 *   petunjuknya selalu punya tempat, supaya tata letak tidak melompat.
 */

const SHOW_MS = 2000;
const PROOF_MS = 1400;

function sparkleOn(el: Element | null) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 12);
}

/** Nilai potongan di atas pita. Tanpa kata "Potongan": berdua dengan harga bayar tak muat di 320 px. */
const minus = (n: number) => `−${formatRp(n)}`;
const kgText = (kg: number) => `${String(tenths(kg) / 10).replace('.', ',')} kg`;

export default function DiscountShop({ level, onCorrect, onWrong, setRepeat, hint }: TemplateProps<'discount-shop'>) {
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
        <div className="td-top">
          {challenge && <span className="td-chip">Tantangan</span>}
          <span className="td-pips" role="img" aria-label={`Langkah ${ix + 1} dari ${steps.length}`}>
            {steps.map((_, i) => (
              <i key={i} className={i < ix ? 'td-pip td-pip--done' : i === ix ? 'td-pip td-pip--now' : 'td-pip'} />
            ))}
          </span>
        </div>
      }
    />
  );
}

interface StepProps {
  step: ShopStep;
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
  /** Akibat dari yang salah sedang diperlihatkan. */
  busy: boolean;
  miss: (line: LineId, back?: () => void) => void;
  missCard: () => void;
  win: (el: Element | null) => void;
  clearNote: () => void;
  layout: (stage: ReactNode, panel: ReactNode, line?: ReactNode) => ReactNode;
}

function StepPlay({ step, first, say, hint: levelHint, setRepeat, onMiss, onDone, top }: StepProps) {
  const [note, setNote] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const hint = Math.min(levelHint, misses >= 3 ? 2 : misses >= 2 ? 1 : 0) as 0 | 1 | 2;
  const won = useRef(false);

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

  const t = step.task;
  const play: Play = {
    hint,
    done,
    busy,
    clearNote: () => setNote(null),
    miss: (line, back) => {
      const text = SHOP_LINES[line];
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
    win: (el) => {
      // Ketukan ganda tak boleh menang dua kali.
      if (won.current) return;
      won.current = true;
      setNote(null);
      setDone(true);
      sfx('correct');
      buzz();
      sparkleOn(el);
      later(onDone, PROOF_MS);
    },
    layout: (stage, panel, line) => (
      <div className="td-wrap" data-kind={t.kind} data-busy={busy || done ? '' : undefined}>
        <div className="td-bg" aria-hidden />
        <div className="td-head">
          {top}
          <p className={`td-prompt${note ? ' td-prompt--note' : ''}`} aria-live="polite">
            {note ?? say}
          </p>
        </div>
        <div className="td-stage">{stage}</div>
        <div className="td-tip">{line ?? (hint >= 1 && !done && tipOf(t, hint as 1 | 2) ? <span className="td-tip__in">{tipOf(t, hint as 1 | 2)}</span> : null)}</div>
        <div className="td-panel">{panel}</div>
      </div>
    ),
  };

  switch (t.kind) {
    case 'cut':
      return <Cut t={t} p={play} />;
    case 'bill':
      return <Bill t={t} p={play} />;
    case 'order':
      return <Order t={t} p={play} />;
    case 'weigh':
      return <Weigh t={t} p={play} />;
    case 'pick':
      return <Pick t={t} p={play} />;
    case 'sell':
      return t.ask === 'verdict' ? <Verdict t={t} p={play} /> : <Sell t={t} p={play} />;
    case 'promo':
      return <Promo t={t} p={play} />;
  }
}

interface TaskProps<K extends ShopTask['kind']> {
  t: Task<K>;
  p: Play;
}

/* ================= bagian bersama ================= */

/** Etalase: barangnya, label harga, dan stiker diskon. */
function Showcase({ item, shop, sticker, children }: { item: string; shop?: string; sticker?: ReactNode; children?: ReactNode }) {
  return (
    <div className="td-show">
      <div className="td-show__pic">
        <ItemPic id={item} className="td-pic" fallbackClassName="td-emoji" />
        {sticker && <span className="td-sticker">{sticker}</span>}
      </div>
      <div className="td-show__tags">
        {shop && <span className="td-shop">{shop}</span>}
        {children}
      </div>
    </div>
  );
}

const Tag = ({ label, children, old, tone }: { label: string; children: ReactNode; old?: boolean; tone?: 'cut' | 'pay' }) => (
  <span className={`td-tag${tone ? ` td-tag--${tone}` : ''}`}>
    <small>{label}</small>
    <b className={old ? 'td-old' : undefined}>{children}</b>
  </span>
);

interface RibbonProps {
  /** Letak gunting (%). */
  pct: number;
  /** Garis pembagi pita. */
  parts: number;
  /** Persen yang tertulis di gunting. */
  read?: string;
  /** Angka tiap 10% tertulis semua (petunjuk). */
  full?: boolean;
  ghost?: number;
  /** Bendera jawaban anak yang keliru. */
  flag?: { at: number; text: string } | null;
  /** Garis modal (Buka Toko). */
  modal?: number;
  left?: ReactNode;
  right?: ReactNode;
  onMove?: (pct: number) => void;
}

/** Pita harga. Kiri gunting = potongan, kanan = yang dibayar. */
function Ribbon({ pct, parts, read, full, ghost, flag, modal, left, right, onMove }: RibbonProps) {
  const bar = useRef<HTMLDivElement>(null);
  const move = (v: number) => onMove?.(Math.max(0, Math.min(MAX_PCT, Math.round(v / SNAP) * SNAP)));
  const track = (e: ReactPointerEvent) => {
    const r = bar.current!.getBoundingClientRect();
    move(((e.clientX - r.left) / r.width) * 100);
  };
  const labels = parts === 4 ? [0, 25, 50, 75, 100] : full ? [0, 20, 40, 60, 80, 100] : [0, 50, 100];
  return (
    <div className="td-ribbon">
      {(left || right) && (
        <div className="td-legend">
          <span className="td-legend__cut">{left}</span>
          <span className="td-legend__pay">{right}</span>
        </div>
      )}
      <div
        ref={bar}
        className={`td-bar${onMove ? ' td-bar--live' : ''}`}
        {...(onMove
          ? {
              role: 'slider',
              tabIndex: 0,
              'aria-label': 'Gunting diskon',
              'aria-valuemin': 0,
              'aria-valuemax': MAX_PCT,
              'aria-valuenow': pct,
              onKeyDown: (e: React.KeyboardEvent) => {
                if (e.key === 'ArrowLeft') move(pct - SNAP);
                if (e.key === 'ArrowRight') move(pct + SNAP);
              },
              onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                track(e);
              },
              onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) track(e);
              },
            }
          : {})}
      >
        <span className="td-bar__cut" style={{ width: `${pct}%` }} />
        {Array.from({ length: parts - 1 }, (_, i) => (
          <i key={i} className="td-bar__line" style={{ left: `${((i + 1) * 100) / parts}%` }} />
        ))}
        {ghost !== undefined && <i className="td-bar__ghost" style={{ left: `${ghost}%` }} />}
        {modal !== undefined && (
          <span className={`td-bar__modal${modal < 25 ? ' td-bar__modal--r' : ''}`} style={{ left: `${modal}%` }}>
            <small>Modal</small>
          </span>
        )}
        {(pct > 0 || onMove) && (
          <span className="td-snip" style={{ left: `${pct}%` }}>
            <Scissors />
            {read && <b className={pct > 80 ? 'td-snip__n td-snip__n--l' : 'td-snip__n'}>{read}</b>}
          </span>
        )}
        {flag && (
          <span className={`td-flag${flag.at > 62 ? ' td-flag--l' : ''}`} style={{ left: `${Math.max(0, Math.min(100, flag.at))}%` }}>
            <b>{flag.text}</b>
          </span>
        )}
      </div>
      <div className="td-scale" aria-hidden>
        {labels.map((n) => (
          <span key={n} style={{ left: `${n}%` }}>
            {full && n > 0 && n < 100 ? n : `${n}%`}
          </span>
        ))}
      </div>
    </div>
  );
}

function Scissors() {
  return (
    <svg viewBox="0 0 40 70" className="td-snip__svg" aria-hidden>
      <path d="M20 2 L20 46" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      <path d="M20 2 L20 46" stroke="#33454b" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="6 5" />
      <circle cx="12" cy="56" r="8" fill="#fff" stroke="#b3261e" strokeWidth="5" />
      <circle cx="28" cy="56" r="8" fill="#fff" stroke="#b3261e" strokeWidth="5" />
      <path d="M16 49 L24 36 M24 49 L16 36" stroke="#33454b" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

/* ---------- papan angka: anak mengetik RIBUANNYA ---------- */

function useFill(t: FillTask, p: Play, onBad?: (v: number) => void) {
  const [text, setText] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const [bad, setBad] = useState<number | null>(null);
  const locked = p.busy || p.done;
  return {
    text,
    box,
    bad,
    press(k: string) {
      if (locked) return;
      sfx('tick');
      p.clearNote();
      setBad(null);
      setText((s) => (k === 'x' ? s.slice(0, -1) : s.length >= 3 ? s : s === '0' ? k : s + k));
    },
    check() {
      if (locked || !Number(text)) return;
      const v = Number(text) * 1000;
      if (v === fillAnswer(t)) return p.win(box.current);
      setBad(v);
      onBad?.(v);
      p.miss(fillFault(t, v), () => setText(''));
    },
  };
}

function Keypad({ label, f, p }: { label: string; f: ReturnType<typeof useFill>; p: Play }) {
  return (
    <>
      <div className="td-write">
        <div ref={f.box} className={`td-entry${p.done ? ' td-entry--ok' : p.busy ? ' td-entry--bad' : ''}`}>
          <small>{label}</small>
          <span className="td-entry__v">
            Rp<b data-entry>{f.text || '\u00a0'}</b>.000
          </span>
        </div>
        <button type="button" className="td-go" disabled={!Number(f.text) || p.busy || p.done} onClick={f.check}>
          Cek
        </button>
      </div>
      <div className="td-keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((k) => (
          <button key={k} type="button" data-key={k} className="td-key" onClick={() => f.press(k)}>
            {k}
          </button>
        ))}
        <button type="button" data-key="x" className="td-key td-key--del" aria-label="Hapus" onClick={() => f.press('x')}>
          ⌫
        </button>
      </div>
    </>
  );
}

/* ================= cut: geser gunting ================= */

function Cut({ t, p }: TaskProps<'cut'>) {
  const [pct, setPct] = useState(0);
  const [shown, setShown] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const target = cutTarget(t);
  const g = t.goal;
  const locked = p.busy || p.done;

  function move(v: number) {
    if (locked || v === pct) return;
    sfx('tick');
    p.clearNote();
    setShown(false);
    setPct(v);
  }
  function check() {
    if (locked || pct === 0) return;
    setShown(true);
    if (pct === target) p.win(bar.current);
    else p.miss(cutFault(t, pct));
  }

  const now: Offer = { price: t.price, pct };
  const asks = !('pct' in g);
  const parts = 'frac' in g ? (p.hint >= 1 ? g.frac.d : 10) : p.hint >= 2 || p.done ? partsFor(target) : 10;
  return p.layout(
    <>
      <Showcase
        item={t.item}
        sticker={
          'frac' in g ? (
            <>
              −<FracSym n={g.frac.n} d={g.frac.d} />
            </>
          ) : 'pct' in g ? (
            `−${g.pct}%`
          ) : (
            `−${p.done ? target : '?'}%`
          )
        }
      >
        <Tag label="Harga" old={!('frac' in g) && 'to' in g}>{formatRp(t.price)}</Tag>
        {'to' in g && <Tag label="Jadi" tone="pay">{formatRp(g.to)}</Tag>}
      </Showcase>
      <div ref={bar} className="td-ribbonbox">
        <Ribbon
          pct={pct}
          parts={parts}
          read={asks || shown ? `${pct}%` : undefined}
          ghost={'pct' in g && p.hint >= 2 && !p.done ? target : undefined}
          left={shown && !('frac' in g) ? minus(cutOf(now)) : 'Potongan'}
          right={shown && !('frac' in g) ? `Bayar ${formatRp(payOf(now))}` : 'Bayar'}
          onMove={locked ? undefined : move}
        />
      </div>
    </>,
    <div className="td-row">
      <button type="button" className="td-go td-go--step" aria-label="Geser ke kiri" disabled={locked || pct === 0} onClick={() => move(pct - SNAP)}>
        ◀
      </button>
      <button type="button" className="td-go td-go--wide" disabled={locked || pct === 0} onClick={check}>
        Potong
      </button>
      <button type="button" className="td-go td-go--step" aria-label="Geser ke kanan" disabled={locked || pct >= MAX_PCT} onClick={() => move(pct + SNAP)}>
        ▶
      </button>
    </div>,
  );
}

/* ================= bill: isi struk ================= */

function Bill({ t, p }: TaskProps<'bill'>) {
  const f = useFill(t, p);
  const first = t.ask === 'first';
  const v = f.bad;
  // Bendera di pita: seberapa jauh jawabannya dari guntingnya.
  const flag =
    v !== null && p.busy && !first
      ? { at: t.ask === 'cut' ? (v / t.price) * 100 : 100 - (v / t.price) * 100, text: formatRp(v) }
      : null;
  const cutKnown = t.knowCut || (p.done && !first) || t.ask === 'cut';
  const cutText = t.ask === 'cut' && !p.done ? 'Potongan ?' : cutKnown ? minus(cutOf(t)) : 'Potongan';
  const payText = first || (p.done && t.ask === 'pay') ? `Bayar ${formatRp(payOf(t))}` : t.ask === 'pay' ? 'Bayar ?' : 'Bayar';
  const tried = first && p.busy && v !== null;
  return p.layout(
    <>
      <Showcase item={t.item} shop={t.shop && `Toko ${t.shop}`} sticker={`−${t.pct}%`}>
        <Tag label={first ? 'Harga awal' : 'Harga'} old={first && p.done}>
          {first && !p.done ? 'Rp ?' : formatRp(t.price)}
        </Tag>
        {first && <Tag label="Jadi" tone="pay">{formatRp(payOf(t))}</Tag>}
      </Showcase>
      <div className="td-ribbonbox">
        <Ribbon pct={t.pct} parts={partsFor(t.pct)} full={p.hint >= 1} flag={flag} left={cutText} right={payText} />
      </div>
    </>,
    <Keypad label={t.ask === 'cut' ? 'Potongan' : first ? 'Harga awal' : 'Bayar'} f={f} p={p} />,
    // Akibat jawabannya: didiskon ulang, hasilnya bukan harga di label.
    tried ? <span className="td-tip__in td-tip__in--bad">{`${formatRp(v)} −${t.pct}% = ${formatRp((v * (100 - t.pct)) / 100)}`}</span> : undefined,
  );
}

/* ================= order & weigh: buah ditimbang ================= */

function Bag({ item, kg, gram, className = '', ...rest }: { item: string; kg: number; gram?: boolean; className?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`td-bag ${className}`} data-kg={kg} {...rest}>
      <ItemPic id={item} className="td-bag__pic" fallbackClassName="td-emoji" />
      <span className="td-bag__plate" aria-hidden />
      <b className="td-bag__kg">{kgText(kg)}</b>
      {gram && <small className="td-bag__g">{`${formatRp(tenths(kg) * 100).slice(2)} g`}</small>}
    </button>
  );
}

function Order({ t, p }: TaskProps<'order'>) {
  const [n, setN] = useState(0);
  const [bad, setBad] = useState<number | null>(null);
  const right = lightFirst(t.kg);
  function tap(kg: number, el: Element) {
    if (p.busy || p.done || right.indexOf(kg) < n) return;
    p.clearNote();
    if (kg !== right[n]) {
      setBad(kg);
      p.miss('order', () => setBad(null));
      return;
    }
    sfx('tick');
    setN(n + 1);
    if (n + 1 === right.length) p.win(el);
  }
  return p.layout(
    <div className="td-bags">
      {t.kg.map((kg) => {
        const at = right.indexOf(kg);
        const state = at < n ? 'td-bag--done' : bad === kg ? 'td-bag--bad' : p.hint >= 2 && at === n ? 'td-pulse' : '';
        return <Bag key={kg} item={t.item} kg={kg} gram={p.hint >= 1} className={state} aria-label={kgText(kg)} onClick={(e) => tap(kg, e.currentTarget)} />;
      })}
    </div>,
    <div className="td-line3" aria-label="Urutan dari yang paling ringan">
      {right.map((kg, i) => (
        <span key={kg} className={`td-line3__box${i < n ? ' td-line3__box--on' : ''}`}>
          {i < n ? kgText(kg) : i === 0 ? 'Ringan' : i === right.length - 1 ? 'Berat' : '…'}
        </span>
      ))}
    </div>,
  );
}

function Weigh({ t, p }: TaskProps<'weigh'>) {
  const f = useFill(t, p);
  const n = tenths(t.kg);
  const cells = Math.max(10, n);
  return p.layout(
    <>
      <Showcase item={t.item} sticker={kgText(t.kg)}>
        <Tag label="Harga 1 kg">{formatRp(t.price)}</Tag>
      </Showcase>
      <div className="td-ribbonbox">
        <div className="td-ribbon">
          <div className="td-legend">
            <span className="td-legend__pay">{p.done ? `Harga ${formatRp(fillAnswer(t))}` : 'Harga ?'}</span>
          </div>
          <div className="td-bar td-bar--kg" aria-label={`${kgText(t.kg)}, tiap kotak nol koma satu kilogram`}>
            {Array.from({ length: cells }, (_, i) => (
              <i key={i} className={`td-kg${i < n ? ' td-kg--on' : ''}${(i + 1) % 10 === 0 && i + 1 < cells ? ' td-kg--kilo' : ''}`} />
            ))}
          </div>
          <div className="td-scale" aria-hidden>
            {[0, 1, 2].filter((k) => k * 10 <= cells).map((k) => (
              <span key={k} style={{ left: `${(k * 1000) / cells}%` }}>
                {k} kg
              </span>
            ))}
          </div>
        </div>
      </div>
    </>,
    <Keypad label="Harga" f={f} p={p} />,
  );
}

/* ================= pick: toko mana ================= */

function Pick({ t, p }: TaskProps<'pick'>) {
  const ans = cheaper(t);
  const card = (k: 'a' | 'b') => (
    <button
      type="button"
      data-choice={k}
      className={`td-card td-card--shop${p.done && k === ans ? ' td-card--ok' : ''}`}
      disabled={p.done}
      onClick={(e) => {
        if (k === ans) p.win(e.currentTarget);
        else {
          sfx('tap');
          p.missCard();
        }
      }}
    >
      <span className="td-shop">Toko {k.toUpperCase()}</span>
      <span className="td-show__pic">
        <ItemPic id={t.item} className="td-pic" fallbackClassName="td-emoji" />
        <span className="td-sticker">−{t[k].pct}%</span>
      </span>
      <b className="td-old">{formatRp(t[k].price)}</b>
      {/* Hitungan anak sendiri dari dua langkah sebelumnya. */}
      <Tag label="Bayar" tone="pay">
        {formatRp(payOf(t[k]))}
      </Tag>
    </button>
  );
  return p.layout(
    <div className="td-duel">
      {card('a')}
      {card('b')}
    </div>,
    null,
  );
}

/* ================= sell: buku kas ================= */

function Ledger({ t, p }: TaskProps<'sell'>) {
  const known = t.ask !== 'sales' || p.done;
  const net = netOf(t);
  const loss = net < 0;
  // `each` (misi): hasil jual sudah dihitung, tapi modalnya belum dijumlahkan.
  const rows: [string, string, string?][] = [
    ['Modal', t.each ? `${t.count} × ${formatRp(t.modal)}` : formatRp(t.modal)],
    ['Laku', `${t.count} × ${formatRp(t.price)}`],
    ['Hasil jual', known ? formatRp(salesOf(t)) : '?', 'pay'],
  ];
  if (t.ask === 'net') rows.push([loss ? 'Rugi' : 'Untung', p.done ? formatRp(Math.abs(net)) : '?', loss ? 'cut' : 'pay']);
  return (
    <div className="td-cash">
      <div className="td-cash__pic">
        <ItemPic id={t.item} className="td-pic" fallbackClassName="td-emoji" />
      </div>
      <dl className="td-ledger">
        {rows.map(([a, b, tone]) => (
          <div key={a} className={`td-ledger__row${tone ? ` td-ledger__row--${tone}` : ''}`}>
            <dt>{a}</dt>
            <dd>{b}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Sell({ t, p }: TaskProps<'sell'>) {
  const f = useFill(t, p);
  return p.layout(<Ledger t={t} p={p} />, <Keypad label={t.ask === 'sales' ? 'Hasil jual' : netOf(t) > 0 ? 'Untung' : 'Rugi'} f={f} p={p} />);
}

function Verdict({ t, p }: TaskProps<'sell'>) {
  const ans = netOf(t) > 0 ? 'untung' : 'rugi';
  const most = Math.max(salesOf(t), modalOf(t));
  const bar = (label: string, v: number, tone: string) => (
    <span className="td-cmp__row">
      <small>{label}</small>
      <span className="td-cmp__track">
        <i className={`td-cmp__bar td-cmp__bar--${tone}`} style={{ width: `${(v / most) * 100}%` }} />
      </span>
    </span>
  );
  return p.layout(
    <>
      <Ledger t={t} p={p} />
      {(p.hint >= 1 || p.done) && (
        <div className="td-cmp" aria-hidden>
          {bar('Modal', modalOf(t), 'cut')}
          {bar('Hasil jual', salesOf(t), 'pay')}
        </div>
      )}
    </>,
    <div className="td-row">
      {(['untung', 'rugi'] as const).map((k) => (
        <button
          key={k}
          type="button"
          data-choice={k}
          className={`td-card td-card--word${p.done && k === ans ? ' td-card--ok' : ''}`}
          disabled={p.done}
          onClick={(e) => {
            if (k === ans) p.win(e.currentTarget);
            else {
              sfx('tap');
              p.missCard();
            }
          }}
        >
          {k === 'untung' ? 'Untung' : 'Rugi'}
        </button>
      ))}
    </div>,
  );
}

/* ================= promo: stiker diskon terbesar ================= */

function Promo({ t, p }: TaskProps<'promo'>) {
  const [pct, setPct] = useState(0);
  const best = bestPromo(t);
  const out = p.hint >= 2 ? t.options.find((o) => payOf({ price: t.price, pct: o }) < t.modal) : undefined;
  const pay = payOf({ price: t.price, pct });
  function stick(o: number, el: Element) {
    if (p.busy || p.done) return;
    p.clearNote();
    setPct(o);
    if (o === best) p.win(el);
    else p.miss(promoFault(t, o));
  }
  return p.layout(
    <>
      <Showcase item={t.item} sticker={pct ? `−${pct}%` : undefined}>
        <Tag label="Modal" tone="cut">{formatRp(t.modal)}</Tag>
        <Tag label="Harga">{formatRp(t.price)}</Tag>
      </Showcase>
      <div className="td-ribbonbox">
        <Ribbon
          pct={pct}
          parts={pct ? partsFor(pct) : 10}
          full={p.hint >= 1}
          modal={p.hint >= 2 ? 100 - (t.modal / t.price) * 100 : undefined}
          left={pct ? minus(t.price - pay) : 'Potongan'}
          right={pct ? `Dijual ${formatRp(pay)}` : 'Dijual'}
        />
      </div>
    </>,
    <div className="td-row td-row--stickers">
      {t.options.map((o) => (
        <button
          key={o}
          type="button"
          data-choice={o}
          className={`td-card td-card--pct${pct === o ? ' td-card--on' : ''}${p.done && o === best ? ' td-card--ok' : ''}${o === out ? ' td-card--out' : ''}`}
          disabled={p.done || o === out}
          onClick={(e) => stick(o, e.currentTarget)}
        >
          {o}%
        </button>
      ))}
    </div>,
  );
}
