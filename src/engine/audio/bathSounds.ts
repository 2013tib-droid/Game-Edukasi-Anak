/**
 * Bunyi Mandi Busa: gosokan busa, air pancuran, usapan handuk, dan "plop"
 * gelembung pecah.
 *
 * Aturannya sama dengan `tones.ts`: iPhone yang sakelar deringnya senyap
 * membisukan Web Audio tapi TIDAK membisukan elemen media, jadi tiap bunyi
 * disintesis sekali di memori, dibungkus WAV, lalu diputar lewat elemen
 * `<audio>` — elemen SENDIRI (satu untuk bunyi berulang, satu untuk "plop"),
 * bukan elemen narasi, supaya menggosok tak pernah memotong kalimat. Volumenya
 * sengaja rendah: kalimat ajakannya harus tetap terdengar di atasnya.
 *
 * Nol unduhan. Kalau elemen medianya ditolak, bunyi yang sama diputar Web Audio.
 */
import { audioContext } from './sound';
import { wavBlob } from './tune';

export type BathLoop = 'gosok' | 'siram' | 'handuk';
type ClipId = BathLoop | 'plop';

const RATE = 22050;

/** Derau yang disaring dua kali (lolos-rendah lalu buang dengung bawahnya). */
function noise(n: number, low: number, high: number): Float32Array {
  const out = new Float32Array(n);
  let a = 0;
  let b = 0;
  for (let i = 0; i < n; i += 1) {
    const x = Math.random() * 2 - 1;
    a += (x - a) * high;
    b += (a - b) * low;
    out[i] = a - b;
  }
  return out;
}

const MAKE: Record<ClipId, () => Float32Array> = {
  // "srek-srek": dua usapan, maju lebih terang dari mundur.
  gosok: () => {
    const n = Math.floor(RATE * 0.56);
    const s = noise(n, 0.12, 0.55);
    for (let i = 0; i < n; i += 1) {
      const t = i / n;
      const half = t < 0.5 ? t * 2 : t * 2 - 1;
      s[i]! *= Math.sin(half * Math.PI) ** 1.5 * (t < 0.5 ? 0.26 : 0.18);
    }
    return s;
  },
  // Air mengalir: derau rata + titik-titik air yang naik nadanya.
  siram: () => {
    const n = Math.floor(RATE * 1.8);
    const fade = Math.floor(RATE * 0.25);
    const raw = noise(n + fade, 0.05, 0.4);
    const s = new Float32Array(n);
    for (let i = 0; i < n; i += 1) s[i] = raw[i]! * 0.17;
    // Ujung dileburkan ke pangkal supaya sambungannya tak terdengar.
    for (let i = 0; i < fade; i += 1) s[i] = 0.17 * (raw[i]! * (i / fade) + raw[n + i]! * (1 - i / fade));
    for (let k = 0; k < 14; k += 1) {
      const at = Math.floor((k / 14) * (n - 1600));
      const hz = 700 + Math.random() * 900;
      for (let i = 0; i < 1400; i += 1) {
        const t = i / RATE;
        s[at + i]! += Math.sin(2 * Math.PI * (hz + 5200 * t) * t) * Math.exp(-t * 60) * 0.045;
      }
    }
    return s;
  },
  // Handuk: usapan kain, lebih rendah dan lebih lembut.
  handuk: () => {
    const n = Math.floor(RATE * 0.7);
    const s = noise(n, 0.05, 0.22);
    for (let i = 0; i < n; i += 1) {
      const t = i / n;
      const half = t < 0.5 ? t * 2 : t * 2 - 1;
      s[i]! *= Math.sin(half * Math.PI) ** 2 * 0.42;
    }
    return s;
  },
  plop: () => {
    const n = Math.floor(RATE * 0.16);
    const s = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i += 1) {
      const t = i / RATE;
      ph += (2 * Math.PI * (320 + 5200 * t)) / RATE;
      s[i] = Math.sin(ph) * Math.min(1, t * 400) * Math.exp(-t * 26) * 0.5;
    }
    return s;
  },
};

interface Clip {
  url: string;
  buffer: AudioBuffer;
}

const clips = new Map<ClipId, Clip | null>();

function clip(id: ClipId): Clip | null {
  let c = clips.get(id);
  if (c === undefined) {
    try {
      const data = MAKE[id]();
      const buffer = new AudioBuffer({ length: data.length, sampleRate: RATE, numberOfChannels: 1 });
      buffer.getChannelData(0).set(data);
      c = { url: URL.createObjectURL(wavBlob(buffer)), buffer };
    } catch {
      c = null; // browser tanpa konstruktor AudioBuffer: mainnya tanpa bunyi ini
    }
    clips.set(id, c);
  }
  return c;
}

let loopEl: HTMLAudioElement | null = null;
let popEl: HTMLAudioElement | null = null;
let current: BathLoop | null = null;
let live: AudioBufferSourceNode | null = null;
let restTimer = 0;
/** Jeda sependek ini tidak menghentikan pemutarnya, cuma membisukannya. */
const REST_MS = 2500;

const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=';

/** Siapkan klip & buka kunci kedua elemen pada sentuhan pertama (izin per elemen). */
export function primeBathSounds(): () => void {
  (Object.keys(MAKE) as ClipId[]).forEach(clip);
  loopEl ??= new Audio();
  popEl ??= new Audio();
  loopEl.loop = true;
  const unlock = () => {
    for (const el of [loopEl, popEl]) {
      if (!el || el.src) continue;
      el.src = SILENT_WAV;
      void el.play().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { once: true, capture: true });
  return () => window.removeEventListener('pointerdown', unlock, { capture: true });
}

function playLive(c: Clip, loop: boolean): AudioBufferSourceNode | null {
  const ac = audioContext();
  if (!ac) return null;
  const src = ac.createBufferSource();
  src.buffer = c.buffer;
  src.loop = loop;
  src.connect(ac.destination);
  src.start();
  return src;
}

/**
 * Bunyi berulang selagi jarinya bekerja; `null` = diam.
 *
 * Jari anak berhenti-jalan terus, dan `play()`/`pause()` di HP bisa menahan
 * layar beberapa puluh milidetik. Jadi jeda pendek cukup MEMBISUKAN; pemutarnya
 * baru benar-benar dijeda sesudah lama diam (atau `stop`).
 */
export function bathLoop(kind: BathLoop | null, stop = false): void {
  if (kind === current && !stop) return;
  current = kind;
  window.clearTimeout(restTimer);
  if (live) {
    live.stop();
    live = null;
  }
  if (!loopEl) return;
  if (!kind) {
    loopEl.muted = true;
    if (stop) loopEl.pause();
    else restTimer = window.setTimeout(() => loopEl?.pause(), REST_MS);
    return;
  }
  const c = clip(kind);
  if (!c) return;
  if (loopEl.src !== c.url) loopEl.src = c.url;
  loopEl.muted = false;
  if (!loopEl.paused) return;
  void loopEl.play().catch((e: unknown) => {
    // Dijeda sebelum sempat mulai (jari diangkat) bukan kegagalan.
    if ((e as DOMException | undefined)?.name === 'AbortError') return;
    if (current === kind && !live) live = playLive(c, true);
  });
}

export function bathPlop(): void {
  const c = clip('plop');
  if (!c || !popEl) return;
  if (popEl.src !== c.url) popEl.src = c.url;
  popEl.currentTime = 0;
  void popEl.play().catch(() => void playLive(c, false));
}
