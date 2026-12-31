/**
 * Collect every line of Indonesian narration the app can ever speak, so it can
 * be rendered once as real TTS audio (Azure `id-ID-GadisNeural`) instead of
 * relying on whatever voice a parent's phone happens to have installed.
 *
 *     node scripts/extract-narration.mjs          # report + write lines.json
 *     node scripts/extract-narration.mjs --quiet  # write only
 *
 * Narration is NOT a plain string list in the configs: it is built by typed
 * builders per variant, and a "slot" may hold dozens of variants the engine
 * picks between at play time. So this bundles the real config modules (same
 * trick as `check-item-ids.mjs`) and walks the FINISHED level data — every
 * variant of every slot, not just the ones a single session would draw.
 *
 * Output: `scripts/narration-lines.json`, the input for the render script.
 * Each entry is `{ key, text, scope }` where `key` is a content hash: change a
 * line's wording and it gets a new key (new audio file), leave it alone and
 * the existing file is reused. `scope` decides which folder the audio lands in
 * so a game only downloads its own voice files:
 *   - a game id  → spoken only by that game
 *   - `shared`   → spoken by several games
 *   - `engine`   → spoken by the shell on every game (praise, "coba lagi")
 *
 * SCOPE NAMES MUST NOT START WITH `_` (or `.`). GitHub Pages runs Jekyll on
 * the published branch, and Jekyll silently DROPS every file and folder whose
 * name starts with an underscore — so `_shared/` and `_engine/` were 404 on
 * the live site while being perfectly present in the repo, and every line in
 * them fell back to the phone's own voice (owner's report, 2026-09-04: the
 * newest game, Rute Kendaraan, has 22 of its 31 lines in the shared scope).
 * The two scope names below are therefore reserved: no game may use `shared`
 * or `engine` as its id.
 */
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const OUT_FILE = 'scripts/narration-lines.json';

/**
 * The two non-game scopes. Plain names on purpose — see the header: a leading
 * underscore makes GitHub Pages (Jekyll) drop the whole folder from the
 * published site. Reserved: no game id may be `shared` or `engine`.
 */
const SHARED_SCOPE = 'shared';
const ENGINE_SCOPE = 'engine';

/**
 * Fixed lines spoken by the engine itself, not by any config:
 * `GameShell` praise/retry (see handleCorrect/handleWrong).
 */
// 'Bagus! Tulis sekali lagi!' = between rounds of a `tracing` level with
// `repeat` (AGAIN_LINE in Tracing.tsx — keep the two identical).
// The last line = a locked stage on a `stageMap` is touched (LOCKED_LINE in
// StageMapView.tsx — keep the two identical).
// 'Game ini bagian dari versi lengkap…' = the locked-game screen (LOCK_LINE in
// src/portal/LockScreen.tsx — keep the two identical).
const ENGINE_LINES = [
  'Hebat! Kamu benar!',
  'Selamat! Kamu hebat sekali!',
  'Coba lagi, kamu pasti bisa!',
  'Bagus! Tulis sekali lagi!',
  'Tahap ini masih terkunci. Selesaikan tahap sebelumnya dulu ya!',
  'Game ini bagian dari versi lengkap. Minta bantuan Ayah atau Bunda untuk membukanya, ya!',
];

/**
 * Option labels in `StoryChoice`. The engine SHUFFLES options per page, so any
 * option can end up under any letter — every letter a page could use has to be
 * rendered, or a shuffled story would fall back to the robot voice.
 */
const LETTERS = ['A', 'B', 'C', 'D'];

const gameFiles = [];
for (const group of ['tk', 'sd1', 'sd2', 'sd3']) {
  for (const file of readdirSync(`src/games/${group}`)) {
    // letters.ts is a shared helper module, not a game config.
    if (file.endsWith('.ts') && file !== 'letters.ts') gameFiles.push(`src/games/${group}/${file}`);
  }
}

async function load(contents) {
  const out = await build({
    stdin: { contents, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
    alias: { '@': path.resolve('src') },
    define: { 'import.meta.env.BASE_URL': '"/"' },
  });
  const b64 = Buffer.from(out.outputFiles[0].text).toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

// Path di-JSON.stringify DAN backslash-nya dijadikan garis miring biasa.
// Di Windows path.resolve menghasilkan `C:\Users\...`; ditanam mentah ke
// dalam string import, backslash-nya dimakan sebagai escape dan esbuild
// gagal "Could not resolve". `file://` URL bukan jawabannya — esbuild tidak
// menerimanya sebagai specifier. `C:/Users/...` diterima keduanya, dan di
// Linux (CI) penggantian ini tidak mengubah apa pun.
const mod = await load(
  gameFiles.map((f, i) => `import c${i} from ${JSON.stringify(path.resolve(f).split(path.sep).join('/'))};`).join('\n') +
    `\nexport const configs = [${gameFiles.map((_, i) => `c${i}`).join(',')}];` +
    `\nexport { sentenceText } from ${JSON.stringify(path.resolve('src/engine/core/wordTrain.ts').split(path.sep).join('/'))};` +
    `\nexport { mixPaint, mixLine, batikLine } from ${JSON.stringify(path.resolve('src/engine/core/paint.ts').split(path.sep).join('/'))};` +
    `\nexport { CODE_LINES } from ${JSON.stringify(path.resolve('src/engine/core/codeQuest.ts').split(path.sep).join('/'))};` +
    `\nexport { PATH_LINES, parsePathBoard } from ${JSON.stringify(path.resolve('src/engine/core/colorPath.ts').split(path.sep).join('/'))};` +
    `\nexport { SPOT_LINES } from ${JSON.stringify(path.resolve('src/engine/core/spotDiff.ts').split(path.sep).join('/'))};` +
    `\nexport { FEEL_LINES, FEEL_ACTIONS } from ${JSON.stringify(path.resolve('src/engine/core/feelings.ts').split(path.sep).join('/'))};` +
    `\nexport { COMPASS_LINES } from ${JSON.stringify(path.resolve('src/engine/core/compass.ts').split(path.sep).join('/'))};` +
    `\nexport { bathLines } from ${JSON.stringify(path.resolve('src/engine/core/bath.ts').split(path.sep).join('/'))};` +
    `\nexport { BALANCE_LINES } from ${JSON.stringify(path.resolve('src/engine/core/balance.ts').split(path.sep).join('/'))};` +
    `\nexport { MYSTERY_LINES } from ${JSON.stringify(path.resolve('src/engine/core/mystery.ts').split(path.sep).join('/'))};` +
    `\nexport { POTTERY_LINES } from ${JSON.stringify(path.resolve('src/engine/core/pottery.ts').split(path.sep).join('/'))};` +
    `\nexport { CATCH_LINES } from ${JSON.stringify(path.resolve('src/engine/core/catchFall.ts').split(path.sep).join('/'))};` +
    `\nexport { depotLines } from ${JSON.stringify(path.resolve('src/engine/core/depot.ts').split(path.sep).join('/'))};` +
    `\nexport { gateLines } from ${JSON.stringify(path.resolve('src/engine/core/gate.ts').split(path.sep).join('/'))};` +
    `\nexport { newsLines } from ${JSON.stringify(path.resolve('src/engine/core/newsDesk.ts').split(path.sep).join('/'))};` +
    `\nexport { seaLines } from ${JSON.stringify(path.resolve('src/engine/core/sea.ts').split(path.sep).join('/'))};` +
    `\nexport { cubeLines } from ${JSON.stringify(path.resolve('src/engine/core/cubes.ts').split(path.sep).join('/'))};` +
    `\nexport { shopLines } from ${JSON.stringify(path.resolve('src/engine/core/discount.ts').split(path.sep).join('/'))};` +
    `\nexport { cipherLines } from ${JSON.stringify(path.resolve('src/engine/core/cipher.ts').split(path.sep).join('/'))};` +
    `\nexport { rhythmLines } from ${JSON.stringify(path.resolve('src/engine/core/rhythm.ts').split(path.sep).join('/'))};` +
    `\nexport { RATIO_LINES } from ${JSON.stringify(path.resolve('src/engine/core/ratio.ts').split(path.sep).join('/'))};` +
    `\nexport { MAZE_LINES } from ${JSON.stringify(path.resolve('src/engine/core/maze.ts').split(path.sep).join('/'))};` +
    `\nexport { linesOf as wireLines } from ${JSON.stringify(path.resolve('src/engine/core/circuit.ts').split(path.sep).join('/'))};` +
    `\nexport { phraseText, VOY_LINES } from ${JSON.stringify(path.resolve('src/engine/core/wordVoyage.ts').split(path.sep).join('/'))};`,
);

/**
 * Spoken form of a config string. Configs glue equation halves together with
 * non-breaking spaces so a phone never wraps "= ?" onto its own line — that is
 * a layout trick, and TTS should just see an ordinary space.
 */
function spoken(text) {
  return text.replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
}

function keyOf(text) {
  return createHash('sha1').update(text).digest('hex').slice(0, 12);
}

/**
 * Which voice renders a line (owner's decision, 2026-08-07): the storyteller
 * voice `ardi` for the interactive stories, `gadis` for everything else.
 */
const STORY_VOICE = 'ardi';
/**
 * ENGLISH voice (Kapten Kata, owner's decision 2026-10-10): every English word
 * and sentence of a `word-voyage` level is rendered by an en-US voice — an
 * Indonesian voice reading "elephant" teaches the wrong sound. Instructions
 * stay Indonesian (Gadis). See VOICES in render-narration.mjs.
 */
const ENGLISH_VOICE = 'en';
const DEFAULT_VOICE = 'gadis';

/** text → { games: Set, voices: Set } */
const lines = new Map();

function add(text, gameId, voice = DEFAULT_VOICE) {
  const clean = spoken(text ?? '');
  if (!clean) return;
  if (!lines.has(clean)) lines.set(clean, { games: new Set(), voices: new Set() });
  const row = lines.get(clean);
  row.games.add(gameId);
  row.voices.add(voice);
}

/** Every variant of every slot, flattened. */
function levelsOf(config) {
  return config.levels.flatMap((slot) => (Array.isArray(slot) ? slot : [slot]));
}

for (const config of mod.configs) {
  // A game called `shared`/`engine` would land its audio in the folder those
  // scopes own and quietly steal lines from it.
  if (config.id === SHARED_SCOPE || config.id === ENGINE_SCOPE) {
    console.error(`\nId game "${config.id}" bentrok dengan scope suara. Ganti id game-nya.`);
    process.exit(1);
  }
  // Stage map (Tangga Membaca): its heading is read aloud when the map opens.
  add(config.stageMap?.title, config.id, DEFAULT_VOICE);

  for (const level of levelsOf(config)) {
    // Mixed games declare the template per level; homogeneous ones once.
    const isStory = (level.template ?? config.template) === 'story-choice';
    const voice = isStory ? STORY_VOICE : DEFAULT_VOICE;
    add(level.narration, config.id, voice);
    // Closing line of a game without right/wrong (Mandi Busa) — the shell says
    // it instead of "Hebat! Kamu benar!".
    add(level.cheer, config.id, voice);

    // clock-set (Waktu Tepat): later steps and the closing question speak too.
    for (const step of level.data?.steps ?? []) {
      add(step.say, config.id, voice);
      // fraction-kitchen (Bagi Kue): the follow-up question after sharing /
      // stacking / filling is read aloud when it appears.
      add(step.task?.question, config.id, voice);
      // light-lab (Lab Cahaya & Bunyi): the friend's line heard through the
      // tin-can phone once the string is taut.
      add(step.task?.line, config.id, voice);
      // paint-studio (Sanggar Warna): every colour the bowl can end up as is
      // named aloud ("Jadi warna ungu!") — any two tubes, the same tube twice
      // included — and a recognised batik motif names its home region.
      if (step.task?.kind === 'mix') {
        for (const a of step.task.tubes) for (const b of step.task.tubes) add(mod.mixLine(mod.mixPaint(a, b)), config.id, voice);
      }
      if (step.task?.kind === 'batik' && step.task.mode === 'name') add(mod.batikLine(step.task.motif), config.id, voice);
    }
    add(level.data?.ask?.prompt, config.id, voice);

    // word-train (Susun Kalimat): later rounds speak their own prompt, and
    // every sentence is read aloud as the train leaves (sentenceText — the
    // SAME function the template calls, so the text can never drift).
    for (const round of level.data?.rounds ?? []) {
      add(round.say, config.id, voice);
      add(mod.sentenceText(round.words), config.id, voice);
      // The child may build an `alt` order instead — it is read back as built.
      for (const alt of round.alt ?? []) add(mod.sentenceText(alt), config.id, voice);
    }

    // code-quest (Kode Kelinci · Misi Kode): card names are read aloud when
    // touched, and a failed run says why (CODE_LINES — the SAME object the
    // template uses). Only the 🔁 card's name when the level has a loop rail.
    if ((level.template ?? config.template) === 'code-quest') {
      const L = mod.CODE_LINES;
      for (const d of ['atas', 'kanan', 'bawah', 'kiri']) add(L.card[d], config.id, voice);
      if (level.data.loop) {
        add(L.card.ulangi, config.id, voice);
        for (const line of [L.over, L.noTimes, L.loopEmpty, ...Object.values(L.times)]) add(line, config.id, voice);
      }
      for (const line of [L.bump, L.short, L.empty]) add(line, config.id, voice);
      if (level.data.grid.some((row) => row.includes('*'))) add(L.missing, config.id, voice);
      continue;
    }

    // color-path (Petak Ajaib · Kode Warna): the arrow card and the colour
    // pad/rule are read aloud when touched, and a failed run says why
    // (PATH_LINES — the SAME object the template uses).
    if ((level.template ?? config.template) === 'color-path') {
      const L = mod.PATH_LINES;
      const board = mod.parsePathBoard(level.data.grid);
      for (const d of ['atas', 'kanan', 'bawah', 'kiri']) add(L.dir[d], config.id, voice);
      for (const c of board.colors) add(L.color[c], config.id, voice);
      for (const line of [L.bump, L.loop, L.empty]) add(line, config.id, voice);
      if (board.pickups.length) add(L.missing, config.id, voice);
      continue;
    }

    // spot-diff (Cari Beda · Teliti Gambar · Mata Jeli): levels with a hidden
    // difference count say so when "Sudah semua!" is pressed too early.
    if ((level.template ?? config.template) === 'spot-diff' && level.data.hidden) {
      add(mod.SPOT_LINES.notYet, config.id, voice);
    }

    // face-feel (Wajah Perasaan): touching a face card says the feeling's
    // name, an action card says its label; shaping a face says the target's
    // name when right and "wajahnya masih …" when not (any reading is
    // possible); a good deed is answered by a closing line (FEEL_LINES /
    // FEEL_ACTIONS — the SAME objects the template uses).
    if ((level.template ?? config.template) === 'face-feel') {
      const L = mod.FEEL_LINES;
      for (const st of level.data.steps) {
        const t = st.task;
        if (t.kind === 'pick') for (const c of t.choices) add(L.name[c], config.id, voice);
        if (t.kind === 'help') {
          for (const c of t.choices) add(mod.FEEL_ACTIONS[c].label, config.id, voice);
          add(t.who ? L.helped : L.calm, config.id, voice);
        }
        if (t.kind === 'make' || t.kind === 'mirror') {
          add(L.name[t.target], config.id, voice);
          for (const line of Object.values(L.notYet)) add(line, config.id, voice);
        }
      }
      continue;
    }

    // balance-scale (Timbangan Seimbang): a pegged scale released while still
    // lopsided says so; "fewest" says when there are too many blocks; pressing
    // "Lepas pasak!" on an empty pan asks for a block first; an "equation"
    // step asks for the matching sentence (BALANCE_LINES — the SAME object the
    // template uses).
    if ((level.template ?? config.template) === 'balance-scale') {
      const L = mod.BALANCE_LINES;
      for (const st of level.data.steps) {
        if (st.peg) {
          add(L.heavy, config.id, voice);
          add(L.empty, config.id, voice);
        }
        if (st.mode === 'fewest') add(L.tooMany, config.id, voice);
        if (st.mode === 'equation') add(L.pick, config.id, voice);
      }
      continue;
    }

    // mystery-box (Kotak Misteri): the prompt changes once the box stands alone,
    // and each kind of wrong move says why (MYSTERY_LINES — the SAME object the
    // template uses). Later steps' sentences come through `steps[].say`.
    if ((level.template ?? config.template) === 'mystery-box') {
      const L = mod.MYSTERY_LINES;
      for (const st of level.data.steps) {
        if (st.mode !== 'fill') add(L.tilt, config.id, voice);
        if (st.mode === 'ops') for (const line of [L.idle, L.fill]) add(line, config.id, voice);
        if (st.mode !== 'pair') add(L.wrongFill, config.id, voice);
        if (st.story) add(L.matched, config.id, voice);
      }
      continue;
    }

    // compass-map (Kurir Kompas): pressing "Sampai!" in the wrong place asks
    // the child to check the compass rose again (COMPASS_LINES — the SAME
    // object the template uses). Step sentences come through `steps[].say`.
    if ((level.template ?? config.template) === 'compass-map') {
      if (level.data.steps.some((st) => st.task.kind === 'follow' || st.task.kind === 'go')) add(mod.COMPASS_LINES.check, config.id, voice);
      continue;
    }

    // wire-lab (Bengkel Listrik): short circuits, "belum seri/paralel" and the
    // other nudges are read aloud (WIRE_LINES via linesOf — the SAME sentences
    // the template speaks). Later steps' lines come through `steps[].say`.
    if ((level.template ?? config.template) === 'wire-lab') {
      for (const st of level.data.steps) for (const line of mod.wireLines(st.task)) add(line, config.id, voice);
      continue;
    }

    // pottery (Bengkel Gerabah): pressing "Sudah" while the clay is still far
    // from the outline gives a nudge (POTTERY_LINES — the SAME object the
    // template uses), and a finished pot is shown off with one fact. Later
    // steps' lines come through `steps[].say`.
    if ((level.template ?? config.template) === 'pottery') {
      if (level.data.steps[0].mode === 'contoh') add(mod.POTTERY_LINES.near, config.id, voice);
      add(level.data.fact, config.id, voice);
      continue;
    }

    // ratio-mix (Racik Rasa): serving a drink that isn't right yet says how it
    // tastes (RATIO_LINES — the SAME object the template uses). Later steps'
    // lines and the follow-up question come through the `steps` loop above.
    if ((level.template ?? config.template) === 'ratio-mix') {
      const L = mod.RATIO_LINES;
      for (const st of level.data.steps) {
        const t = st.task;
        if (t.kind === 'split' || (t.kind === 'pour' && t.recipe.susu === undefined)) for (const l of [L.sweet, L.weak]) add(l, config.id, voice);
        if (t.kind === 'pour' && t.recipe.susu !== undefined) add(L.off, config.id, voice);
        if (t.kind === 'pour' && t.goal === 'gelas') for (const l of [L.few, L.many]) add(l, config.id, voice);
      }
      continue;
    }
    // cipher-desk (Sandi Rahasia): same idea as sea-chart below, cipherLines.
    if ((level.template ?? config.template) === 'cipher-desk') {
      for (const st of level.data.steps) for (const line of mod.cipherLines(st.task)) add(line, config.id, voice);
      continue;
    }
    // sea-chart (Kapal Penjelajah): each typical mistake has its own sentence
    // (seaLines — the SAME sentences the template speaks). Later steps' lines
    // come through the `steps` loop above.
    if ((level.template ?? config.template) === 'sea-chart') {
      for (const st of level.data.steps) for (const line of mod.seaLines(st.task)) add(line, config.id, voice);
      continue;
    }
    // cube-city (Kota Kubus): each typical mistake has its own sentence, and a
    // step can have a second half (cubeLines — the SAME sentences the template
    // speaks). Later steps' lines come through the `steps` loop above.
    if ((level.template ?? config.template) === 'cube-city') {
      for (const st of level.data.steps) for (const line of mod.cubeLines(st.task)) add(line, config.id, voice);
      continue;
    }
    // discount-shop (Toko Diskon): each typical mistake has its own sentence
    // (shopLines — the SAME sentences the template speaks). Later steps' lines
    // come through the `steps` loop above.
    if ((level.template ?? config.template) === 'discount-shop') {
      for (const st of level.data.steps) for (const line of mod.shopLines(st.task)) add(line, config.id, voice);
      continue;
    }
    // rhythm-twin (Irama Kembar): each typical mistake has its own sentence
    // (rhythmLines — the SAME sentences the template speaks). Later steps'
    // lines come through the `steps` loop above.
    if ((level.template ?? config.template) === 'rhythm-twin') {
      for (const st of level.data.steps) for (const line of mod.rhythmLines(st.task)) add(line, config.id, voice);
      continue;
    }
    // robot-depot (Robot Gudang): every way a program can fail is named aloud
    // (depotLines — the SAME sentences the template speaks). Later steps' lines
    // come through the `steps` loop above.
    if ((level.template ?? config.template) === 'robot-depot') {
      for (const st of level.data.steps) for (const line of mod.depotLines(st)) add(line, config.id, voice);
      continue;
    }

    // logic-gate (Gerbang Logika): every reply and the meaning of dan/atau/bukan
    // (gateLines — the SAME sentences the template speaks). Later steps' lines
    // come through the `steps` loop above.
    if ((level.template ?? config.template) === 'logic-gate') {
      for (const st of level.data.steps) for (const line of mod.gateLines(st)) add(line, config.id, voice);
      continue;
    }

    // news-desk (Meja Redaksi): the reader's reply to every wrong pick and the
    // second half of a step (newsLines — the SAME sentences the template
    // speaks). The articles themselves are read by the child, not aloud.
    if ((level.template ?? config.template) === 'news-desk') {
      for (const st of level.data.steps) for (const line of mod.newsLines(st)) add(line, config.id, voice);
      continue;
    }

    // bubble-bath (Mandi Busa): every later stage, and the second friend, is
    // announced by the template (bathLines — the SAME sentences it speaks).
    if ((level.template ?? config.template) === 'bubble-bath') {
      for (const line of mod.bathLines(level.data)) add(line, config.id, voice);
      continue;
    }

    // maze (Taman Labirin): the first dead end of a level is announced, and
    // arriving home without every pickup says so (MAZE_LINES — the SAME
    // object the template uses).
    if ((level.template ?? config.template) === 'maze') {
      add(mod.MAZE_LINES.deadEnd, config.id, voice);
      if (level.data.pickups?.length) add(mod.MAZE_LINES.missing, config.id, voice);
      if (level.data.puddles?.length) add(mod.MAZE_LINES.puddle, config.id, voice);
      continue;
    }

    // catch-fall (Tangkap Buah): the first golden fruit and the first
    // butterfly of a level are announced (CATCH_LINES — the SAME object the
    // template uses).
    if ((level.template ?? config.template) === 'catch-fall') {
      if (level.data.gold) add(mod.CATCH_LINES.gold, config.id, voice);
      if (level.data.butterfly) add(mod.CATCH_LINES.butterfly, config.id, voice);
      continue;
    }

    // word-voyage (Kapten Kata): the engine picks words from the island's
    // pool at play time, so EVERY word and sentence of the pool gets an
    // English clip. The boss line is Indonesian.
    if ((level.template ?? config.template) === 'word-voyage') {
      for (const w of level.data.words) add(w.en, config.id, ENGLISH_VOICE);
      for (const p of level.data.phrases ?? []) add(mod.phraseText(p), config.id, ENGLISH_VOICE);
      if (level.data.mode === 'boss') add(mod.VOY_LINES.bossWin, config.id, voice);
      continue;
    }

    // read-find (Detektif Bacaan): every sentence of the passage is read
    // aloud when the child touches it. Later steps' `say` is covered by the
    // clock-set loop above (same field name).
    for (const sentence of level.data?.sentences ?? []) add(sentence, config.id, voice);

    // Story pages carry their own spoken text, on top of the level narration.
    const pages = level.data?.pages;
    if (!Array.isArray(pages)) continue;
    for (const page of pages) {
      add(page.text, config.id, voice);
      if (!page.choices) continue;
      for (let i = 0; i < page.choices.length; i++) {
        const choice = page.choices[i];
        // Any option can land on any letter once shuffled (see LETTERS above).
        for (let slot = 0; slot < page.choices.length; slot++) {
          add(`Pilihan ${LETTERS[slot] ?? slot + 1}. ${choice.text}`, config.id, voice);
        }
        // Gentle nudge after a less-good choice.
        add(choice.feedback, config.id, voice);
      }
    }
  }
}

for (const text of ENGINE_LINES) add(text, ENGINE_SCOPE);

/* ---------- Write + report ---------- */

const entries = [...lines.entries()]
  .map(([text, { games, voices }]) => {
    const scope = games.has(ENGINE_SCOPE) ? ENGINE_SCOPE : games.size > 1 ? SHARED_SCOPE : [...games][0];
    // One line = one audio file, so a line a story shares with a non-story
    // game can't be in two voices — the neutral one wins.
    const voice = voices.size === 1 ? [...voices][0] : DEFAULT_VOICE;
    return { key: keyOf(text), text, scope, voice, games: [...games].sort() };
  })
  .sort((a, b) => a.scope.localeCompare(b.scope) || a.text.localeCompare(b.text));

const chars = entries.reduce((sum, e) => sum + e.text.length, 0);

// GUARD: one line = one audio file = one language. A text claimed by both the
// English voice and an Indonesian one would be rendered in only one of them.
const mixed = [...lines.entries()].filter(([, { voices }]) => voices.has(ENGLISH_VOICE) && voices.size > 1);
if (mixed.length > 0) {
  console.error(`\nBaris yang dipakai suara Inggris DAN Indonesia (${mixed.length}):\n`);
  for (const [text] of mixed) console.error(`  ${text}`);
  process.exit(1);
}

/*
 * GUARD: no digits in narration.
 *
 * A narration line is printed on screen AND handed to the voice engine, and a
 * digit is the one thing every engine reads in its OWN language: the rendered
 * Azure line "Ada 6 singa" came back as "Ada SIX singa" (owner's report,
 * 2026-08-07), and a phone falling back to `speechSynthesis` without an
 * Indonesian voice does the same. Spell it out with `terbilang()` from
 * `src/games/numbers.ts`; the numerals belong on the BOARD (`equation`, number
 * cards, the money board), where the child sees the symbol while hearing the
 * word. Failing here — before anything is written or rendered — stops a bad
 * line from ever becoming an audio file.
 */
const withDigits = entries.filter((e) => /[0-9]/.test(e.text));
if (withDigits.length > 0) {
  console.error(`\nAngka di narasi (${withDigits.length} baris) — akan terdengar salah:\n`);
  for (const e of withDigits) console.error(`  [${e.scope}] ${e.text}`);
  console.error(
    '\nTulis bilangannya dengan kata: terbilang() di src/games/numbers.ts.\n' +
      'Angkanya tetap tampil di papan (equation / kartu angka), bukan di narasi.',
  );
  process.exit(1);
}

writeFileSync(
  OUT_FILE,
  `${JSON.stringify({ generated: new Date().toISOString().slice(0, 10), count: entries.length, chars, lines: entries }, null, 2)}\n`,
);

if (process.argv.includes('--quiet')) process.exit(0);

/** Per-scope breakdown, biggest first. */
const perScope = new Map();
for (const e of entries) {
  const row = perScope.get(e.scope) ?? { count: 0, chars: 0 };
  row.count += 1;
  row.chars += e.text.length;
  perScope.set(e.scope, row);
}

const perVoice = new Map();
for (const e of entries) perVoice.set(e.voice, (perVoice.get(e.voice) ?? 0) + e.text.length);

console.log(`Narasi unik: ${entries.length} baris, ${chars.toLocaleString('id-ID')} karakter`);
console.log(
  `Suara: ${[...perVoice]
    .map(([v, c]) => `${v} ${c.toLocaleString('id-ID')} karakter`)
    .join(', ')}\n`,
);
console.log('  baris   karakter  bagian');
for (const [scope, row] of [...perScope].sort((a, b) => b[1].chars - a[1].chars)) {
  console.log(`  ${String(row.count).padStart(5)}  ${String(row.chars).padStart(9)}  ${scope}`);
}

// Azure Speech neural TTS: 500k characters/month free (F0), then $15 per 1M.
const FREE_TIER = 500_000;
const USD_PER_MILLION = 15;
const IDR_PER_USD = 16_000;
const overflow = Math.max(0, chars - FREE_TIER);
const cost = Math.round((overflow / 1_000_000) * USD_PER_MILLION * IDR_PER_USD);
console.log(
  `\nRender sekali di Azure: ${((chars / FREE_TIER) * 100).toFixed(1)}% dari kuota gratis bulanan ` +
    `(${FREE_TIER.toLocaleString('id-ID')} karakter). Biaya: Rp${cost.toLocaleString('id-ID')}.`,
);
console.log(
  `Sisa kuota bulan itu cukup untuk ±${Math.floor(FREE_TIER / chars)}× render ulang penuh (revisi narasi).`,
);
console.log(`\nDitulis ke ${OUT_FILE}`);
