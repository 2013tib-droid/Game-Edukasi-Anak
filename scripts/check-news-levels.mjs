/**
 * Periksa semua varian template `news-desk` (Meja Redaksi).
 *
 *     node scripts/check-news-levels.mjs
 *
 * Membundel config ASLI dan `src/engine/core/newsDesk.ts`, lalu memeriksa:
 *  1. 9 slot × 6 varian, jenis tugasnya sesuai rancangan, varian tak kembar.
 *  2. Tepat satu jawaban benar; SEMUA kombinasi pilihan dicoba lewat penilai
 *     engine dan hanya jawaban yang tertulis di config yang diterima.
 *  3. Jawabannya tidak bocor: judul/simpulan/sumber yang benar tidak selalu
 *     yang terpanjang, dan letak kalimat jawabannya berganti-ganti.
 *  4. Jebakannya ada: kalimat melenceng memakai kata dari beritanya, pendapat
 *     tanpa penanda "menurutku", jawaban `ask` belum tertulis di berita.
 *  5. Teks cukup pendek untuk HP 320 px; yang dibacakan tanpa digit & ≤ 75.
 *
 * Kalau gagal: ubah soalnya — jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import path from 'node:path';

const spec = (f) => path.resolve(f).replaceAll('\\', '/');
const out = await build({
  stdin: {
    contents:
      `export { default as config } from ${JSON.stringify(spec('src/games/sd3/meja-redaksi.ts'))};\n` +
      `export * from ${JSON.stringify(spec('src/engine/core/newsDesk.ts'))};`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'neutral',
  alias: { '@': path.resolve('src') },
  define: { 'import.meta.env.BASE_URL': '"/"' },
});
const M = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);

let problems = 0;
const fail = (where, msg) => {
  problems += 1;
  console.error(`✗ ${where}: ${msg}`);
};
const words = (s) => s.toLowerCase().replace(/[^a-z0-9.\s-]/g, ' ').split(/\s+/).map((w) => w.replace(/^[.-]+|[.-]+$/g, '')).filter(Boolean);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const long = (w, text, max) => text.length > max && fail(w, `${text.length} > ${max} karakter: "${text}"`);

const KINDS = [['title'], ['ask'], ['cut'], ['opinion'], ['infer'], ['clash'], ['source'], ['fair'], ['worthy', 'clash', 'title']];
if (M.config.levels.length !== KINDS.length) fail('config', `${M.config.levels.length} slot`);

/** jenis → daftar { rightLongest, spot } untuk pemeriksaan "tidak bocor". */
const tell = {};
const note = (kind, row) => (tell[kind] ??= []).push(row);
function cards(w, kind, list, max) {
  if (list.length !== 3) fail(w, `${list.length} pilihan`);
  if (new Set(list.map((c) => c.text)).size !== list.length) fail(w, 'pilihan kembar');
  const right = list.filter((c) => !c.fault && c.at === undefined);
  if (right.length !== 1) fail(w, `${right.length} pilihan benar`);
  for (const c of list) {
    long(w, c.text, max);
    if (c.fault && !M.NEWS_LINES[c.fault]) fail(w, `alasan ${c.fault}`);
  }
  note(kind, { rightLongest: list.every((c) => c === right[0] || c.text.length < right[0]?.text.length) });
}
function article(w, lines, min, maxLine) {
  if (lines.length < min) fail(w, `${lines.length} kalimat`);
  if (new Set(lines).size !== lines.length) fail(w, 'kalimat kembar');
  for (const l of lines) {
    long(w, l, maxLine);
    if (!/[.!?"]$/.test(l)) fail(w, `tanpa tanda baca akhir: "${l}"`);
  }
}

let variants = 0;
M.config.levels.forEach((slot, si) => {
  if (slot.length !== 6) fail(`slot ${si + 1}`, `${slot.length} varian`);
  if (new Set(slot.map((l) => JSON.stringify(l.data))).size !== slot.length) fail(`slot ${si + 1}`, 'varian kembar');
  slot.forEach((lvl, vi) => {
    variants += 1;
    const at = `${lvl.id} v${vi}`;
    if (lvl.id !== `l${si + 1}`) fail(at, 'id level salah');
    if (!same(lvl.data.steps.map((s) => s.task.kind), KINDS[si])) fail(at, 'jenis tugas tidak sesuai rancangan');
    if (!!lvl.data.challenge !== (si === 7)) fail(at, 'label Tantangan');
    lvl.data.steps.forEach((st, k) => {
      const w = `${at} langkah ${k + 1}`;
      const t = st.task;
      for (const text of [k === 0 ? lvl.narration : st.say, ...M.newsLines(st)]) {
        if (!text) fail(w, 'tanpa kalimat');
        else if (/\d/.test(text)) fail(w, `narasi berangka "${text}"`);
        else long(w, text, 75);
      }
      if (t.title) long(w, t.title, 26);
      if (t.kind === 'title') {
        article(w, t.lines, 4, 56);
        long(w, t.lines.join(' '), 175);
        cards(w, 'title', t.choices, 38);
        const body = new Set(words(t.lines.join(' ')));
        if (!t.choices.some((c) => c.fault === 'narrow') || !t.choices.some((c) => c.fault === 'absent')) fail(w, 'pengecoh judul kurang');
        for (const c of t.choices) if (c.fault === 'narrow' && !words(c.text).some((x) => x.length > 3 && body.has(x))) fail(w, `judul sempit tak menyebut isi: ${c.text}`);
      } else if (t.kind === 'ask') {
        article(w, t.lines, 3, 46);
        cards(w, 'ask', t.choices, 34);
        long(w, t.answer, 46);
        for (const c of t.choices) if (!c.text.endsWith('?')) fail(w, `bukan pertanyaan: ${c.text}`);
        if (t.lines.includes(t.answer)) fail(w, 'jawabannya sudah tertulis');
        const spots = t.choices.flatMap((c) => (c.at === undefined ? [] : [c.at]));
        if (new Set(spots).size !== 2 || spots.some((i) => !t.lines[i])) fail(w, `baris ${spots}`);
      } else if (t.kind === 'cut') {
        article(w, t.lines, 5, 46);
        const ok = t.lines.map((_, i) => i).filter((i) => M.judgeCut(t, i) === null);
        if (!same(ok, [t.out])) fail(w, `yang diterima ${ok}`);
        const rest = new Set(words([t.title, ...t.lines.filter((_, i) => i !== t.out)].join(' ')));
        if (!words(t.lines[t.out]).some((x) => x.length > 3 && rest.has(x))) fail(w, 'kalimat melenceng tanpa kata pengecoh');
        note('cut', { spot: t.out });
      } else if (t.kind === 'opinion') {
        article(w, t.lines, 6, 40);
        const right = [...t.opinions].sort().join();
        for (let m = 1; m < 1 << t.lines.length; m += 1) {
          const pick = t.lines.map((_, i) => i).filter((i) => m & (1 << i));
          if ((M.judgeOpinions(t, pick) === null) !== (pick.join() === right)) fail(w, `kombinasi ${pick}`);
        }
        if (t.opinions.length < 2 || t.opinions.length > 3) fail(w, `${t.opinions.length} pendapat`);
        if (t.opinions.includes(t.trap) || !t.lines[t.trap]) fail(w, 'jebakan');
        for (const l of t.lines) if (/menurut|saya rasa|kurasa|pendapat/i.test(l)) fail(w, `penanda pendapat: ${l}`);
        for (const i of t.opinions) if (/\d/.test(t.lines[i])) fail(w, `pendapat berangka: ${t.lines[i]}`);
        note('opinion', { spot: right });
      } else if (t.kind === 'infer') {
        article(w, t.lines, 4, 46);
        cards(w, 'infer', t.claims, 32);
        const ok = t.lines.map((_, i) => i).filter((i) => M.judgeProof(t, i) === null);
        if (!same(ok, t.proof) || ok.length > 2) fail(w, `bukti ${ok}`);
        note('proof', { spot: ok.join() });
      } else if (t.kind === 'clash') {
        article(w, t.a, 3, 36);
        article(w, t.b, 3, 36);
        if (t.a.length !== 3 || t.b.length !== 3) fail(w, 'catatan harus tiga baris');
        const ok = [];
        for (let i = 0; i < 3; i += 1) {
          if (t.a[i] === t.b[i]) fail(w, `baris kembar "${t.a[i]}"`);
          for (let j = 0; j < 3; j += 1) if (M.judgeClash(t, i, j) === null) ok.push([i, j]);
        }
        if (!same(ok, [[t.clash, t.clash]])) fail(w, `pasangan ${JSON.stringify(ok)}`);
        note('clash', { spot: t.clash });
        if (t.proof) {
          long(w, `${t.proof.text}`, 34);
          const p = new Set(words(t.proof.text));
          const only = (x, y) => words(x).filter((v) => p.has(v) && !words(y).includes(v)).length;
          const [good, bad] = t.proof.right === 'a' ? [t.a, t.b] : [t.b, t.a];
          if (!only(good[t.clash], bad[t.clash]) || only(bad[t.clash], good[t.clash])) fail(w, 'bukti tidak memihak catatan yang benar');
          note('proofSide', { spot: t.proof.right });
        }
      } else if (t.kind === 'source') {
        cards(w, 'source', t.sources, 52);
        long(w, t.ask, 38);
        for (const s of t.sources) long(w, s.from, 24);
        if (new Set(t.sources.map((s) => s.from)).size !== 3) fail(w, 'nama sumber kembar');
        if (new Set(t.sources.map((s) => s.fault)).size !== 3) fail(w, 'alasan kelirunya sama');
      } else if (t.kind === 'worthy') {
        cards(w, 'worthy', t.choices, 54);
      } else if (t.kind === 'fair') {
        cards(w, 'fair', t.choices, 22);
        long(w, t.fact, 52);
        long(w, t.sentence, 44);
        const ok = t.sentence.split(' ').filter((x) => M.judgeWord(t, x) === null);
        if (ok.length !== 1) fail(w, `${ok.length} kata diterima`);
        if (words(t.fact).includes(t.word)) fail(w, 'kata memihak ada di kejadian sebenarnya');
      } else fail(w, `jenis tak dikenal ${t.kind}`);
    });
  });
});

for (const [kind, rows] of Object.entries(tell)) {
  const longest = rows.filter((r) => r.rightLongest).length;
  if (longest > rows.length / 2) fail(kind, `jawaban benar terpanjang di ${longest} dari ${rows.length} varian`);
  const spots = rows.filter((r) => 'spot' in r).map((r) => r.spot);
  if (spots.length && kind !== 'proofSide' && new Set(spots).size < 3) fail(kind, `letak jawaban cuma ${[...new Set(spots)]}`);
  if (kind === 'proofSide' && new Set(spots).size < 2) fail(kind, 'bukti selalu membela catatan yang sama');
}

if (problems) {
  console.error(`\n${problems} masalah di Meja Redaksi.`);
  process.exit(1);
}
console.log(`Meja Redaksi: ${variants} varian sah.`);
