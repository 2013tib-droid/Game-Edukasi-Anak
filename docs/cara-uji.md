# Cara menguji di sesi Claude

Catatan asal: `docs/riwayat/fase-6-rilis.md`, `docs/riwayat/game/puzzle-gambar.md`.

## Headless

- `npm ci` dulu. Chromium + Playwright sudah terpasang: `require('playwright')` dari folder mana pun.
- Paling mudah lewat dev server (semua game & `draft` terlihat). Jangan menyentuh `src/` selama uji jalan: HMR me-reset game.
- Build penguji ke scratchpad, jangan ke repo; wajib `VITE_USE_HASH_ROUTER=1` kalau URL uji memakai `/#/`.
- **Pemeriksaan pertama selalu alat ukurnya**: `window.innerWidth` = ukuran yang diminta, `#root` punya anak, dan soalnya benar-benar terjawab. "Nol scroll" di halaman kosong lulus tanpa arti. Kalau banyak pemeriksaan gagal serentak, curigai alat ukur dulu.
- Ukuran wajib: 320×568, 360×640, 740×360, 820×1180. Cek: scroll tegak/mendatar, `scrollWidth > clientWidth` per elemen, gambar `naturalWidth > 0`, target sentuh, error console.
- Mainkan SEMUA varian sampai "Selamat!", termasuk jawaban salah dulu dan 3× salah (petunjuk P2). **Lihat tangkapan layarnya**, jangan cuma mengukur.
- Melompat ke level tertentu: isi `pp_session_v1` (`picks`, `index ≥ 1`, `earned: []` harus array, `at`) lalu "Lanjut Level".
- Pakai klik/seret mouse sungguhan; `element.click()` bukan gestur pengguna, jadi audio ditolak. Elemen yang terus bergerak diketuk lewat koordinat.
- Suara: elemen `<audio>` tidak ada di DOM. Sadap `HTMLMediaElement.prototype.play`/`src`, bukan `speechSynthesis` saja. Panjang klip tanya ke elemen `<audio>`.
- Ukur kelancaran lama & baru bergantian di mesin yang sama, lihat p95.
- Layar "Selamat!" memang sedikit scroll di HP kecil (bug lama), jangan dihitung sebagai kemunduran.

## Emulator Firebase

- `firebase emulators:start --project petualangan-pintar --only auth,firestore,functions`, build dengan `VITE_USE_EMULATOR=1 VITE_EMULATOR_HOST=127.0.0.1` + kunci palsu ke folder terpisah. `curl` ke emulator pakai `--noproxy '*'`.
- Seed data lewat REST dengan `Authorization: Bearer owner`. Uji rules dengan client SDK, bukan admin SDK.
- Jangan mengedit `firestore.rules` selagi emulator jalan.
- Input React diisi lewat setter asli `HTMLInputElement.prototype.value` + event `input`.
- Secret emulator di `functions/.secret.local` (gitignored).

## Mematikan proses

Jangan `pkill -f`: polanya ikut mencocokkan shell sendiri (exit 144). Matikan per PID yang dijalankan sesi ini.

## Yang tidak bisa diuji dari sesi

Situs live, suara dengan telinga, HP asli, jabat tangan Google, Firestore produksi. Tulis terus terang "belum diuji di HP".
