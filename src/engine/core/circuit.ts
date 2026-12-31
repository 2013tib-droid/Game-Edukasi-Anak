import type { EcoArt, LabArt } from './types';

/**
 * Bengkel Listrik (template `wire-lab`) — SATU sumber aturan rangkaian:
 * kontrak data, simulasi arus, penilaian seri/paralel, dan kalimat tetap.
 * Dipakai template (`WireLab.tsx`), config (`bengkel-listrik.ts`), pemeriksa CI
 * (`check-circuit-levels.mjs`) dan `extract-narration.mjs`.
 *
 * Terang lampu DIHITUNG (hukum Kirchhoff, semua komponen = hambatan), bukan
 * ditulis di config: dua lampu seri memang meredup, dua lampu paralel memang
 * tetap terang. Jangan pernah menulis tingkat terang di data level.
 */

/* ---------- kontrak data ---------- */

export type PartKind = 'baterai' | 'lampu' | 'kipas' | 'bel' | 'saklar' | 'celah';

/**
 * Satu komponen di papan (satuan papan `BOARD`). Tiap komponen punya dua
 * terminal, `a` dan `b`: untuk `h` = kiri & kanan, untuk `v` = atas & bawah.
 * Kutub positif baterai = `b`.
 */
export interface CircuitPart {
  id: string;
  kind: PartKind;
  x: number;
  y: number;
  dir?: 'h' | 'v';
  /** Nama pendek di papan ("A", "Dapur"). */
  label?: string;
  /** Baterai: jumlah sel yang disusun berderet (bawaan 1). */
  cells?: number;
  /** Baterai habis. */
  dead?: boolean;
  /** Lampu putus kawatnya / alat rusak: arus tak bisa lewat. */
  broken?: boolean;
  /** Alat dicopot dari dudukannya. */
  removed?: boolean;
  /** Saklar tertutup (= menyambung). */
  closed?: boolean;
  /** Celah uji diisi benda penghantar. */
  conducts?: boolean;
}

/** "id.a" / "id.b". */
export type Terminal = string;
export type Wire = readonly [Terminal, Terminal];

export interface Circuit {
  parts: CircuitPart[];
  wires: Wire[];
}

/** Lambang di diagram: jalur utama bersama baterai, lalu cabang-cabangnya. */
export type DiagramKind = 'lampu' | 'kipas' | 'saklar';
export interface DiagramSpec {
  main: DiagramKind[];
  branches: DiagramKind[][];
}

/** Gambar SVG khusus game ini (`ui/Circuit.tsx`). */
export type WireArt =
  | 'sendok-logam'
  | 'sendok-plastik'
  | 'klip'
  | 'foil'
  | 'penghapus'
  | 'penggaris'
  | 'baterai'
  | 'stopkontak'
  | 'tiang'
  | 'lampu-mati'
  | 'lampu-redup'
  | 'lampu-terang'
  | 'lampu-sama'
  | 'mini-seri'
  | 'mini-paralel'
  | 'sim-lampu'
  | 'sim-baterai'
  | 'sim-saklar'
  | 'sim-kipas'
  | 'sim-kabel';

/** Benda + namanya. Satu sumber gambar saja: art · eco · lab · item · emoji. */
export interface WireThing {
  label: string;
  art?: WireArt;
  eco?: EcoArt;
  lab?: LabArt;
  item?: string;
  emoji?: string;
}

/**
 * Sasaran merakit:
 * - `nyala`    semua alat hidup (cara apa pun);
 * - `seri`     semua hidup, satu dicopot = semua padam;
 * - `paralel`  semua hidup penuh, satu dicopot = yang lain tak berubah;
 * - `saklar`   semua hidup saat saklar ditutup; saat dibuka HANYA `off` padam;
 * - `diagram`  tingkah lakunya sama dengan rangkaian di diagram.
 */
export type WireGoal =
  | { type: 'nyala' }
  | { type: 'seri' }
  | { type: 'paralel' }
  | { type: 'saklar'; off: { saklar: string; alat: string[] }[] }
  | { type: 'diagram'; spec: DiagramSpec };

/**
 * Satu percobaan.
 * - `rakit`  tarik kabel antar terminal. `fixed` = kabel yang sudah terpasang
 *            mati. `solution` = satu jawaban sah (petunjuk P2 + pemeriksa).
 *            `auto` = selesai begitu tercapai, tanpa tombol "Uji!".
 * - `cari`   rangkaian padam; ketuk SEMUA bagian yang bermasalah (`faults`:
 *            id komponen, atau `kabel:<n>` = kabel ke-n yang lepas).
 * - `bahan`  uji benda di celah rangkaian, lalu pilah penghantar/penyekat.
 * - `tebak`  tebak terang lampu `lamp` sesudah perubahan, buktikan.
 * - `copot`  tebak alat mana yang tetap menyala kalau `remove` dicopot.
 * - `hemat`  matikan lampu di ruangan kosong.
 * - `pick`   pilih satu jawaban.
 */
export type WireTask =
  | { kind: 'rakit'; parts: CircuitPart[]; fixed?: Wire[]; goal: WireGoal; solution: Wire[]; auto?: boolean; house?: boolean }
  | { kind: 'cari'; circuit: Circuit; faults: string[] }
  | { kind: 'bahan'; items: (WireThing & { conducts: boolean })[] }
  | { kind: 'tebak'; before: Circuit; after: Circuit; lamp: string; change: string }
  | { kind: 'copot'; circuit: Circuit; remove: string }
  | { kind: 'hemat'; rooms: { label: string; person?: string }[] }
  | { kind: 'pick'; cue?: WireThing; choices: (WireThing & { correct?: boolean })[] };

export interface WireStep {
  /** Kalimat langkah ke-2 dst. Dibacakan — TANPA digit. */
  say?: string;
  task: WireTask;
}

export interface WireLabData {
  steps: WireStep[];
}

/* ---------- papan ---------- */

export const BOARD = { w: 300, h: 250 } as const;
/** Jarak terminal dari pusat komponen. */
export const REACH = 38;
/** Jangkauan sentuh terminal (satuan papan). */
export const SNAP = 30;

export function terminalAt(p: CircuitPart, end: 'a' | 'b'): { x: number; y: number; dx: number; dy: number } {
  const s = end === 'a' ? -1 : 1;
  return p.dir === 'v' ? { x: p.x, y: p.y + s * REACH, dx: 0, dy: s } : { x: p.x + s * REACH, y: p.y, dx: s, dy: 0 };
}

export function terminalsOf(parts: CircuitPart[]): { id: Terminal; x: number; y: number; dx: number; dy: number }[] {
  return parts.flatMap((p) => (['a', 'b'] as const).map((e) => ({ id: `${p.id}.${e}`, ...terminalAt(p, e) })));
}

export const sameWire = (a: Wire, b: Wire) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);

/* ---------- simulasi ---------- */

const VOLT = 1.5;
const R_BATTERY = 0.2;
const R_WIRE = 0.02;
const R_LOAD = 10;
/** Kebocoran ke tanah: komponen yang tak tersambung tidak membuat sistemnya singular. */
const LEAK = 1e-7;
/** Arus satu baterai + satu lampu = terang "1". */
const I_ONE = VOLT / (R_LOAD + R_BATTERY + 2 * R_WIRE);
/** Tiga lampu paralel dengan tiga sel ≈ 1,3 A; korsleting ≈ 6 A. */
const I_SHORT = 2.5;

export const isLoad = (p: CircuitPart) => p.kind === 'lampu' || p.kind === 'kipas' || p.kind === 'bel';

export interface SimResult {
  /** Terang relatif tiap alat (0 = mati, 1 = satu lampu dengan satu baterai). */
  glow: Record<string, number>;
  /** Arus tiap kabel, urut `wires`; positif = dari ujung pertama ke kedua. */
  flow: number[];
  /** Kutub baterai tersambung langsung tanpa alat. */
  short: boolean;
}

export function simulate({ parts, wires }: Circuit): SimResult {
  const index = new Map<Terminal, number>();
  for (const p of parts) for (const e of ['a', 'b']) index.set(`${p.id}.${e}`, index.size);
  const n = index.size;
  const m: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === j ? LEAK : 0)));
  const at = (t: Terminal) => {
    const i = index.get(t);
    if (i === undefined) throw new Error(`terminal tak dikenal: ${t}`);
    return i;
  };
  const link = (i: number, j: number, r: number, emf = 0) => {
    // `emf` mendorong arus dari i ke j di dalam komponennya (j = kutub positif).
    const g = 1 / r;
    m[i]![i]! += g;
    m[j]![j]! += g;
    m[i]![j]! -= g;
    m[j]![i]! -= g;
    m[i]![n]! -= emf * g;
    m[j]![n]! += emf * g;
  };
  for (const [a, b] of wires) link(at(a), at(b), R_WIRE);
  for (const p of parts) {
    const a = at(`${p.id}.a`);
    const b = at(`${p.id}.b`);
    if (p.kind === 'baterai') {
      if (!p.dead) link(a, b, R_BATTERY * (p.cells ?? 1), VOLT * (p.cells ?? 1));
    } else if (p.kind === 'saklar') {
      if (p.closed) link(a, b, R_WIRE);
    } else if (p.kind === 'celah') {
      if (p.conducts) link(a, b, R_WIRE);
    } else if (!p.broken && !p.removed) link(a, b, R_LOAD);
  }
  // Gauss-Jordan dengan pivot parsial.
  for (let c = 0; c < n; c += 1) {
    let best = c;
    for (let r = c + 1; r < n; r += 1) if (Math.abs(m[r]![c]!) > Math.abs(m[best]![c]!)) best = r;
    [m[c], m[best]] = [m[best]!, m[c]!];
    const d = m[c]![c]!;
    for (let r = 0; r < n; r += 1) {
      if (r === c) continue;
      const f = m[r]![c]! / d;
      if (f) for (let k = c; k <= n; k += 1) m[r]![k]! -= f * m[c]![k]!;
    }
  }
  const v = m.map((row, i) => row[n]! / row[i]!);
  const glow: Record<string, number> = {};
  let short = false;
  for (const p of parts) {
    const dv = v[at(`${p.id}.b`)]! - v[at(`${p.id}.a`)]!;
    if (isLoad(p)) glow[p.id] = p.broken || p.removed ? 0 : Math.abs(dv) / R_LOAD / I_ONE;
    if (p.kind === 'baterai' && !p.dead) {
      const cells = p.cells ?? 1;
      if (Math.abs((VOLT * cells - dv) / (R_BATTERY * cells)) > I_SHORT) short = true;
    }
  }
  const flow = wires.map(([a, b]) => (v[at(a)]! - v[at(b)]!) / R_WIRE / I_ONE);
  return { glow, flow, short };
}

/** 0 mati · 1 redup · 2 terang · 3 sangat terang. */
export type Bright = 0 | 1 | 2 | 3;
export function brightOf(glow: number): Bright {
  if (glow < 0.15) return 0;
  if (glow < 0.8) return 1;
  if (glow < 1.35) return 2;
  return 3;
}

/* ---------- mengubah & menilai ---------- */

export const patch = (c: Circuit, id: string, change: Partial<CircuitPart>): Circuit => ({
  ...c,
  parts: c.parts.map((p) => (p.id === id ? { ...p, ...change } : p)),
});

export const closeAll = (c: Circuit): Circuit => ({
  ...c,
  parts: c.parts.map((p) => (p.kind === 'saklar' ? { ...p, closed: true } : p)),
});

export const loadsOf = (c: Circuit) => c.parts.filter(isLoad);
export const allLit = (c: Circuit) => {
  const s = simulate(c);
  return !s.short && loadsOf(c).every((p) => brightOf(s.glow[p.id]!) > 0);
};

/** Alat yang masih menyala. */
export function litIds(c: Circuit): string[] {
  const { glow } = simulate(c);
  return loadsOf(c).filter((p) => brightOf(glow[p.id]!) > 0).map((p) => p.id);
}

const cellsOf = (c: Circuit) => c.parts.reduce((s, p) => s + (p.kind === 'baterai' && !p.dead ? (p.cells ?? 1) : 0), 0);

export function isSeries(raw: Circuit): boolean {
  const c = closeAll(raw);
  return allLit(c) && loadsOf(c).every((p) => litIds(patch(c, p.id, { removed: true })).length === 0);
}

export function isParallel(raw: Circuit): boolean {
  const c = closeAll(raw);
  if (!allLit(c)) return false;
  const { glow } = simulate(c);
  const full = cellsOf(c) * 0.9;
  const loads = loadsOf(c);
  return (
    loads.every((p) => glow[p.id]! >= full) &&
    loads.every((p) => litIds(patch(c, p.id, { removed: true })).length === loads.length - 1)
  );
}

/** Rangkaian yang digambarkan diagram (letaknya tak dipakai). */
export function netOf(spec: DiagramSpec, cells = 1): Circuit {
  const parts: CircuitPart[] = [{ id: 'B', kind: 'baterai', x: 0, y: 0, cells }];
  const wires: Wire[] = [];
  const add = (kind: DiagramKind) => {
    const id = `n${parts.length}`;
    parts.push({ id, kind, x: 0, y: 0 });
    return id;
  };
  let from = 'B.b';
  for (const k of spec.main) {
    const id = add(k);
    wires.push([from, `${id}.a`]);
    from = `${id}.b`;
  }
  for (const branch of spec.branches) {
    let at = from;
    for (const k of branch) {
      const id = add(k);
      wires.push([at, `${id}.a`]);
      at = `${id}.b`;
    }
    wires.push([at, 'B.a']);
  }
  if (!spec.branches.length) wires.push([from, 'B.a']);
  return { parts, wires };
}

function permutations<T>(list: T[]): T[][] {
  if (list.length < 2) return [list];
  return list.flatMap((x, i) => permutations([...list.slice(0, i), ...list.slice(i + 1)]).map((r) => [x, ...r]));
}

/**
 * Tingkah laku sama: di SEMUA keadaan saklar dan tiap alat dicopot, terang
 * alatnya sama — boleh bertukar tempat sesama jenis. Urutan komponen dalam
 * satu jalur seri memang tak berpengaruh, jadi anak tak disalahkan karenanya.
 */
export function sameBehaviour(x: Circuit, y: Circuit): boolean {
  const kinds: PartKind[] = ['lampu', 'kipas', 'bel', 'saklar'];
  const ids = (c: Circuit, k: PartKind) => c.parts.filter((p) => p.kind === k).map((p) => p.id);
  if (kinds.some((k) => ids(x, k).length !== ids(y, k).length)) return false;
  const table = (c: Circuit) => {
    const sw = ids(c, 'saklar');
    const memo = new Map<string, Record<string, number>>();
    return (open: string[], gone: string | null) => {
      const key = `${[...open].sort().join()}|${gone ?? ''}`;
      let hit = memo.get(key);
      if (!hit) {
        let s = c;
        for (const id of sw) s = patch(s, id, { closed: !open.includes(id) });
        if (gone) s = patch(s, gone, { removed: true });
        const r = simulate(s);
        hit = r.short ? {} : r.glow;
        memo.set(key, hit);
      }
      return hit;
    };
  };
  const tx = table(x);
  const ty = table(y);
  let maps: Map<string, string>[] = [new Map()];
  for (const k of kinds) {
    const from = ids(x, k);
    const perms = permutations(ids(y, k));
    maps = maps.flatMap((m) => perms.map((p) => new Map([...m, ...from.map((id, i) => [id, p[i]!] as const)])));
  }
  const sx = ids(x, 'saklar');
  const lx = loadsOf(x).map((p) => p.id);
  return maps.some((m) => {
    for (let mask = 0; mask < 1 << sx.length; mask += 1) {
      const open = sx.filter((_, i) => mask & (1 << i));
      for (const gone of [null, ...lx]) {
        const a = tx(open, gone);
        const b = ty(open.map((id) => m.get(id)!), gone && m.get(gone)!);
        for (const id of lx) {
          const u = a[id];
          const w = b[m.get(id)!];
          if (u === undefined || w === undefined || Math.abs(u - w) > 0.08) return false;
        }
      }
    }
    return true;
  });
}

/** Kenapa belum benar — kunci kalimat di `WIRE_LINES`. */
export type WireVerdict = 'ok' | 'short' | 'open' | 'masihSeri' | 'masihParalel' | 'saklar' | 'diagram';

export function judge(goal: WireGoal, raw: Circuit): WireVerdict {
  const c = closeAll(raw);
  if (simulate(c).short) return 'short';
  if (goal.type === 'diagram') {
    if (sameBehaviour(c, netOf(goal.spec, cellsOf(c)))) return 'ok';
    return allLit(c) ? 'diagram' : 'open';
  }
  if (!allLit(c)) return 'open';
  if (goal.type === 'seri') return isSeries(c) ? 'ok' : 'masihParalel';
  if (goal.type === 'paralel') return isParallel(c) ? 'ok' : 'masihSeri';
  if (goal.type === 'saklar') {
    const all = loadsOf(c).map((p) => p.id);
    for (const { saklar, alat } of goal.off) {
      const opened = patch(c, saklar, { closed: false });
      const lit = litIds(opened);
      // Saklar yang "mematikan" lampu dengan cara korsleting bukan jawaban.
      if (simulate(opened).short || all.some((id) => lit.includes(id) === alat.includes(id))) return 'saklar';
    }
  }
  return 'ok';
}

/** Kelompok terminal yang menyatu lewat kabel (untuk petunjuk). */
function groupsOf(wires: readonly Wire[]) {
  const up = new Map<Terminal, Terminal>();
  const find = (t: Terminal): Terminal => {
    const p = up.get(t) ?? t;
    return p === t ? t : find(p);
  };
  for (const [a, b] of wires) up.set(find(a), find(b));
  return (a: Terminal, b: Terminal) => find(a) === find(b);
}

/**
 * Langkah berikutnya menurut `solution`: kabel yang harus dilepas lebih dulu,
 * atau kabel yang belum ada. `null` = sudah sama dengan jawabannya.
 */
export function nextMove(built: Wire[], fixed: Wire[], solution: Wire[]): { drop?: number; add?: Wire } | null {
  const want = groupsOf([...fixed, ...solution]);
  const drop = built.findIndex(([a, b]) => !want(a, b));
  if (drop >= 0) return { drop };
  const have = groupsOf([...fixed, ...built]);
  const add = solution.find(([a, b]) => !have(a, b));
  return add ? { add } : null;
}

/** Hasil soal `tebak`. */
export type Change = 'terang' | 'sama' | 'redup';
export function changeOf(before: Circuit, after: Circuit, lamp: string): Change {
  const a = simulate(before).glow[lamp]!;
  const b = simulate(after).glow[lamp]!;
  if (Math.abs(a - b) < 0.12) return 'sama';
  return b > a ? 'terang' : 'redup';
}

/* ---------- kalimat tetap ---------- */

/** Dibacakan DAN tertulis di bawah papan. Dikumpulkan `extract-narration.mjs`. */
export const WIRE_LINES = {
  short: 'Korsleting! Dua kutub baterai tersambung langsung. Lepas kabelnya.',
  open: 'Masih ada yang padam. Telusuri jalur arusnya.',
  masihSeri: 'Ini masih seri. Beri tiap lampu jalurnya sendiri.',
  masihParalel: 'Ini paralel. Sambung lampunya dalam satu jalur saja.',
  saklar: 'Saklarnya belum mengatur lampu yang diminta.',
  diagram: 'Menyala, tapi belum sama dengan diagramnya.',
  sehat: 'Bagian ini masih bagus. Periksa yang lain.',
  ujiDulu: 'Uji dulu bendanya di celah rangkaian.',
  lihat: 'Hasilnya beda dari tebakanmu. Pilih yang benar-benar terjadi.',
  lihatCopot: 'Hasilnya beda dari tebakanmu. Perhatikan jalurnya, lalu coba lagi.',
  dipakai: 'Ruangan itu sedang dipakai.',
} as const;

/** Kalimat yang bisa terucap di satu jenis soal. */
export function linesOf(task: WireTask): string[] {
  const L = WIRE_LINES;
  switch (task.kind) {
    case 'rakit': {
      const base: string[] = [L.short, L.open];
      if (task.goal.type === 'seri') base.push(L.masihParalel);
      if (task.goal.type === 'paralel') base.push(L.masihSeri);
      if (task.goal.type === 'saklar') base.push(L.saklar);
      if (task.goal.type === 'diagram') base.push(L.diagram);
      return base;
    }
    case 'cari':
      return [L.sehat];
    case 'bahan':
      return [L.ujiDulu];
    case 'tebak':
      return [L.lihat];
    case 'copot':
      return [L.lihatCopot];
    case 'hemat':
      return [L.dipakai];
    case 'pick':
      return [];
  }
}

/* ---------- pemeriksa isi soal ---------- */

/** Jarak terkecil dua terminal di papan rakit — ±42 px di HP 320 px. */
export const MIN_GAP = 42;

/**
 * Masalah di satu soal (kosong = sah). Dipakai builder config (melempar error
 * saat build) DAN `check-circuit-levels.mjs`.
 */
export function taskProblems(task: WireTask): string[] {
  const bad: string[] = [];
  const say = (ok: boolean, msg: string) => {
    if (!ok) bad.push(msg);
  };
  const boardOk = (parts: CircuitPart[], drag: boolean) => {
    say(new Set(parts.map((p) => p.id)).size === parts.length, 'id komponen kembar');
    const ts = terminalsOf(parts);
    for (const t of ts) say(t.x >= 8 && t.x <= BOARD.w - 8 && t.y >= 8 && t.y <= BOARD.h - 8, `terminal ${t.id} di luar papan`);
    if (drag)
      ts.forEach((t, i) =>
        ts.slice(i + 1).forEach((u) => say(Math.hypot(t.x - u.x, t.y - u.y) >= MIN_GAP, `terminal ${t.id} & ${u.id} terlalu dekat`)),
      );
  };
  switch (task.kind) {
    case 'rakit': {
      boardOk(task.parts, true);
      const fixed = task.fixed ?? [];
      const build = (ws: Wire[]) => judge(task.goal, { parts: task.parts, wires: [...fixed, ...ws] });
      say(build(task.solution) === 'ok', `jawaban contoh dinilai "${build(task.solution)}"`);
      task.solution.forEach((_, i) => say(build(task.solution.filter((__, k) => k !== i)) !== 'ok', `kabel jawaban ke-${i + 1} tak diperlukan`));
      say(!simulate({ parts: task.parts, wires: fixed }).short, 'korsleting sejak awal');
      if (task.goal.type === 'saklar' || task.goal.type === 'diagram')
        say(task.parts.every((p) => p.kind !== 'saklar' || !p.closed), 'saklar soal ini harus terbuka di awal');
      break;
    }
    case 'cari': {
      boardOk(task.circuit.parts, false);
      const repair = (ids: string[]): Circuit => {
        let c = task.circuit;
        for (const id of ids) if (!id.startsWith('kabel:')) c = patch(c, id, { dead: false, broken: false, closed: true });
        const loose = task.faults.filter((f) => f.startsWith('kabel:') && !ids.includes(f)).map((f) => Number(f.slice(6)));
        return { ...c, wires: c.wires.filter((_, i) => !loose.includes(i)) };
      };
      say(task.faults.length > 0, 'tanpa kerusakan');
      say(allLit(repair(task.faults)), 'sesudah diperbaiki belum menyala');
      for (const f of task.faults) say(litIds(repair(task.faults.filter((x) => x !== f))).length === 0, `kerusakan ${f} tak berpengaruh`);
      for (const p of task.circuit.parts)
        say(!(p.dead || p.broken || (p.kind === 'saklar' && !p.closed)) || task.faults.includes(p.id), `${p.id} rusak tapi tak terdaftar`);
      break;
    }
    case 'bahan': {
      const yes = task.items.filter((t) => t.conducts).length;
      say(task.items.length === 6 && yes >= 2 && yes <= 4, 'harus 6 benda dengan 2–4 penghantar');
      say(new Set(task.items.map((t) => t.label)).size === task.items.length, 'benda kembar');
      break;
    }
    case 'tebak': {
      for (const c of [task.before, task.after]) {
        boardOk(c.parts, false);
        say(allLit(c), 'harus menyala sebelum dan sesudah');
      }
      break;
    }
    case 'copot': {
      boardOk(task.circuit.parts, false);
      say(allLit(task.circuit), 'harus menyala sebelum dicopot');
      const others = loadsOf(task.circuit).length - 1;
      say(others >= 1 && others <= 2, 'lampu lain harus satu atau dua');
      say(loadsOf(task.circuit).some((p) => p.id === task.remove), 'yang dicopot bukan alat');
      break;
    }
    case 'hemat': {
      const empty = task.rooms.filter((r) => !r.person).length;
      say(task.rooms.length === 6 && empty >= 2 && empty <= 4, 'harus 6 ruangan dengan 2–4 kosong');
      say(new Set(task.rooms.map((r) => r.label)).size === task.rooms.length, 'ruangan kembar');
      break;
    }
    case 'pick':
      say(task.choices.length === 3, 'pilihan harus tiga');
      say(task.choices.filter((c) => c.correct).length === 1, 'jawaban benar harus satu');
      say(new Set(task.choices.map((c) => c.label)).size === task.choices.length, 'pilihan kembar');
      break;
  }
  return bad;
}
