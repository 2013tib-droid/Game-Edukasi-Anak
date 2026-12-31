# Riwayat: puzzle-gambar

> Arsip apa adanya dari `CLAUDE.md` lama (dipindah 2026-12-31). Entri terbaru di atas.
> Kalau bertentangan dengan `CLAUDE.md` atau `.claude/rules/`, yang di sana yang berlaku.

- **Template engine baru `puzzle` + game "Puzzle Gambar" (TK)** (2026-09-07, permintaan pemilik: dua game TK baru — anggota tubuh & puzzle gambar; pemilik memilih puzzle dulu dan menamainya "Puzzle Gambar" *"biar menarik"*), teruji headless Chromium di build produksi (`vite preview`) pada **320×568, 360×640, 380×800, 740×360 (mendatar) & 820×1180** — enam level dimainkan sampai layar "Selamat!" di tiap ukuran (30 level, 22 gambar berbeda, seret jari lewat CDP sungguhan), nol scroll tegak/mendatar, nol error console, nol permintaan gagal:

  **NOL ASET BARU — dan itu inti rancangannya**
  - Gambarnya **tidak pernah dipotong jadi berkas**. Tiap keping merender gambar UTUH yang sama, diperbesar sebesar papan lalu digeser dengan `transform: translate(-100%/cols × c, …)` sehingga cuma potongannya yang terlihat (`Slice` di `Puzzle.tsx`). Jadi satu level = **satu unduhan gambar**, dan menambah puzzle cukup menyebut gambar yang sudah ada. Tidak ada skrip Python, tidak ada pipeline potong.
  - Panduan samar di belakang petak (`.pz-guide`, opacity 0,24) memakai gambar yang sama persis. Anak TK harus **melihat ke mana tiap keping pergi** — tanpa itu kepingan langit yang mirip-mirip jadi tebak-tebakan, padahal logikanya menuntut keping yang PERSIS benar.
  - **Aturan `object-fit: cover` di mana-mana**, jadi papan boleh berbentuk apa pun tanpa gambar gepeng — papannya cuma memotong.

  **JEBAKAN: seni `items/*.webp` itu TRANSPARAN, jadi bukan bahan puzzle yang aman**
  - Terverifikasi dari header berkasnya (VP8X ALPHA): seni item = potongan tanpa latar. Kalau dipotong jadi puzzle, sudut papan jadi **bidang polos** — dua keping polos yang serupa mustahil dibedakan anak, dan itu tidak adil. Karena itu panelnya bergradien (`.pz-pic--panel`) dan **bentuk papan harus mendekati bentuk gambarnya** supaya subjek menyentuh semua sel: seni kotak/tegak → 2×2, seni tinggi (jerapah, gajah) → **2×3**, seni lebar (kendaraan) → 3×2.
  - Yang justru aman: **`public/assets/story/*.webp` — 25 ilustrasi OPAK berlatar penuh** (VP8 lossy, 900px). Enam adegan dipakai untuk slot tersulit; keenamnya **dilihat dulu satu per satu** sebelum dipilih, dan narasinya menyebut isi gambar yang benar-benar tergambar, bukan tebakan dari nama berkas.

  **Isi: 6 slot × 6 varian, TANPA `sessionLevels`**
  - Urutan slot TETAP supaya kepingnya makin banyak (empat → empat → empat → enam → enam → enam): hewan · buah · benda · kendaraan · hewan tinggi · ilustrasi cerita. Cadangannya dari **kolam varian per slot**, bukan kolam slot — `sessionLevels` ikut MENGACAK URUTAN SLOT, jadi anak TK bisa langsung dapat papan enam keping di permainan pertama (pelajaran Kartu Kembar 2026-09-04).
  - **Narasi MENYEBUT NAMA gambarnya** ("Ayo susun gambar jerapah!") — 36 baris baru, 939 karakter, semuanya scope `puzzle-gambar` (aman di-`only:`, nol baris lama hilang atau naik scope). Ini disengaja dan **kebalikan dari aturan Kartu Kembar** yang memakai satu kalimat untuk semua varian: di sana nama tak menambah apa pun, di sini justru itu muatan belajarnya — puzzle jadi bukan cuma latihan mata. Render #13.

  **Salah taruh = SENYAP, bukan overlay layar penuh**
  - Keping yang jatuh di lubang yang salah kembali ke baki dengan bunyi lembut + kedip merah muda di lubangnya, dan memanggil **`onWrong(true)`** — tetap dihitung untuk bintang, tapi tanpa overlay "Coba lagi". Alasannya sama dengan kartu ingatan (yang sudah memakai jalur senyap itu): salah taruh adalah **bagian dari menyusun puzzle**, dan overlay 1,3 detik yang menutup layar anak yang sedang menyeret justru memutus permainannya. Jatuh di luar papan atau di lubang yang sudah terisi **tidak dihitung salah sama sekali** (pola DragDrop).

  **JEBAKAN TATA LETAK (tiga, semuanya ketahuan lewat pengukuran)**
  1. **Papan TIDAK BOLEH ber-`gap`.** Kepingan dihitung dari kotak papan yang utuh; jarak antar sel menggeser tiap potongan dan gambarnya tak menyambung. Garis petaknya digambar dengan bayangan ke DALAM sel, dan **dilepas begitu papan penuh** supaya anak melihat gambarnya benar-benar utuh — itu hadiahnya.
  2. **Batas tinggi papan JANGAN pecahan `vh`.** Sudah dicoba 38vh/44vh dan DITOLAK oleh ukuran: ongkos tetap layar (topbar, judul soal) **tidak ikut mengecil** di HP pendek, jadi pecahan yang pas di 640px membuat **320×568 scroll 11–16px**. Yang benar: kurangi dulu ongkos tetapnya, baru bagi — `calc((100dvh - var(--pz-fixed)) / var(--pz-k) * var(--pz-ar))`. Dan **tinggi judulnya DIUKUR**, bukan ditebak: kalimat panjang turun jadi tiga baris di HP sempit, dan ongkos yang ditebak itulah yang menyisakan scroll 2px terakhir. `--pz-k` = berapa kali tinggi papan yang dimakan papan + baki (1,8 untuk papan 2 baris, 1,55 untuk 3 baris).
  3. **HP DIMIRINGKAN butuh tata letak sendiri.** Ditumpuk seperti biasa, papan 2×3 di layar setinggi 360px menyusut sampai kepingannya **53px — di bawah target sentuh 64px**. Sejak `@media (min-aspect-ratio: 4/3)` bakinya pindah ke SAMPING papan (`.pz-play`), dan papannya boleh setinggi ruang yang ada.
  - Keping yang sudah dipasang **keluar dari alur** (`display: none`) supaya sisanya merapat — baki berlubang-lubang terbaca "rusak". Tapi `.game-area` itu `justify-content: center`, jadi baki yang MENGECIL akan menggeser papan turun di tengah permainan; karena itu tingginya **dipesan lewat `minHeight`** yang dihitung dari ukuran keping (bukan diukur), jadi tetap benar setelah HP diputar.

  **Cara mengujinya (dipakai di sesi ini, pakai lagi)**
  - Sesi ini **punya Chromium** (`/opt/pw-browsers/chromium-1194/chrome-linux/chrome`) walau paket Playwright tak terpasang: jalankan dengan `--remote-debugging-port` lalu setir lewat CDP dari skrip Node kecil (Node 22 sudah punya `WebSocket` global). `Emulation.setDeviceMetricsOverride` untuk ukuran layar, `Input.dispatchMouseEvent` untuk seret jari.
  - **`node_modules` KOSONG saat sesi mulai** — `npm run typecheck` gagal dengan error yang terlihat seperti bug config (`Cannot find module 'vite'`, `baseUrl deprecated`). Jalankan `npm ci` dulu; itu bukan kerusakan repo.
  - **JANGAN menjalankan `npx prettier --write`**: repo ini **tidak punya config prettier**, jadi prettier memakai bawaannya dan mengubah seluruh berkas jadi kutip ganda — melenceng dari gaya repo.
  - **Ukur varian TERBURUK, bukan yang keluar undian.** Ketiga bug tata letak di atas hanya muncul pada kombinasi (kalimat terpanjang × papan tersempit × layar terpendek); sesi acak biasa lewat semua. Skrip terpisah menyemai `localStorage` `pp_session_v1` (field-nya WAJIB persis `SavedSession`: `picks`, `index`, `earned`, `at` — `earned`, bukan `stars`, kalau tidak sesi ditolak diam-diam dan game mulai dari level 1) lalu menekan "Lanjut Level".
  - **`.game-area` itu `flex: 1` dan IKUT TUMBUH mengikuti isinya**, jadi `clientHeight`-nya selalu sama dengan isinya — percuma dipakai mengukur sisa ruang. Yang berguna: jarak dari dasar baki ke tepi bawah layar, plus `scrollHeight - innerHeight`.

  **Sisanya**
  - `src/data/access.ts` tidak disentuh — game ini tidak masuk `FREE_GAME_IDS`, jadi otomatis ikut terkunci saat mode `'kunci'` dinyalakan. Chip landing juga tidak ditambah (daftar 8 chip itu representatif, bukan lengkap).
  - Ikon kartu **🧩**, sama dengan cadangan Pasang Kata (SD) — tidak bertabrakan: beda KELOMPOK jadi tak pernah satu layar, dan Pasang Kata sudah memakai seni `pic` sehingga emojinya cuma cadangan. Seni ikonnya sendiri belum ada; tinggal menaruh `public/assets/games/puzzle-gambar.webp` + `pic: 'puzzle-gambar'` kalau sudah dibuat.
  - Pengumuman `a-2026-09-07-puzzle-gambar` (tag `baru`, `audience` bawaan `'semua'`).
  - **Game TK jadi 10** (target 10–15 terpenuhi di batas bawah).
