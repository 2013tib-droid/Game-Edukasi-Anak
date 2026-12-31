# Riwayat: tulis-angka

> Arsip apa adanya dari `CLAUDE.md` lama (dipindah 2026-12-31). Entri terbaru di atas.
> Kalau bertentangan dengan `CLAUDE.md` atau `.claude/rules/`, yang di sana yang berlaku.

- **Tulis Angka & Tulis Huruf: tiap angka/huruf ditulis 2 kali, bukan 3** (2026-12-31, pemilik dari tangkapan layar di HP: *"2x aja jangan 3x kelamaan"*). `repeat: 2` di `tulis-angka.ts` & `tulis-huruf.ts` (yang kedua disetujui pemilik di hari yang sama), jadi satu sesi 5 × 2 = 10 tulisan (dulu 15). Bintang, id level & narasi tidak berubah. Teruji headless 360×640, keduanya satu sesi penuh. **SUDAH TER-DEPLOY 2026-12-31** (backend run 52888734690, lalu web run 52889035522, dari commit `main` `47c3e94`; Tangkap Buah yang masuk `main` sesudahnya TIDAK ikut).

- **Tahap 1 referensi "Peta Galaksi" SELESAI: tracing dapat NOMOR GORESAN + ULANGI 3×** (2026-10-04, `docs/rencana-referensi-galaksi.md`). Berlaku untuk Tulis Angka (TK) & Tulis Huruf (demo gratis SD):
  - **Nomor di titik mulai goresan yang belum giliran** (`.trace-num`, SVG di `Tracing.tsx`). Goresan yang sedang ditulis TAK bernomor (pensil yang menandainya), dan nomor yang titik mulainya < 1,2× lebar jalan dari pensil DISEMBUNYIKAN — B/D/P/4 memulai goresan ke-2 di titik yang sama, dan "2" di bawah pensil terbaca "mulai di sini dengan goresan 2". Kalau dua goresan berikutnya bertitik mulai sama ("14"), nomor yang LEBIH KECIL digambar di atas.
  - **`TracingData.repeat`** (bawaan 1): glyph yang sama ditulis N kali dalam satu level, bulatan `.trace-round` "1 2 3" di atas panggung, jeda 1,1 dtk dengan glyph utuh bertinta + `sfx('correct')` + kalimat **"Bagus! Tulis sekali lagi!"** (scope `engine`, `ENGINE_LINES` di `extract-narration.mjs` — WAJIB sama dengan `AGAIN_LINE` di Tracing.tsx). `onCorrect` baru dipanggil di ulangan terakhir; bintang tetap per level. Efek "arm" goresan WAJIB ikut bergantung pada `round`: glyph satu goresan ("1") tetap di index 0 antar ulangan.
  - Kedua game `repeat: 3`, **`sessionLevels` 7 → 5**. **Keduanya jadi `repeat: 2` sejak 2026-12-31.** Nol id level berubah.
  - 1 baris narasi baru (1.191 → 1.192, nol baris lain berubah/pindah scope) → render #24 `only: engine`. Sampai render jalan, kalimat itu jatuh ke suara HP.
  - Teruji headless Chromium (build `VITE_LOCK_MODE=buka`, seret mouse CDP mengikuti `getPointAtLength` jalurnya): sesi penuh sampai "Selamat!" di 320×568 (Tulis Angka) & 360×640 (Tulis Huruf), plus 740×360 & 820×1180 — keluar jalur di ulangan 2 → overlay "coba lagi" dan tetap di ulangan 2, nomor muncul lagi tiap ulangan, nol scroll, nol error console. **BELUM diuji di HP asli.**

- **Tulis Angka 1–20 acak, 7 soal per sesi** (2026-07-26), teruji headless 380×800 (tanpa error console):
  - Fitur engine baru `sessionLevels` (opsional, di `GameConfig`/`MixedGameConfig`): kolam soal boleh besar, tapi tiap sesi main hanya mengambil N slot **acak tanpa pengulangan & urutan acak** (`resolveSlots` di `GameShell` — shuffle + slice, di-roll ulang tiap "Main Lagi"). Game tanpa field ini tetap main semua slot berurutan seperti dulu.
  - `tulis-angka` kini punya 20 level (angka 1–20, narasi "satu"…"dua puluh"), `sessionLevels: 7`. Id level tetap `l1`…`l20` supaya bintang lama tidak hilang.
  - `Tracing` mengecilkan font panduan untuk glyph 2 digit (`glyphFont()`, 0.75→0.5 × kanvas) supaya angka 10–20 muat penuh di kanvas HP.

- **Tracing: angka 9 tidak lagi diterima sebagai angka 6** (2026-08-07, laporan pemilik lewat tangkapan layar Tulis Angka), teruji headless. **TIDAK BERLAKU LAGI sejak 2026-09-09** — `traceScore.ts` beserta seluruh kalibrasi di bawah ini DIHAPUS waktu template `tracing` jadi rel yang diikuti jari; menulis "9" di atas panduan "6" sekarang mustahil, bukan sekadar ditolak. Dibiarkan tertulis karena alasannya masih menjelaskan kenapa jalan itu ditinggalkan (lihat entri terbawah bagian ini):

  **Kenapa dulu lolos**
  - Penilaian lama cuma menghitung **luas**: berapa persen area glyph yang tersentuh jari + berapa persen coretan yang keluar glyph. 6 dan 9 itu bentuk yang sama diputar 180°, jadi 9 yang digambar di atas panduan 6 menyapu hampir semua piksel yang sama → lolos. **Persentase total tidak akan pernah bisa membedakan keduanya** — jangan coba memperbaikinya dengan menaikkan ambang persen.

  **Cara barunya (`src/engine/templates/traceScore.ts`, dipisah dari `Tracing.tsx` supaya bisa diuji headless)**
  1. Glyph dikuliti jadi **GARIS TENGAH** (skeleton Zhang-Suen), lalu yang dinilai: bagian garis mana yang diikuti jari. Mengukur ke area terisi salah di dua arah — jari anak yang melenceng ke satu sisi coretan tebal meninggalkan separuh area tak tersentuh, sementara angka yang salah tapi kebetulan bertumpuk dapat area gratis.
  2. Yang menentukan lulus adalah **potongan garis TERPUTUS TERPANJANG yang terlewat**, bukan totalnya. Jari yang goyang meninggalkan lubang-lubang kecil tersebar; glyph yang salah meninggalkan **satu anggota badan utuh** tak tersentuh (9 di atas 6 tak pernah mendekati sisi kiri lingkaran bawah). Total yang terlewat justru lebih besar pada coretan benar-tapi-goyang — makanya persentase total menyesatkan.
  3. Aturan ketiga yang longgar (jari harus tetap di sekitar tinta) menolak coretan asal-asalan yang cuma melintasi glyph.
  - **Toleransi diukur dalam SATUAN TEBAL CORETAN, bukan piksel** (`coverK` × setengah tebal coretan glyph itu sendiri, diukur lewat distance transform) + lantai piksel `coverFloor`. Alasannya: app meminta font `Fredoka` tapi **tak pernah memuatnya**, jadi HP merender panduan dengan font sistemnya sendiri (Roboto di Android) — tebal coretannya beda-beda. Lantai pikselnya perlu karena tangan anak goyang sejauh jarak nyata, bukan sepersekian tebal coretan.

  **Angka kalibrasi (jangan diubah tanpa mengukur ulang)**
  - Coretan BENAR (jari goyang ±14px, cuma 85–90% garis digambar): celah terbesar **≤ 0,022** dan cakupan ≥ 0,96.
  - Glyph SALAH di atas panduan: celah **≥ 0,06** — 9 di atas 6 = **0,090** (Fredoka) / **0,116** (Roboto Bold).
  - `maxGap: 0.05` duduk di antara keduanya dengan ruang di kedua sisi.
  - Diuji di **dua font sungguhan**: Fredoka (yang diminta config) dan Roboto Bold (yang benar-benar dirender HP Android). 2592 percobaan coretan benar × 72 glyph (angka 1–20, A–Z, a–z): **2591 diterima** (satu-satunya yang ditolak: "14" dengan goyangan maksimal DAN cuma 90% digambar). 1680 pasangan glyph-salah diuji.

  **JEBAKAN yang sudah kena — jangan diulang**
  - **JANGAN kalibrasi lewat font bawaan container/CI.** Percobaan pertama "berhasil" padahal font fallback-nya merender 6 dan 9 nyaris sebagai bentuk yang sama (100% garis 6 berjarak <30px dari garis 9) — hasil kalibrasinya sama sekali tidak berlaku di font sungguhan. Pasang dulu Fredoka & Roboto Bold ke `~/.fonts` sebelum mengukur apa pun.
  - **Model "jari goyang" harus goyangan LAMBAT (tangan mengembara), bukan derau per-titik.** Derau per-titik menggemukkan coretan jadi pita lebar sehingga bentuk salah apa pun ikut lulus — kalibrasi jadi terlalu longgar.
  - **Ambang cakupan total & keluar-glyph nyaris tak berpengaruh**; yang menentukan cuma aturan celah. Keduanya tetap dipasang sebagai jaring pengaman, bukan alat pembeda.
  - Loop thinning **tidak boleh mengalokasi** (dulu bikin array 8 tetangga per piksel): 48ms untuk huruf "W" di desktop = tersendat saat level dibuka di HP murah. Versi tanpa alokasi: 19ms desktop, **54–120ms di CPU yang di-throttle 6×** — sekali per level, terjadi saat transisi level yang memang sudah 1,3 detik.

  **BATAS YANG DISADARI (jangan "diperbaiki" dengan mengetatkan angka)**
  - Kalau glyph yang digambar melewati **SELURUH** garis panduan — 8 di atas 3, 6 di atas 5, "16" di atas "10" — tak ada aturan di sini yang bisa protes, karena panduannya memang benar-benar tertelusuri. Membedakannya butuh bentuk coretan anak dicocokkan balik ke bentuk panduan; itu perubahan yang jauh lebih besar dari yang diminta bug ini. Mengetatkan ambang demi kasus-kasus itu akan mulai menolak coretan yang BENAR — dan anak yang jawabannya benar lalu disuruh mengulang jauh lebih merugikan daripada angka salah yang lolos.

  **Ikut terangkat**
  - Jalur jari sekarang **diambil ulang tiap 4px** (`pathStep`), jadi penilaian tak lagi bergantung pada seberapa sering HP mengirim event pointer — dulu coretan cepat mendaftarkan sedikit titik dan bisa melompati bagian glyph.
  - `up()` mengabaikan pointer-up yang tak diawali pointer-down di kanvas (dulu `onPointerLeave` mengosongkan titik terakhir meski anak tak sedang menggambar).

- **Panduan angka digambar sendiri sebagai goresan tulisan tangan** (2026-08-07, KEPUTUSAN PEMILIK setelah menulis batang tegak di panduan "1" ditolak), teruji headless 380×800. **MASIH BERLAKU** — `glyphStrokes.ts` justru jadi fondasi rel 2026-09-09, dan sejak itu berisi huruf A–Z & a–z juga. Yang TIDAK berlaku lagi cuma angka kalibrasi penilainya (`maxGap` 0,11 / `maxGapFont` 0,05): penilainya sudah tak ada.

  **Kenapa panduan font itu salah untuk game menulis**
  - Dulu panduan = TEKS yang digambar pakai font HP. App menyebut `Fredoka` di CSS tapi **tak pernah memuatnya**, jadi tiap HP menggambar bentuk yang berbeda: di iPhone pemilik "1" punya **bendera balok** hampir separuh lebar angkanya, font lain menambahkan tumit serif. Alasan yang sama persis dengan hewan pakai WebP, bukan emoji.
  - Huruf cetak bukan tulisan tangan. Tak ada anak yang diajari menulis "1" dengan bendera + tumit; di sekolah Indonesia itu satu goresan turun. Menyuruh anak menelusuri hiasan tipografi = **mengajarkan bentuk yang salah**, dan menolak anak yang menulisnya dengan benar.
  - **Tak ada ambang yang bisa menambal ini** (sudah diukur, jangan diulang): bendera "1" = 21,5% dari garis, sedangkan ekor 6 = 7,6% dan ekor 9 = 8,3%. Melonggarkan sampai bendera dimaafkan otomatis memaafkan ekor 6 & 9 → angka 9 lolos lagi sebagai 6. Masalahnya di BENTUK PANDUAN, bukan di angka ambang.

  **Cara barunya (`src/engine/templates/glyphStrokes.ts`)**
  - Angka 0–9 ditulis sebagai **goresan** dalam kotak 0..1 (helper `poly`/`arc`/`join`), lalu `handwriting(glyph, size)` menaruhnya di kanvas. Angka dua digit (10–20) otomatis dua kotak bersebelahan yang lebih kecil.
  - **"1" = satu garis tegak polos.** Itu inti seluruh perubahan ini — jangan tambahkan bendera "biar mirip cetakan".
  - `drawGlyph` menggores path itu (bukan `fillText`), dan penilai memakai **garis tengah yang sudah pasti** — tak perlu ditebak ulang lewat skeleton. Thinning cuma jalan untuk glyph yang masih pakai font.
  - **Huruf belum punya data goresan** → `strokesFor` mengembalikan null dan jatuh ke font seperti dulu. Menambah huruf nanti = menambah entri di file itu, tak ada yang lain berubah.

  **Angka kalibrasi (diukur ulang; bentuk baru = angka baru)**
  - `maxGap` untuk panduan goresan = **0,11**; `maxGapFont` untuk huruf tetap **0,05**. Dua angka karena huruf cetak jauh lebih saling tumpang tindih — ruang antara "benar tapi goyang" dan "huruf lain" jauh lebih sempit di font.
  - Coretan benar: **0 dari 360** ditolak (penuh & 95% digambar), 4 dari 180 ditolak kalau berhenti 10% lebih awal. Total **6 dari 720**.
  - 9 di atas 6 = celah **0,338**; 6 di atas 9 = 0,381; 0 di atas 6 = 0,239 — semua ditolak dengan margin 2–3×.
  - **0,09 dan 0,11 menangkap angka salah yang PERSIS SAMA** (8 dari 90 pasangan satu-angka), tapi 0,09 menolak 38 dari 180 coretan yang berhenti sedikit lebih awal. Jadi 0,11 itu kelonggaran gratis — jangan diturunkan lagi tanpa mengukur ulang.
  - Huruf tak berubah: 624/624 coretan benar diterima.

  **JEBAKAN**
  - **Sudut busur di `arc()` bertambah SEARAH JARUM JAM** (y ke bawah): 0 = kanan, 90 = bawah, 180 = kiri, 270 = atas. Percobaan pertama untuk 2, 3, 5, dan 6 melengkung ke arah sebaliknya dan hasilnya bentuk aneh — **lihat dulu hasil gambarnya** sebelum percaya, jangan hanya membaca kodenya.
  - Ujung tiap potongan busur harus **bertemu** dengan awal potongan berikutnya (`join` cuma menyambung; celah akan tergambar sebagai garis lurus).
  - Batas yang tersisa tetap sama: glyph yang melewati SELURUH garis panduan (8 di atas 3, 8 di atas 5) masih lolos.

- **Tulis Angka & Tulis Huruf jadi REL yang diikuti jari — template `tracing` dirombak jadi saudara `path-trace`** (2026-09-09, ide pemilik: *"gimana kalo skema game nya kayak rute kendaraan, jadi angka dan huruf di masing2 game sudah ada polanya. Si anak tinggal ngikutin pola angka dan huruf yg mirip kendaraan. Jadi tidak sering melenceng"*), teruji headless Chromium di build produksi (`vite preview`) pada **320×568, 380×800, 820×1180 & 740×360 (mendatar)**:

  **Apa yang berubah**
  - Dulu: anak mencoret bebas di atas panduan abu-abu, lalu menekan "✅ Sudah!" dan hasilnya DINILAI. Sekarang: huruf/angkanya digambar sebagai **jalan** (aspal abu-abu + garis putus-putus putih, sama persis dengan Jalan/Rute Kendaraan), **pensil** menunggu di titik mulai, dan anak menyusurinya satu goresan demi satu goresan. Goresan yang sudah selesai tetap di layar sebagai tinta oranye, jadi hurufnya tumbuh di depan matanya.
  - **Aturannya diwarisi utuh dari `path-trace`**: kemajuan hanya MAJU (lepas jari tidak mengulang), goyang sedikit tidak dihitung salah, dan **keluar jauh** = satu kali salah → hanya GORESAN YANG SEDANG DITULIS yang diulang, goresan yang sudah jadi tidak hilang. Sentuhan harus dimulai di pensilnya.
  - Gerakannya juga digerakkan **rAF, bukan state React** — pelajaran yang sama dengan PathTrace 2026-07-28. Jangan kembalikan posisi pensil ke `useState`.

  **Kenapa ini menyelesaikan masalahnya, bukan menambalnya**
  - Keluhan "sering melenceng" itu gejala dari sesuatu yang **tidak bisa dibereskan dengan angka ambang**. Penilai lama (`traceScore.ts`) harus menebak apakah coretan anak itu bentuk yang benar; "9" yang digambar di atas panduan "6" menyapu piksel yang hampir sama, dan tiap pengetatan yang menangkapnya mulai menolak coretan yang BENAR tapi goyang (lihat dua entri 2026-08-07 di atas, sekarang tidak berlaku lagi). Rel **menghapus pertanyaannya**: anak yang mengikuti jalur, secara konstruksi, sudah menulis bentuk yang benar — dengan urutan dan arah yang benar pula.
  - **`src/engine/templates/traceScore.ts` DIHAPUS** (434 baris + seluruh kalibrasinya: `maxGap`, `maxGapFont`, skeleton Zhang-Suen, distance transform, pemasangan font Fredoka/Roboto untuk mengukur). Tak ada lagi yang memakainya. Batas yang dulu disadari ("8 di atas 3 tetap lolos") ikut lenyap dengan sendirinya.
  - Bonusnya gratis: **urutan & arah goresan sekarang ikut diajarkan**. Batang dulu baru perutnya (B, D, P), turun dulu baru palangnya (A, E, F, t), lingkaran selalu berlawanan arah jarum jam dari atas (0, O, o) — hal yang dulu sama sekali tak bisa dinilai penilai luas-daerah.

  **Data goresan: 52 huruf BARU (`glyphStrokes.ts`)**
  - Dulu file itu cuma punya angka 0–9; huruf "jatuh ke font HP". **Jalan mundur itu sudah tidak ada** — glyph tanpa data sekarang berarti layar kosong, tak ada yang bisa ditelusuri. Karena itu A–Z dan a–z digambar semua (`UPPER`, `LOWER`), dan ada penjaga di CI (lihat bawah).
  - **URUTAN TITIK DI ARRAY SEKARANG MENGIKAT DUA HAL — jangan diacak**: urutan goresan (template menyalakan satu per satu sesuai urutan array) DAN arah menulis (tiap goresan adalah rel dari titik pertama ke titik terakhir).
  - Helper baru **`bez()`** (kubik Bézier) di samping `poly`/`arc`/`join` — S, s, f, r, t jauh lebih mudah & lebih kecil risikonya ditulis begitu daripada dirangkai dari busur.
  - **Huruf kecil mempertahankan proporsi aslinya** (garis tiga: atas 0.06 · tengah 0.38 · dasar 0.86 · ekor 1.0). "o" memang lebih pendek dari "b", dan membesarkan tiap huruf sampai memenuhi kotak justru mengajarkan yang sebaliknya. Yang boleh berbeda cuma LEBAR kotaknya: `Glyph.width` (M, W, m, w = 1,28–1,3×).
  - **Titik di atas i dan j BUKAN goresan** (`Glyph.dots`): titik itu ketukan, bukan jalur, dan rel selebar 20 px itu menyiksa anak empat tahun. Template menggambarnya pucat lalu menyalakannya sendiri begitu semua goresannya selesai.
  - **Angka 8 dipindahkan mulainya ke ATAS.** Versi dua-elips yang lama mulai di titik SILANG di tengah — tak apa sebagai gambar, salah sebagai rel, karena pensilnya lalu menunggu anak di tengah bentuk. Sekarang: separuh kiri lingkaran atas → keliling lingkaran bawah → separuh kanan lingkaran atas. **Angka 0 & 9** ikut dibalik jadi berlawanan arah jarum jam supaya sama dengan huruf O.
  - **JEBAKAN LAMA MASIH BERLAKU, malah makin penting: LIHAT hasil gambarnya.** Sudut `arc()` bertambah SEARAH jarum jam (0 = kanan, 90 = bawah), dan salah arah menghasilkan bentuk yang tetap "masuk akal" kalau cuma dibaca kodenya. Cara yang dipakai di sesi ini: bundel `glyphStrokes.ts` dengan esbuild, gambar SEMUA glyph jadi satu lembar SVG bernomor goresan + panah arah + titik hijau di titik mulai, screenshot dengan Chromium, **lihat**. Dua bug hanya ketahuan dari gambar itu: lengan kiri "y" kelewat jauh sehingga tampak menyilang seperti "x", dan bahu "r" mulai terlalu tinggi.

  **Toleransi diukur dalam LEBAR JALAN, bukan piksel tetap**
  - `ON_TRACK` 0,75× dan `OFF_TRACK` 1,35× lebar jalan. Alasannya: bilangan dua digit (10–20) digambar di kotak yang lebih kecil dengan jalan yang lebih tipis, jadi margin tetap akan longgar di sana dan sempit di sini. Untuk satu karakter angkanya jadi ±9,5 / 17 satuan — persis sepadan dengan `ON_ROAD`/`OFF_ROAD` di PathTrace.
  - **`road.narrow` (mode sulit ala Rute Kendaraan) SENGAJA belum dipakai di sini.** Tulis Huruf (SD) memakai toleransi yang sama dengan Tulis Angka (TK). Kalau nanti dinilai terlalu mudah untuk anak kelas 1–2, itu satu field baru di `TracingData` + satu kelas CSS, pola yang sudah terbukti di `RoadSpec`.

  **Penjaga permanen: `scripts/check-glyphs.mjs` (ikut CI)**
  - Memeriksa SEMUA varian kedua game (72 level), bukan yang kebetulan terambil satu sesi: (1) tiap glyph punya data goresan, (2) goresan TERPENDEK di HP TERKECIL yang didukung masih ≥ 64 px, (3) tak ada goresan kosong.
  - Terpendek sekarang: **palang huruf "f" = 69 px** di HP 320 px. Kalau ada glyph baru yang jatuh di bawah ambang, **perbesar goresannya — jangan turunkan angkanya**; goresan yang lebih pendek dari lebar jari praktis tak bisa disusuri.

  **Yang ikut tersentuh**
  - CSS: `.trace-canvas` (kanvas gambar bebas) diganti `.trace-stage` / `.trace-svg` / `.trace-track(--now)` / `.trace-dash` / `.trace-ink` / `.trace-measure` / `.trace-dot(--done)` / `.trace-pen`. `.trace-measure` sengaja tak terlihat — ia cuma dipakai `getPointAtLength()`.
  - `.road-hint` → **`.game-hint`** (dipakai bersama PathTrace sekarang; satu nama untuk satu benda).
  - **Pensilnya SVG, bukan emoji** — digambar ujung-dulu di titik asal lalu dimiringkan, jadi mata pensilnya persis di atas jalur. Emoji pensil menghadap arah berbeda di tiap HP, alasan yang sama dengan kendaraan & muka jam.
  - Karena pensilnya ada DI DALAM SVG, posisinya sudah satuan viewBox — tak perlu konversi ke piksel seperti kendaraan di PathTrace.
  - **Glyph-nya digeser sedikit ke BAWAH dari tengah kanvas** (`handwriting()`), bukan dipusatkan: pensil digambar dari mata pensil ke ATAS, jadi goresan yang mulai di tepi atas (angka "1" mulai di 0,03) membuat badan pensilnya terpotong tepi panggung. Kalau nanti pensilnya diperpanjang, geser lagi — jangan mengecilkan glyph-nya, ambang `check-glyphs.mjs` tinggal 5 px di atas batas.

  **JEBAKAN: HP DIMIRINGKAN — panggung tulis itu PERSEGI**
  - Ditumpuk seperti layar tegak, sisa tinggi setelah topbar + kalimat + petunjuk cuma **181 px** di layar setinggi 360 px, dan terukur **scroll 239 px** — pensilnya bisa berada di bawah lipatan, dan sesi tesnya sendiri gagal menyelesaikan level. Ini **bukan kemunduran** (kanvas lama juga persegi & `max-width: 420px`), tapi jadi jauh lebih berbahaya begitu anak harus menjangkau seluruh hurufnya dengan jari.
  - Sekarang `@media (min-aspect-ratio: 4/3)` menaruh kalimat soal di SAMPING panggung (pola yang sama dengan baki Puzzle & kalimat Anggota Tubuh), dan panggungnya dibatasi TINGGI layar: `min(420px, calc(100dvh - 136px))`. Terukur 264 px → **224 px, nol scroll**.
  - **`game-hint` HARUS tetap di dalam `.game-area`.** Percobaan pertama mengeluarkannya supaya bisa jadi item grid tersendiri — dan di layar TEGAK petunjuknya lalu terlempar ke dasar layar, jauh dari panggung, karena `.game-area` itu `flex: 1`. Angka 136 px di atas sudah menjatah tinggi barisnya.
  - **NOL config game berubah, NOL id level berubah, NOL kalimat narasi berubah** (`scripts/narration-lines.json` nol perubahan) → **nol render Azure**, dan bintang lama kedua game tetap terpakai.

  **Angka verifikasinya** (semuanya di build produksi `vite preview`, bukan dev server): sesi penuh Tulis Angka & Tulis Huruf dimainkan sampai layar "Selamat!" dengan seret jari CDP sungguhan di **enam kombinasi game × ukuran layar** — tiap level maju, **nol scroll tegak maupun mendatar, nol error console**. Ditambah pemeriksaan perilaku satu per satu: huruf "i" → titiknya menyala begitu batangnya selesai & pensilnya hilang · huruf "E" (4 goresan) → keluar jauh di goresan ke-2 memunculkan overlay "coba lagi", tetap di goresan ke-2, dan goresan pertama TETAP bertinta · bilangan dua digit ("14") muat di HP 320 px · "m"/"H" (3 goresan) maju goresan demi goresan.

  **BELUM diuji di HP asli** — konfirmasi akhir tetap tugas pemilik (sesi Claude tak bisa membuka URL live-nya).
