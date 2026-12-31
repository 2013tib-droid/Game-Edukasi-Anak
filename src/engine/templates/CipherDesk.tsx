import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import {
  ABC,
  CIPHER_LINES,
  LAMPS,
  answer,
  backwards,
  countFault,
  fromLamps,
  given,
  keyAt,
  keyFault,
  lightFault,
  numberOf,
  shiftText,
  spellFault,
  tally,
  toLamps,
  weights,
  wordFault,
  wrap,
  type CipherFault,
  type CipherStep,
  type CipherTask,
} from '@/engine/core/cipher';
import { sfx, speak } from '@/engine/audio/sound';
import { buzz, sparkleAt } from '@/engine/ui/juice';
import { BulbArt, SafeArt, Wheel } from '@/engine/ui/CipherArt';
import '@/engine/ui/cipher-desk.css';

/**
 * SANDI RAHASIA (`cipher-desk`). Kontrak data & aturannya `core/cipher.ts`.
 *
 * - Lampu: `count` (tulis angkanya), `light` (nyalakan), `spell` (jadi huruf).
 * - Roda: `write` / `read` (susun huruf, dinilai sesudah semua terisi), `crib`
 *   (putar sampai semua pasangan bertemu), `often` (ketuk huruf untuk
 *   menghitungnya, lalu cari kuncinya; pesannya benar-benar diuji).
 * - Roda TIDAK PERNAH menerjemahkan sendiri: anak membaca pasangannya.
 * - Krem = huruf asli, gelap = huruf sandi, di roda maupun di kepingan huruf.
 * - Salah = SENYAP (`onWrong(true)`) + kalimat yang menyebut salahnya di mana.
 * - P2 dihitung ulang tiap langkah (`misses` lokal): tingkat 1 = cara membaca
 *   (nilai lampu, huruf menyala di roda), tingkat 2 = satu langkah berdenyut.
 */

const SHOW_MS = 1700;
const PROOF_MS = 1500;

function sparkleOn(el: Element | null) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 12);
}

export default function CipherDesk({ level, onCorrect, onWrong, setRepeat, hint }: TemplateProps<'cipher-desk'>) {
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
        <>
          {challenge && <span className="rs-chip">Tantangan</span>}
          {steps.length > 1 && (
            <span className="rs-pips" role="img" aria-label={`Langkah ${ix + 1} dari ${steps.length}`}>
              {steps.map((_, i) => (
                <i key={i} className={i < ix ? 'rs-pip rs-pip--done' : i === ix ? 'rs-pip rs-pip--now' : 'rs-pip'} />
              ))}
            </span>
          )}
        </>
      }
    />
  );
}

interface StepProps {
  step: CipherStep;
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
  miss: (line: CipherFault, back?: () => void) => void;
  win: () => void;
  clearNote: () => void;
  layout: (parts: { stage: ReactNode; info?: ReactNode; panel: ReactNode }) => ReactNode;
}

function StepPlay({ step, first, say, hint: levelHint, setRepeat, onMiss, onDone, top }: StepProps) {
  const [note, setNote] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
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

  const t = step.task;
  const play: Play = {
    hint,
    done,
    busy,
    clearNote: () => setNote(null),
    miss: (line, back) => {
      const text = CIPHER_LINES[line];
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
    win: () => {
      setNote(null);
      setDone(true);
      sfx('correct');
      buzz();
      sparkleOn(stageRef.current);
      later(onDone, PROOF_MS);
    },
    layout: ({ stage, info, panel }) => (
      <div className="rs-wrap" data-kind={t.kind} data-busy={busy || done ? '' : undefined}>
        <div className="rs-bg" aria-hidden />
        <div className="rs-head">
          <div className="rs-top">
            {top}
            {(t.kind === 'write' || t.kind === 'read') && t.keys.length === 1 && <span className="rs-keychip">Kunci {t.keys[0]}</span>}
          </div>
          <p className={`rs-prompt${note ? ' rs-prompt--note' : ''}`} aria-live="polite">
            {note ?? say}
          </p>
        </div>
        {info && <div className="rs-info">{info}</div>}
        <div className="rs-stage" ref={stageRef}>{stage}</div>
        <div className="rs-panel">{panel}</div>
      </div>
    ),
  };

  switch (t.kind) {
    case 'count':
      return <Count t={t} p={play} />;
    case 'light':
      return <Light t={t} p={play} />;
    case 'spell':
      return <Spell t={t} p={play} />;
    case 'write':
    case 'read':
      return <Crypt t={t} p={play} />;
    case 'crib':
      return <Crib t={t} p={play} />;
    case 'often':
      return <Often t={t} p={play} />;
  }
}

type Task<K extends CipherTask['kind']> = Extract<CipherTask, { kind: K }>;
interface TaskProps<K extends CipherTask['kind']> {
  t: Task<K>;
  p: Play;
}

/* ================= lampu ================= */

function LampBoard({ on, values, onTap, pulse, off }: { on: boolean[]; values: boolean; onTap?: (i: number) => void; pulse?: number; off?: boolean }) {
  return (
    <div className="rs-board">
      {weights(on.length).map((w, i) => {
        const body = (
          <>
            <span className={`rs-value${on[i] && values ? ' rs-value--on' : ''}`}>{values ? w : ''}</span>
            <BulbArt on={on[i]!} />
          </>
        );
        return onTap ? (
          <button key={w} type="button" className={`rs-lamp${pulse === i ? ' rs-pulse' : ''}`} aria-pressed={on[i]} aria-label={values ? `Lampu ${w}` : `Lampu ke-${i + 1}`} disabled={off} onClick={() => onTap(i)}>
            {body}
          </button>
        ) : (
          <div key={w} className="rs-lamp" data-on={on[i] ? 1 : 0}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

/** "8 + 2 + 1", nilai lampu yang menyala. */
const sumText = (on: boolean[]) =>
  weights(on.length)
    .filter((_, i) => on[i])
    .join(' + ');

function Count({ t, p }: TaskProps<'count'>) {
  const [typed, setTyped] = useState('');
  const on = toLamps(t.n, t.lamps);
  const off = p.done || p.busy;
  const press = (d: string) => {
    if (off || typed.length >= t.lamps) return;
    p.clearNote();
    setTyped(typed === '0' ? d : typed + d);
  };
  const send = () => {
    if (off || !typed) return;
    if (Number(typed) === t.n) p.win();
    else p.miss(countFault(t, typed), () => setTyped(''));
  };
  return p.layout({
    stage: (
      <>
        <LampBoard on={on} values={!t.bare || p.hint >= 1 || p.done} />
        <p className="rs-sum">{p.done ? `${sumText(on)} = ${t.n}` : p.hint >= 2 ? `${sumText(on)} = …` : ''}</p>
      </>
    ),
    panel: (
      <>
        <div className="rs-row">
          <output className={`rs-typed${p.done ? ' rs-typed--ok' : ''}${p.busy ? ' rs-shake' : ''}`}>{typed || '…'}</output>
          <button type="button" className="rs-go" disabled={off || !typed} onClick={send}>
            Kirim
          </button>
        </div>
        <div className="rs-keys">
          {'1234567890'.split('').map((d) => (
            <button key={d} type="button" className="rs-key" onClick={() => press(d)}>
              {d}
            </button>
          ))}
          <button type="button" className="rs-key rs-key--del" aria-label="Hapus" onClick={() => !off && setTyped(typed.slice(0, -1))}>
            ⌫
          </button>
        </div>
      </>
    ),
  });
}

function Light({ t, p }: TaskProps<'light'>) {
  const [on, setOn] = useState<boolean[]>(() => Array(t.lamps).fill(false));
  const [sent, setSent] = useState<number | null>(null);
  const off = p.done || p.busy;
  const target = toLamps(t.n, t.lamps);
  const tap = (i: number) => {
    if (off) return;
    p.clearNote();
    setSent(null);
    sfx('tap');
    setOn(on.map((b, j) => (j === i ? !b : b)));
  };
  const send = () => {
    if (off) return;
    if (fromLamps(on) === t.n) p.win();
    else {
      setSent(fromLamps(on));
      p.miss(lightFault(t, on));
    }
  };
  return p.layout({
    info: (
      <>
        {t.word ? (
          <>
            <span className="rs-tiles">{[...t.word].map((c, i) => <b key={i} className="rs-tile">{c}</b>)}</span>
            <SafeArt open={p.done} />
          </>
        ) : (
          <span className="rs-paper rs-paper--big">{t.n}</span>
        )}
        {sent !== null && !t.word && <span className="rs-paper rs-paper--bad">lampumu {sent}</span>}
      </>
    ),
    stage: (
      <>
        <LampBoard on={on} values={!t.bare || p.hint >= 1 || p.done} onTap={tap} pulse={p.hint >= 2 && !off ? target.findIndex((b, i) => b !== on[i]) : -1} off={off} />
        <p className="rs-sum">{p.done ? `${sumText(on)} = ${t.n}` : ''}</p>
      </>
    ),
    panel: (
      <button type="button" className="rs-go rs-go--wide" disabled={off || !on.includes(true)} onClick={send}>
        {t.word ? 'Buka' : 'Kirim'}
      </button>
    ),
  });
}

function Spell({ t, p }: TaskProps<'spell'>) {
  const [n, setN] = useState(0);
  const [bad, setBad] = useState<string | null>(null);
  const right = t.word[Math.min(n, t.word.length - 1)]!;
  const on = toLamps(numberOf(right), LAMPS);
  const tap = (c: string) => {
    if (p.done || p.busy) return;
    p.clearNote();
    if (c === right) {
      setN(n + 1);
      if (n + 1 === t.word.length) p.win();
      else sfx('tap');
      return;
    }
    setBad(c);
    p.miss(spellFault(right, c), () => setBad(null));
  };
  return p.layout({
    info: (
      <span className="rs-tiles">
        {[...t.word].map((c, i) => (
          <b key={i} className={`rs-tile${i < n ? '' : i === n ? ' rs-tile--now' : ' rs-tile--blank'}`}>
            {i < n ? c : ''}
          </b>
        ))}
      </span>
    ),
    stage: (
      <>
        <LampBoard on={on} values={p.hint >= 1} />
        <p className="rs-sum">{p.hint >= 2 && !p.done ? `${sumText(on)} = …` : ''}</p>
      </>
    ),
    panel: (
      <div className="rs-abc">
        {[...ABC].map((c) => (
          <button key={c} type="button" data-c={c} className={`rs-key rs-key--abc${bad === c ? ' rs-shake rs-bad' : ''}`} onClick={() => tap(c)}>
            {c}
            <small>{numberOf(c)}</small>
          </button>
        ))}
      </div>
    ),
  });
}

/* ================= roda ================= */

const WHEEL_START = 0;

/** Roda + tombol putar + keterangan warnanya. `aim` = kunci yang dituju petunjuk. */
function WheelStage({ k, setK, p, outer, inner, aim }: { k: number; setK: (k: number) => void; p: Play; outer?: string; inner?: string; aim: number | null }) {
  const off = p.done || p.busy;
  const turn = (by: number) => {
    if (off) return;
    sfx('tick');
    setK(wrap(k + by));
  };
  const dir = aim === null || aim === k || off ? 0 : wrap(aim - k) <= 13 ? 1 : -1;
  return (
    <div className="rs-wheelbox">
      <span className="rs-legend rs-legend--l">asli</span>
      <span className="rs-legend rs-legend--r">sandi</span>
      <Wheel k={k} onTurn={setK} locked={off} outer={outer} inner={inner} />
      <button type="button" className={`rs-turn rs-turn--l${dir < 0 ? ' rs-pulse' : ''}`} aria-label="Kunci dikurangi satu" onClick={() => turn(-1)}>
        −
      </button>
      <button type="button" className={`rs-turn rs-turn--r${dir > 0 ? ' rs-pulse' : ''}`} aria-label="Kunci ditambah satu" onClick={() => turn(1)}>
        +
      </button>
    </div>
  );
}

function Crypt({ t, p }: TaskProps<'write' | 'read'>) {
  const shown = given(t);
  const right = answer(t);
  const n = right.length;
  const [k, setK] = useState(t.found ? t.keys[0]! : WHEEL_START);
  const [cells, setCells] = useState<string[]>(() => Array(n).fill(''));
  const [bad, setBad] = useState<number[]>([]);
  const off = p.done || p.busy;
  const cur = cells.indexOf('');
  const key = keyAt(t.keys, Math.max(0, cur));

  const put = (c: string) => {
    if (off || cur < 0) return;
    p.clearNote();
    const next = cells.map((v, i) => (i === cur ? c : v));
    setCells(next);
    if (next.includes('')) return;
    const typed = next.join('');
    if (typed === right) {
      p.win();
      return;
    }
    const allBack = typed === backwards(t);
    const wrong = next.flatMap((v, i) => (v === right[i] && !allBack ? [] : [i]));
    setBad(wrong);
    p.miss(wordFault(t, typed), () => {
      setBad([]);
      setCells(next.map((v, i) => (wrong.includes(i) ? '' : v)));
    });
  };
  const clear = (i: number) => {
    if (off || !cells[i]) return;
    p.clearNote();
    setCells(cells.map((v, j) => (j === i ? '' : v)));
  };

  const lit = p.hint >= 1 && cur >= 0 && !off ? shown[cur] : undefined;
  const set = k === key;
  const [top, low] = t.kind === 'write' ? ['', ' rs-tile--code'] : [' rs-tile--code', ''];
  return p.layout({
    info: (
      <span className="rs-tiles" style={{ '--n': n } as CSSProperties}>
        {[...shown].map((c, i) => (
          <span key={i} className={`rs-col${i === cur && !off ? ' rs-col--now' : ''}`}>
            {t.keys.length > 1 && <small className="rs-colkey">{keyAt(t.keys, i)}</small>}
            <b className={`rs-tile${top}`}>{c}</b>
            <button type="button" className={`rs-slot rs-tile${low}${cells[i] ? '' : ' rs-tile--blank'}${bad.includes(i) ? ' rs-shake rs-bad' : ''}`} aria-label={cells[i] || 'kosong'} onClick={() => clear(i)}>
              {cells[i]}
            </button>
          </span>
        ))}
      </span>
    ),
    stage: <WheelStage k={k} setK={setK} p={p} aim={p.hint >= 1 && cur >= 0 ? key : null} outer={t.kind === 'write' ? lit : undefined} inner={t.kind === 'read' ? lit : undefined} />,
    panel: (
      <div className="rs-cards">
        {t.cards.map((c) => (
          <button key={c} type="button" data-c={c} className={`rs-card${t.kind === 'write' ? ' rs-card--code' : ''}${p.hint >= 2 && set && !off && c === right[cur] ? ' rs-pulse' : ''}`} onClick={() => put(c)}>
            {c}
          </button>
        ))}
      </div>
    ),
  });
}

function Crib({ t, p }: TaskProps<'crib'>) {
  const [k, setK] = useState(WHEEL_START);
  const code = shiftText(t.plain, t.key);
  const off = p.done || p.busy;
  const turn = (v: number) => {
    p.clearNote();
    setK(v);
  };
  const send = () => {
    if (off) return;
    if (k === t.key) p.win();
    else p.miss(keyFault(t, k));
  };
  return p.layout({
    info: (
      <span className="rs-tiles">
        {[...t.plain].map((c, i) => (
          <span key={i} className={`rs-col${p.hint >= 1 && i === 0 && !off ? ' rs-col--now' : ''}`}>
            <b className="rs-tile">{c}</b>
            <b className="rs-tile rs-tile--code">{code[i]}</b>
          </span>
        ))}
      </span>
    ),
    stage: <WheelStage k={k} setK={turn} p={p} aim={p.hint >= 2 ? t.key : null} outer={p.hint >= 1 ? t.plain[0] : undefined} inner={p.hint >= 1 ? code[0] : undefined} />,
    panel: (
      <button type="button" className="rs-go rs-go--wide" disabled={off} onClick={send}>
        Pakai kunci ini
      </button>
    ),
  });
}

function Often({ t, p }: TaskProps<'often'>) {
  const [k, setK] = useState(WHEEL_START);
  const [pick, setPick] = useState<string | null>(null);
  const [tried, setTried] = useState<number | null>(null);
  const code = shiftText(t.plain, t.key);
  const counts = tally(code);
  const most = counts[0]![0];
  // Petunjuk 1 mengetukkan huruf tersering; sesudahnya anak bebas mengetuk lagi.
  const helped = p.hint >= 1;
  useEffect(() => {
    if (helped) setPick(most);
  }, [helped, most]);
  const off = p.done || p.busy;
  const send = () => {
    if (off) return;
    setTried(k);
    if (k === t.key) p.win();
    else p.miss(keyFault(t, k), () => setTried(null));
  };
  // Pesannya benar-benar dibuka dengan kunci yang dipilih, betul maupun salah.
  const text = tried === null ? code : shiftText(code, -tried);
  return p.layout({
    info: (
      <span className="rs-msg">
        {text.split(' ').map((w, i) => (
          <span key={i} className="rs-word">
            {[...w].map((c, j) =>
              tried === null ? (
                <button
                  key={j}
                  type="button"
                  data-c={c}
                  className={`rs-mini rs-tile--code${pick === c ? ' rs-mini--on' : ''}`}
                  onClick={() => {
                    if (off) return;
                    p.clearNote();
                    sfx('tap');
                    setPick(c);
                  }}
                >
                  {c}
                </button>
              ) : (
                <b key={j} className="rs-mini">{c}</b>
              ),
            )}
          </span>
        ))}
      </span>
    ),
    stage: (
      <WheelStage
        k={k}
        setK={(v) => {
          p.clearNote();
          setK(v);
        }}
        p={p}
        aim={p.hint >= 2 ? t.key : null}
        outer={p.hint >= 1 ? 'A' : undefined}
        inner={p.hint >= 1 ? most : undefined}
      />
    ),
    panel: (
      <div className="rs-row">
        <output className="rs-paper rs-count">{pick ? `${pick}: ${counts.find(([c]) => c === pick)![1]} kali` : 'ketuk huruf'}</output>
        <button type="button" className="rs-go" disabled={off} onClick={send}>
          Pakai kunci
        </button>
      </div>
    ),
  });
}
