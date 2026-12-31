---
paths:
  - "src/games/**"
  - "src/engine/core/**"
  - "src/engine/ui/**"
  - "src/engine/templates/**"
  - "scripts/check-*"
---

# Aturan game & engine

**Sebelum mengubah sebuah game, baca `docs/riwayat/game/<id>.md`.** Alasan umum engine: `docs/riwayat/engine.md`.

## Template (`src/engine/templates/`, tipe di `core/types.ts`)

`tap-answer` pilih kartu · `drag-drop` pasangkan 1:1 · `tracing` rel huruf/angka · `memory` · `count-tap` · `story-choice` cerita · `spell` susun huruf · `path-trace` susuri jalan · `puzzle` · `tap-picture` sentuh bagian gambar (figur anak/tanaman) · `cashier` uang · `clock-set` putar jam · `word-train` kereta kata · `code-quest` kartu panah · `color-path` aturan per warna · `spot-diff` cari beda · `maze` labirin · `face-feel` perasaan · `balance-scale` timbangan · `mystery-box` kotak misteri (memakai CSS `bs-*` milik `balance-scale`) · `ratio-mix` racik minuman (rasio) · `compass-map` peta kompas · `catch-fall` tangkap · `bubble-bath` mandi busa · `pottery` gerabah · `number-hop` garis bilangan · `place-value` balok nilai tempat · `fraction-kitchen` pecahan · `read-find` detektif bacaan · `paint-studio` warna · `collage-studio` kolase · `eco-mission` lingkungan · `light-lab` cahaya & bunyi · `wire-lab` rangkaian listrik (terang lampu dihitung `core/circuit.ts`) · `robot-depot` program robot gudang (KALAU, ULANGI, penghitung; dijalankan `core/depot.ts`) · `sea-chart` peta laut: titik koordinat, cermin, titik belok, kedalaman (`core/sea.ts`) · `cube-city` kubus satuan 3D: denah, tiga tampak, volume, jaring-jaring, cat (`core/cubes.ts`, panggung `ui/CubeArt.tsx`) · `logic-gate` aturan pintu DAN/ATAU/BUKAN, tabel kebenaran (`core/gate.ts`) · `discount-shop` toko diskon: pita harga & gunting persen, isi struk, berat desimal, untung-rugi (`core/discount.ts`) · `rhythm-twin` irama & pita: kelipatan, faktor, KPK, FPB, pohon faktor (`core/rhythm.ts`) · `news-desk` editor koran (judul, pendapat, bukti, sumber; dinilai `core/newsDesk.ts`) · `cipher-desk` ruang sandi: lampu biner, roda sandi geser, menebak kunci (`core/cipher.ts`) · `word-voyage` Bahasa Inggris.

Satu game boleh campur template per level (`MixedGameConfig`).

## Pola yang wajib diikuti

- **Satu sumber**: aturan permainan (hitungan, jawaban benar, kalimat tetap) di `core/<nama>.ts` tanpa DOM, dipakai bersama oleh template, builder config, pemeriksa CI, dan `extract-narration.mjs`. Jangan menyalin rumus.
- **Builder config melempar error saat build** untuk soal mustahil, jawaban ganda, kartu kembar, digit di narasi, bilangan di luar batas.
- Template baru: daftar di `types.ts` + loader, `scripts/check-<nama>-levels.mjs` + langkah di `ci.yml`, field id seni di `ID_FIELDS` (`check-item-ids.mjs`), elemen yang bisa disentuh di `POP_SELECTOR` (`ui/juice.ts`), daftar di atas.
- Level = slot × kolam varian. Varian dalam satu slot berbagi `id`. `sessionLevels` ikut MENGACAK urutan slot: jangan dipakai kalau kesulitannya bertahap.
- `level.narration` cerita dipakai tombol 🔊 di kartu pemilih, jangan dihapus. Tombol 🔊 mengulang layar yang sedang dilihat (`setRepeat`), dibersihkan lewat cleanup effect.
- Game `sd2`/`sd3` wajib `subject`; `tk`/`sd1` dilarang. Mapel di `src/data/subjects.ts`.
- Game baru: `hints: true` (petunjuk bertingkat P2) boleh; jangan menyalakannya di game lama TK/SD 1-2 tanpa bertanya. `project` + `stamp` = buku proyek sesi.
- Salah taruh / salah coba = SENYAP (`onWrong(true)`); salah memilih jawaban = overlay. Eksplorasi tidak dihitung salah.
- Pindah level menunggu suara pujian SELESAI, bukan hitungan detik. Game tanpa jawaban benar memakai `cheer`.
- Bintang = nilai terbaik per level. Game dilebur/pindah id → tulis migrasi di `progress.ts`.
- **Game baru / judul ganti → perbarui dasbor statistik**: tambah `"<id>":["<kelompok>","<judul>"]` di `GAMES` pada `docs/dasbor-statistik.html` DAN artifact yang tayang (alamatnya di `docs/riwayat/statistik.md`). Baca versi tayangnya dulu lalu `edit_version`; jangan menerbitkan berkas repo mentah-mentah. Game gratis baru: `FREE` di file yang sama. Kalau alat artifact tidak ada di sesi itu, catat di `docs/STATUS.md`.
- Ikon game: `pic` di registry (emoji cadangan). `iconClock` menang atas `pic`.

## Tata letak (paling sering salah)

- Ukur di **320×568, 360×640, 740×360, 820×1180** dengan varian TERBURUK (kalimat & nama terpanjang), bukan varian acak.
- Ukuran teks sudah otomatis: `mainTextClass`, `wordClass`, `labelClass`, `equationClass`. **Jangan menambal dengan CSS baru**; pendekkan katanya (≤ 6 huruf ideal). Kalimat soal ≤ ±70 karakter, Anggota Tubuh ≤ 40.
- Tinggi panggung = `100dvh` dikurangi ongkos tetap, bukan pecahan `vh`. HP miring (`min-aspect-ratio: 4/3`) butuh tata letak sendiri.
- Gambar pengganti emoji dikotakkan persegi + `object-fit: contain`; jangan `height: auto`. Ilustrasi cerita kebalikannya.
- `cqw` dipasang di ISI, bukan di container-nya; `<button>` punya padding bawaan.
- `transform` di elemen SVG memakai satuan gambar. Emoji di `<text>` SVG tidak tergambar. Animasi `juice` memakai `scale`/`translate` supaya tak bentrok dengan `transform` template.
- Layar tinggi: `justify-content: safe center`, jangan `center`.

## Kelancaran

- Gerakan jari & animasi: satu loop `requestAnimationFrame` yang menulis DOM/canvas langsung. **Jangan `useState` per gerakan.** Nolkan id rAF di cleanup (StrictMode menjalankan efek dua kali).
- Jangan `drawImage(canvas)` di jalur gosok; canvas dibatasi ±1,2 juta piksel. Nilai p95 & frame terlambat, bukan median saja.
- Alat gambar besar di-lazy-load. Hormati `prefers-reduced-motion`.

## Gambar buatan engine vs impor

- SVG engine: bentuk, jam, latar `Scene`, alat ukur, diagram, balok. Subjek soal (hewan, buah, benda, uang) = seni registry `ui/items.ts`.
- Latar `Scene`: gambar di pita atas & bawah, tengah polos; `malam` jangan digelapkan. Rumah hewan = `barn`, rumah manusia = `house`.
- Bentuk ketupat, trapesium, segilima, segienam, dan bangun ruang tidak untuk TK.
- Tanpa soal "Mana huruf F?" (hurufnya sudah tertulis di soal). Persamaan bergambar tidak dipasang di soal "ayo hitung".
