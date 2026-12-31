/**
 * Validate every level of the `bubble-bath` template (Mandi Busa).
 *
 *     node scripts/check-bath-levels.mjs
 *
 * Membundel config ASLI dan aturan di `src/engine/core/bath.ts`. Dituntut:
 *  1. Tiap subjek terdaftar di items.ts, seninya WebP, filenya ada, dan
 *     ukurannya sama dengan `BATH_BODY[..].size` (letak wajah diukur dari
 *     gambar itu; seni diganti = ukur ulang).
 *  2. Tahap tak kosong, tanpa ulangan, urut gosok → siram → handuk → hias, dan
 *     selalu mulai dari gosok.
 *  3. Lima varian per slot, tak ada hewan yang sama dua kali dalam satu slot.
 *  4. 4–7 noda, seluruhnya di dalam kotak gambar, dan tiap mata/mulut paling
 *     banyak tertutup separuh.
 *  5. Tahap hias: tepat tiga hiasan berbeda, dan hanya untuk yang berwajah.
 *  6. Kuas ≥ 48 px di HP 320×568, dan tetap lebih kecil dari setengah gambarnya.
 *  7. Narasi ≤ 70 karakter, tanpa angka; tiap level punya `cheer`.
 *
 * Kalau gagal: ubah levelnya — jangan longgarkan pemeriksaan ini.
 */
import { build } from 'esbuild';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const spec = (f) => JSON.stringify(path.resolve(f).replaceAll('\\', '/'));

const out = await build({
  stdin: {
    contents:
      `import config from ${spec('src/games/tk/mandi-busa.ts')};\nexport { config };\n` +
      `export * from ${spec('src/engine/core/bath.ts')};\nexport { ITEMS } from ${spec('src/engine/ui/items.ts')};`,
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
const mod = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);

let problems = 0;
const fail = (where, msg) => {
  problems += 1;
  console.error(`✗ ${where}: ${msg}`);
};

/** Lebar × tinggi dari kepala berkas WebP (VP8X / VP8L / VP8). */
function webpSize(file) {
  const b = readFileSync(file);
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8L') {
    const v = b.readUInt32LE(21);
    return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)];
  }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

// 1. Seni tiap subjek.
for (const [id, body] of Object.entries(mod.BATH_BODY)) {
  const def = mod.ITEMS[id];
  if (!def) fail(id, 'tak terdaftar di items.ts');
  else if (def.ext !== 'webp') fail(id, 'seninya bukan WebP');
  else if (!existsSync(`public/assets/items/${id}.webp`)) fail(id, 'file seninya tidak ada');
  else {
    const [w, h] = webpSize(`public/assets/items/${id}.webp`);
    if (w !== body.size[0] || h !== body.size[1]) fail(id, `gambar ${w}×${h}, BATH_BODY mencatat ${body.size.join('×')}`);
  }
}

/** Panggung di HP 320×568: layar − padding, baris atas, kalimat, dan kaki. */
const STAGE_W = 320 - 32 - 16;
const stageH = (decor) => 568 - 92 - 54 - (decor ? 80 : 34) - 12 - (decor ? 44 : 28);

let checked = 0;
let minBrush = Infinity;
let worstFace = 0;
mod.config.levels.forEach((slot, si) => {
  const variants = Array.isArray(slot) ? slot : [slot];
  if (variants.length !== 5) fail(`slot ${si + 1}`, `${variants.length} varian (harus 5)`);
  const all = variants.flatMap((lv) => mod.friendsOf(lv.data));
  if (new Set(all).size !== all.length) fail(`slot ${si + 1}`, `ada yang mandi dua kali: ${all.join(', ')}`);
  variants.forEach((lv, v) => {
    checked += 1;
    const where = `${lv.id} varian ${v + 1}`;
    const { stages, decor, seed } = lv.data;
    const friends = mod.friendsOf(lv.data);
    // 2. Tahap.
    const order = stages.map((s) => mod.BATH_ORDER.indexOf(s));
    if (!stages.length || stages[0] !== 'gosok') fail(where, 'harus mulai dari gosok');
    if (order.some((o, i) => o < 0 || (i > 0 && o <= order[i - 1]))) fail(where, `urutan tahap salah: ${stages.join(' → ')}`);
    // 5. Hiasan.
    if (stages.includes('hias')) {
      if (!decor || decor.length !== 3 || new Set(decor).size !== 3) fail(where, 'baki hiasan harus tiga yang berbeda');
      for (const d of decor ?? []) if (!mod.DECOR[d]) fail(where, `hiasan tak dikenal: ${d}`);
      for (const who of friends) if (!mod.BATH_BODY[who]?.face) fail(where, `${who} tak punya wajah untuk didandani`);
    }
    friends.forEach((who, f) => {
      const body = mod.BATH_BODY[who];
      if (!body) return fail(where, `${who} tak ada di BATH_BODY`);
      // 4. Noda (benihnya sama dengan yang dipakai template).
      const blobs = mod.mudBlobs(who, seed + f * 7919);
      const [w, h] = body.size;
      const u = Math.sqrt(w * h);
      if (blobs.length < 4 || blobs.length > 7) fail(where, `${who}: ${blobs.length} noda`);
      for (const b of blobs) {
        const rx = (b.r * mod.LOBE_MAX * u) / w;
        const ry = (b.r * mod.LOBE_MAX * u) / h;
        if (b.x - rx < -1e-6 || b.x + rx > 1 + 1e-6 || b.y - ry < -1e-6 || b.y + ry > 1 + 1e-6) fail(where, `${who}: noda keluar kotak gambar`);
      }
      for (const s of mod.faceSpots(who)) {
        const c = mod.faceCovered(who, blobs, s);
        worstFace = Math.max(worstFace, c);
        if (c > 0.5) fail(where, `${who}: ${(c * 100).toFixed(0)}% mata/mulut tertutup noda`);
      }
      // 6. Kuas.
      const k = Math.min(STAGE_W / w, stageH(stages.includes('hias')) / h);
      const brush = mod.brushPx(w * k, h * k);
      minBrush = Math.min(minBrush, brush);
      if (brush < 48) fail(where, `${who}: kuas ${brush.toFixed(0)} px`);
      if (brush > Math.min(w, h) * k * 0.5) fail(where, `${who}: kuas ${brush.toFixed(0)} px menutup lebih dari separuh gambar`);
    });
    // 7. Kalimat.
    if (!lv.cheer) fail(where, 'tanpa kalimat penutup');
    for (const l of [lv.narration, lv.cheer ?? '', ...mod.bathLines(lv.data)]) {
      if (/\d/.test(l)) fail(where, `narasi berangka "${l}"`);
      if (l.length > 70) fail(where, `narasi ${l.length} karakter "${l}"`);
    }
  });
});
if (mod.config.hints || mod.config.sessionLevels) fail('config', 'game ini tidak memakai hints / sessionLevels');

console.log(`${checked} varian Mandi Busa diperiksa · kuas terkecil ${minBrush.toFixed(0)} px · wajah tertutup paling banyak ${(worstFace * 100).toFixed(0)}%`);
if (problems) {
  console.error(`${problems} masalah.`);
  process.exit(1);
}
