import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { TemplateProps } from '@/engine/core/GameShell';
import {
  bareWord,
  judgeClash,
  judgeCut,
  judgeOpinions,
  judgeProof,
  judgeWord,
  NEWS_LINES,
  type NewsFault,
  type NewsStep,
  type NewsTask,
} from '@/engine/core/newsDesk';
import { sfx, speak } from '@/engine/audio/sound';
import { buzz, sparkleAt } from '@/engine/ui/juice';
import { Reader } from '@/engine/ui/NewsArt';
import '@/engine/ui/news-desk.css';

/**
 * Template `news-desk` (Meja Redaksi, `sd3`): anak menjadi editor koran. Aturan,
 * penilaian & kalimatnya di `core/newsDesk.ts`; berkas ini hanya menampilkannya.
 *
 * - Salah = SENYAP (`onWrong(true)`): pembaca koran yang menanggapi, pilihan
 *   anak tetap terlihat, lalu ia mencoba lagi. Tidak ada overlay.
 * - Petunjuk baru muncul sesudah salah DI BAGIAN INI (`misses` diulang dari nol
 *   tiap bagian), jadi kesalahan di naskah pertama tidak membocorkan judulnya.
 * - Isi berita tidak dibacakan; 🔊 mengulang petunjuk yang sedang berlaku.
 */

function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

interface Desk {
  /** Bagian ini selesai & hasilnya sedang diperlihatkan. */
  done: boolean;
  /** 0 = belum ada, 1 = sebagian pilihan salah memudar, 2 = nyaris semuanya. */
  hint: 0 | 1 | 2;
  miss: (fault: NewsFault) => void;
  clearNote: () => void;
  /** Bagian kedua dari langkah yang sama: petunjuk baru, hitungan salah nol. */
  next: (say: string) => void;
  win: () => void;
}
interface PartProps<K extends NewsTask['kind']> {
  t: Extract<NewsTask, { kind: K }>;
  desk: Desk;
}

/** Pilihan salah yang dipudarkan. Urutannya tetap selama bagian ini. */
function useFaded(wrong: number[], hint: 0 | 1 | 2): Set<number> {
  const key = wrong.join();
  const order = useMemo(() => shuffle(key ? key.split(',').map(Number) : []), [key]);
  const n = hint === 0 ? 0 : hint === 1 ? Math.floor(order.length / 2) : order.length - 1;
  return new Set(order.slice(0, Math.max(0, n)));
}

function Paper({ title, className, children }: { title?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cx('nd-paper', className)}>
      {title !== undefined && <h2 className="nd-title">{title}</h2>}
      {children}
    </div>
  );
}

function Send({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" className="btn btn--primary nd-send" disabled={disabled} onClick={onClick}>
      {label}
    </button>
  );
}

/* ---------- Judul ---------- */
function TitlePart({ t, desk }: PartProps<'title'>) {
  const cards = useMemo(() => shuffle(t.choices), [t]);
  const [put, setPut] = useState<number | null>(null);
  const out = useFaded(range(cards.length).filter((i) => cards[i]!.fault), desk.hint);
  function pick(i: number) {
    if (desk.done) return;
    setPut(i);
    const f = cards[i]!.fault;
    if (f) desk.miss(f);
    else desk.win();
  }
  const shown = put === null ? null : cards[put]!;
  return (
    <>
      <Paper>
        <div className={cx('nd-headline', !shown && 'nd-headline--empty', shown?.fault && 'nd-headline--bad')}>
          {shown ? shown.text : 'Judul berita'}
        </div>
        <p className="nd-body">{t.lines.join(' ')}</p>
      </Paper>
      <div className="nd-tray">
        {cards.map((c, i) => (
          <button
            key={c.text}
            type="button"
            data-choice={i}
            className={cx('nd-card nd-card--title', put === i && 'nd-card--put', out.has(i) && 'nd-out')}
            disabled={desk.done || out.has(i)}
            onClick={() => pick(i)}
          >
            {c.text}
          </button>
        ))}
      </div>
    </>
  );
}

/* ---------- Pertanyaan yang belum terjawab ---------- */
function AskPart({ t, desk }: PartProps<'ask'>) {
  const cards = useMemo(() => shuffle(t.choices), [t]);
  const [seen, setSeen] = useState<number | null>(null);
  const out = useFaded(range(cards.length).filter((i) => cards[i]!.at !== undefined), desk.hint);
  function pick(i: number) {
    if (desk.done) return;
    const at = cards[i]!.at;
    setSeen(at ?? null);
    if (at === undefined) desk.win();
    else desk.miss('known');
  }
  return (
    <>
      <Paper title={t.title}>
        {t.lines.map((line, i) => (
          <p key={i} className={cx('nd-line', seen === i && 'nd-line--known')}>
            {line}
          </p>
        ))}
        <p className={cx('nd-line', desk.done ? 'nd-line--new' : 'nd-line--blank')}>{desk.done ? t.answer : '…'}</p>
      </Paper>
      <div className="nd-tray">
        {cards.map((c, i) => (
          <button key={c.text} type="button" data-choice={i} className={cx('nd-card', out.has(i) && 'nd-out')} disabled={desk.done || out.has(i)} onClick={() => pick(i)}>
            {c.text}
          </button>
        ))}
      </div>
    </>
  );
}

/* ---------- Coret satu kalimat ---------- */
function CutPart({ t, desk }: PartProps<'cut'>) {
  const [sel, setSel] = useState<number | null>(null);
  const out = useFaded(range(t.lines.length).filter((i) => judgeCut(t, i)), desk.hint);
  return (
    <>
      <Paper title={t.title}>
        {t.lines.map((line, i) => (
          <button
            key={i}
            type="button"
            data-line={i}
            className={cx('nd-row', sel === i && 'nd-row--sel', desk.done && i === t.out && 'nd-row--cut', out.has(i) && 'nd-out')}
            disabled={desk.done || out.has(i)}
            onClick={() => {
              sfx('tap');
              desk.clearNote();
              setSel(i);
            }}
          >
            {line}
          </button>
        ))}
      </Paper>
      <div className="nd-tray">
        <Send
          label="Coret!"
          disabled={desk.done || sel === null || out.has(sel)}
          onClick={() => {
            const f = judgeCut(t, sel!);
            if (f) desk.miss(f);
            else desk.win();
          }}
        />
      </div>
    </>
  );
}

/* ---------- Pindahkan semua pendapat ---------- */
function OpinionPart({ t, desk }: PartProps<'opinion'>) {
  const [sel, setSel] = useState<number[]>([]);
  const out = useFaded(range(t.lines.length).filter((i) => !t.opinions.includes(i)), desk.hint);
  const picked = sel.filter((i) => !out.has(i));
  return (
    <>
      <Paper title={t.title}>
        {t.lines.map((line, i) => {
          const on = picked.includes(i);
          return (
            <button
              key={i}
              type="button"
              data-line={i}
              aria-pressed={on}
              className={cx('nd-row', on && (desk.done ? 'nd-row--moved' : 'nd-row--sel'), out.has(i) && 'nd-out')}
              disabled={desk.done || out.has(i)}
              onClick={() => {
                sfx('tap');
                desk.clearNote();
                setSel(on ? picked.filter((x) => x !== i) : [...picked, i]);
              }}
            >
              {line}
            </button>
          );
        })}
      </Paper>
      <div className="nd-tray">
        <Send
          label="Pindahkan!"
          disabled={desk.done || picked.length === 0}
          onClick={() => {
            const f = judgeOpinions(t, picked);
            if (f) desk.miss(f);
            else desk.win();
          }}
        />
      </div>
    </>
  );
}

/* ---------- Simpulan, lalu buktinya ---------- */
function InferPart({ t, desk }: PartProps<'infer'>) {
  const claims = useMemo(() => shuffle(t.claims), [t]);
  const [claim, setClaim] = useState<number | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const proving = claim !== null && !claims[claim]!.fault;
  const outClaim = useFaded(range(claims.length).filter((i) => claims[i]!.fault), proving ? 0 : desk.hint);
  const outLine = useFaded(range(t.lines.length).filter((i) => judgeProof(t, i)), proving ? desk.hint : 0);
  function pick(i: number) {
    setClaim(i);
    const f = claims[i]!.fault;
    if (f) desk.miss(f);
    else desk.next(NEWS_LINES.findProof);
  }
  return (
    <>
      <Paper title={t.title}>
        {t.lines.map((line, i) =>
          proving ? (
            <button
              key={i}
              type="button"
              data-line={i}
              className={cx('nd-row', sel === i && (desk.done ? 'nd-row--good' : 'nd-row--sel'), outLine.has(i) && 'nd-out')}
              disabled={desk.done || outLine.has(i)}
              onClick={() => {
                sfx('tap');
                desk.clearNote();
                setSel(i);
              }}
            >
              {line}
            </button>
          ) : (
            <p key={i} className="nd-line">
              {line}
            </p>
          ),
        )}
      </Paper>
      <div className="nd-tray">
        {proving ? (
          <>
            <div className="nd-claim">{claims[claim]!.text}</div>
            <Send
              label="Ini buktinya!"
              disabled={desk.done || sel === null || outLine.has(sel)}
              onClick={() => {
                const f = judgeProof(t, sel!);
                if (f) desk.miss(f);
                else desk.win();
              }}
            />
          </>
        ) : (
          claims.map((c, i) => (
            <button
              key={c.text}
              type="button"
              data-choice={i}
              className={cx('nd-card', claim === i && 'nd-card--bad', outClaim.has(i) && 'nd-out')}
              disabled={outClaim.has(i)}
              onClick={() => pick(i)}
            >
              {c.text}
            </button>
          ))
        )}
      </div>
    </>
  );
}

/* ---------- Dua catatan yang bertentangan ---------- */
function ClashPart({ t, desk }: PartProps<'clash'>) {
  // Catatan kedua diacak: baris yang sehal tidak boleh selalu bersebelahan.
  const order = useMemo(() => ({ a: range(t.a.length), b: shuffle(range(t.b.length)) }), [t]);
  const [sel, setSel] = useState<{ a: number | null; b: number | null }>({ a: null, b: null });
  const [found, setFound] = useState(false);
  const [right, setRight] = useState<'a' | 'b' | null>(null);
  const wrong = range(t.a.length).filter((i) => i !== t.clash);
  const outA = useFaded(wrong, found ? 0 : desk.hint);
  const outB = useFaded(wrong, found ? 0 : desk.hint);
  const outs = { a: outA, b: outB };

  function tap(side: 'a' | 'b', i: number) {
    if (found) {
      // Bagian kedua: memilih catatan yang cocok dengan buktinya.
      if (i !== t.clash) return;
      if (side === t.proof!.right) {
        setRight(side);
        desk.win();
      } else desk.miss('unproven');
      return;
    }
    sfx('tap');
    desk.clearNote();
    setSel({ ...sel, [side]: i });
  }
  function check() {
    const f = judgeClash(t, sel.a!, sel.b!);
    if (f) return desk.miss(f);
    if (!t.proof) return desk.win();
    setFound(true);
    desk.next(NEWS_LINES.checkProof);
  }
  const ready = sel.a !== null && sel.b !== null && !outA.has(sel.a) && !outB.has(sel.b);
  return (
    <>
      <div className="nd-notes">
        {(['a', 'b'] as const).map((side) => (
          <Paper key={side} className="nd-paper--note" title={side === 'a' ? 'Catatan Tio' : 'Catatan Wulan'}>
            {order[side].map((i) => {
              const hit = (found || desk.done) && i === t.clash;
              return (
                <button
                  key={i}
                  type="button"
                  data-line={i}
                  data-side={side}
                  className={cx(
                    'nd-row',
                    !hit && sel[side] === i && 'nd-row--sel',
                    hit && (right === null ? 'nd-row--clash' : right === side ? 'nd-row--good' : 'nd-row--cut'),
                    found && !hit && 'nd-row--quiet',
                    outs[side].has(i) && 'nd-out',
                  )}
                  disabled={desk.done || outs[side].has(i) || (found && !hit)}
                  onClick={() => tap(side, i)}
                >
                  {t[side][i]}
                </button>
              );
            })}
          </Paper>
        ))}
      </div>
      <div className="nd-tray">
        {found ? (
          <div className="nd-proof">
            <b>{t.proof!.from}</b>
            <span>{t.proof!.text}</span>
          </div>
        ) : (
          <Send label="Ini bertentangan!" disabled={desk.done || !ready} onClick={check} />
        )}
      </div>
    </>
  );
}

/* ---------- Sumber terkuat ---------- */
function SourcePart({ t, desk }: PartProps<'source'>) {
  const cards = useMemo(() => shuffle(t.sources), [t]);
  const [open, setOpen] = useState<number[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const out = useFaded(range(cards.length).filter((i) => cards[i]!.fault), desk.hint);
  const all = open.length === cards.length;
  return (
    <>
      <div className="nd-sources">
        <div className="nd-question">{t.ask}</div>
        {cards.map((c, i) => (
          <button
            key={c.from}
            type="button"
            data-choice={i}
            className={cx('nd-source', open.includes(i) && 'nd-source--open', all && sel === i && (desk.done ? 'nd-source--good' : 'nd-source--sel'), out.has(i) && 'nd-out')}
            disabled={desk.done || out.has(i)}
            onClick={() => {
              sfx('tap');
              desk.clearNote();
              if (!open.includes(i)) {
                setOpen([...open, i]);
                setSel(null);
              } else if (all) setSel(i);
            }}
          >
            <b>{c.from}</b>
            <span>{open.includes(i) ? c.text : 'Sentuh untuk membuka'}</span>
          </button>
        ))}
      </div>
      <div className="nd-tray">
        <Send
          label={all ? 'Pakai sumber ini!' : 'Buka dulu semuanya'}
          disabled={desk.done || !all || sel === null || out.has(sel)}
          onClick={() => {
            const f = cards[sel!]!.fault;
            if (f) desk.miss(f);
            else desk.win();
          }}
        />
      </div>
    </>
  );
}

/* ---------- Naskah yang layak ---------- */
function WorthyPart({ t, desk }: PartProps<'worthy'>) {
  const cards = useMemo(() => shuffle(t.choices), [t]);
  const [sel, setSel] = useState<number | null>(null);
  const out = useFaded(range(cards.length).filter((i) => cards[i]!.fault), desk.hint);
  return (
    <div className="nd-sources nd-sources--worthy">
      {cards.map((c, i) => (
        <button
          key={c.text}
          type="button"
          data-choice={i}
          className={cx('nd-source nd-source--open nd-source--copy', sel === i && (c.fault ? 'nd-source--bad' : 'nd-source--good'), out.has(i) && 'nd-out')}
          disabled={desk.done || out.has(i)}
          onClick={() => {
            setSel(i);
            if (c.fault) desk.miss(c.fault);
            else desk.win();
          }}
        >
          <span>{c.text}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------- Kata yang adil ---------- */
function FairPart({ t, desk }: PartProps<'fair'>) {
  const words = useMemo(() => t.sentence.split(' '), [t]);
  const cards = useMemo(() => shuffle(t.choices), [t]);
  const [sel, setSel] = useState<number | null>(null);
  const [found, setFound] = useState(false);
  const [put, setPut] = useState<number | null>(null);
  const outWord = useFaded(range(words.length).filter((i) => judgeWord(t, words[i]!)), found ? 0 : desk.hint);
  const outCard = useFaded(range(cards.length).filter((i) => cards[i]!.fault), found ? desk.hint : 0);
  function tapWord(i: number) {
    setSel(i);
    const f = judgeWord(t, words[i]!);
    if (f) return desk.miss(f);
    setFound(true);
    desk.next(NEWS_LINES.replace);
  }
  function pick(i: number) {
    setPut(i);
    const f = cards[i]!.fault;
    if (f) desk.miss(f);
    else desk.win();
  }
  return (
    <>
      <div className="nd-fair">
        <div className="nd-proof">
          <b>Kejadian sebenarnya</b>
          <span>{t.fact}</span>
        </div>
        <Paper className="nd-paper--words" title="Berita yang ditulis">
          <div className="nd-words">
            {words.map((w, i) => {
              const loaded = found && bareWord(w) === t.word;
              return found ? (
                <span key={i} className={cx('nd-word nd-word--still', loaded && (put !== null ? (cards[put]!.fault ? 'nd-word--bad' : 'nd-word--good') : 'nd-word--cut'))}>
                  {loaded && put !== null ? w.replace(t.word, cards[put]!.text) : w}
                </span>
              ) : (
                <button key={i} type="button" data-word={i} className={cx('nd-word', sel === i && 'nd-word--sel', outWord.has(i) && 'nd-out')} disabled={outWord.has(i)} onClick={() => tapWord(i)}>
                  {w}
                </button>
              );
            })}
          </div>
        </Paper>
      </div>
      {found && (
        <div className="nd-tray">
          {cards.map((c, i) => (
            <button key={c.text} type="button" data-choice={i} className={cx('nd-card', put === i && 'nd-card--put', outCard.has(i) && 'nd-out')} disabled={desk.done || outCard.has(i)} onClick={() => pick(i)}>
              {c.text}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Part({ t, desk }: { t: NewsTask; desk: Desk }) {
  switch (t.kind) {
    case 'title':
      return <TitlePart t={t} desk={desk} />;
    case 'ask':
      return <AskPart t={t} desk={desk} />;
    case 'cut':
      return <CutPart t={t} desk={desk} />;
    case 'opinion':
      return <OpinionPart t={t} desk={desk} />;
    case 'infer':
      return <InferPart t={t} desk={desk} />;
    case 'clash':
      return <ClashPart t={t} desk={desk} />;
    case 'source':
      return <SourcePart t={t} desk={desk} />;
    case 'worthy':
      return <WorthyPart t={t} desk={desk} />;
    case 'fair':
      return <FairPart t={t} desk={desk} />;
  }
}

interface StepProps {
  step: NewsStep;
  first: boolean;
  last: boolean;
  say: string;
  challenge?: boolean;
  setRepeat: (fn: (() => void) | null) => void;
  onMiss: () => void;
  onDone: () => void;
}

function StepPlay({ step, first, last, say, challenge, setRepeat, onMiss, onDone }: StepProps) {
  const [prompt, setPrompt] = useState(say);
  const [note, setNote] = useState<NewsFault | null>(null);
  const [misses, setMisses] = useState(0);
  const [done, setDone] = useState(false);
  const ended = useRef(false);
  const wrap = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Petunjuk pertama di level sudah dibacakan shell.
  const spoken = useRef(first ? say : '');
  useEffect(() => {
    if (spoken.current !== prompt) {
      spoken.current = prompt;
      speak(prompt);
    }
    setRepeat(() => speak(prompt));
    return () => setRepeat(null);
  }, [prompt, setRepeat]);

  const desk: Desk = {
    done,
    hint: misses >= 3 ? 2 : misses >= 2 ? 1 : 0,
    miss: (fault) => {
      if (ended.current) return;
      setMisses((m) => m + 1);
      setNote(fault);
      onMiss();
      sfx('wrong');
      speak(NEWS_LINES[fault]);
    },
    clearNote: () => setNote(null),
    next: (text) => {
      sfx('correct');
      setNote(null);
      setMisses(0);
      setPrompt(text);
    },
    win: () => {
      if (ended.current) return;
      ended.current = true;
      setNote(null);
      setDone(true);
      sfx('correct');
      buzz();
      const r = wrap.current?.getBoundingClientRect();
      if (r) sparkleAt(r.left + r.width / 2, r.top + r.height * 0.45, 12);
      timer.current = window.setTimeout(onDone, 1500);
    },
  };

  return (
    <div className="nd-wrap" data-kind={step.task.kind} data-done={done} ref={wrap}>
      <div className="nd-bg" aria-hidden />
      <div className="nd-head">
        <Reader mood={done ? 'happy' : note ? 'puzzled' : 'read'} />
        <p className={cx('nd-prompt', note && 'nd-prompt--note')} aria-live="polite">
          <span>
            {challenge && <span className="nd-chip">Tantangan</span>}
            {note ? NEWS_LINES[note] : prompt}
          </span>
        </p>
      </div>
      <Part t={step.task} desk={desk} />
      {done && (
        <div className="nd-stamp" aria-hidden>
          {last ? 'TERBIT' : 'BERES'}
        </div>
      )}
    </div>
  );
}

export default function NewsDesk({ level, onCorrect, onWrong, setRepeat }: TemplateProps<'news-desk'>) {
  const { steps, challenge } = level.data;
  const [si, setSi] = useState(0);
  const last = si === steps.length - 1;
  return (
    <StepPlay
      key={si}
      step={steps[si]!}
      first={si === 0}
      last={last}
      say={si === 0 ? level.narration : (steps[si]!.say ?? level.narration)}
      challenge={challenge}
      setRepeat={setRepeat}
      onMiss={() => onWrong(true)}
      onDone={() => (last ? onCorrect() : setSi(si + 1))}
    />
  );
}
