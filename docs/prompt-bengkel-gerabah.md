# Prompt game baru SD Kelas 3 & 4: "Bengkel Gerabah" (Seni Rupa)

> **SUDAH DIBANGUN 2026-12-31** — lihat entri Bengkel Gerabah di `CLAUDE.md`. Disimpan sebagai arsip.
>
> Salin SATU blok di bawah ke sesi Claude Code BARU. Angka fisika tanah liat di
> dalamnya sudah disimulasikan (2026-12-31), bukan taksiran.

```
Kita buat game BARU untuk kelompok SD Kelas 3 & 4 (group id `sd2`, mapel Seni
Rupa → `subject: 'seni-rupa'`) bernama "Bengkel Gerabah" (id
`bengkel-gerabah`). BACA DULU `CLAUDE.md` (terutama "Standar UX Anak", "Suara
Narasi", entri Sanggar Warna & Studio Kolase, dan entri game terbaru di "Status
Pengerjaan").

## Rasa game ini
REFRESHING dan menenangkan: tanah liat berputar di roda, anak menekan dan
menariknya dengan jari sampai jadi mangkuk, vas, atau gentong buatannya
sendiri, lalu diwarnai dan dibakar. JANGAN menambahkan kuis, soal pilihan, atau
hitungan. Pengetahuannya cukup satu kalimat selipan sesudah karya jadi.

Keputusan yang sudah final, jangan ditanyakan lagi: tidak ada salah
(`onWrong` tidak pernah dipanggil, selalu tiga bintang), tidak ada waktu, tidak
ada nilai "seberapa mirip" di layar, tidak memasang `hints`. Aset baru: nol.

## Template engine baru `pottery`
- `src/engine/core/pottery.ts` = SATU sumber, murni tanpa DOM: `press()`,
  `settle()`, `similarity()`, `POT_SHAPES`, `LUMPS`, batas, `POTTERY_LINES`.
  Dipakai template, config, pemeriksa CI, `extract-narration.mjs`.
- `src/engine/ui/PotArt.ts`: menggambar pot ke `<canvas>` (dipakai panggung,
  gelembung pemesan, dan rak).
- `src/engine/templates/Pottery.tsx` + `src/engine/ui/pottery.css`.
- Data level: `PotteryData { steps, shelf: 0..6, customer?, fact? }`. Tiap
  langkah punya `say` (kalimatnya; `extract-narration.mjs` sudah membaca
  `data.steps[].say`). `customer` sudah ada di `ID_FIELDS`
  `check-item-ids.mjs`, jadi jangan membuat nama field baru.
- Tombol 🔊 harus mengulang kalimat LANGKAH yang sedang tampil: daftarkan lewat
  `setRepeat`, lepas di cleanup (pola `PaintStudio.tsx`).

### Bentuk = 32 cincin + tinggi
Satu pot = `{ r: number[32], h: number }`, `r[0]` dasar, `r[31]` bibir. Satuan:
`R_MIN` 9, `R_MAX` 50 (setengah lebar), `h` 34–116. Skala ke piksel dihitung
sekali dari kotak panggung untuk pot TERBESAR (lebar 100, tinggi 116), jadi pot
tidak berubah skala saat dibentuk.

Aturan tekanan (tiap frame, `dt` dibatasi 0,05 detik):
1. `w(i) = exp(-(i-c)²/(2·2,5²))`, nol di luar ±4,5 cincin dari cincin jari `c`;
   `r[i] += (target - r[i]) · (1 - 0,92^(dt·60)) · w(i)`.
2. Haluskan hanya di sekitar jari (0,12 × w).
3. `settle()`: selama ada cincin dengan `|r[i-1] - 2r[i] + r[i+1]| > 2`, geser
   60% ke rata-rata kedua tetangganya (maks 60 putaran).
JANGAN disederhanakan, dua jalan pintasnya sudah dicoba dan gagal:
- langkah 1–2 saja → 500 tekanan acak menghasilkan tepi BERGERIGI (tekukan 33);
- menghaluskan SELURUH pot tiap frame → leher vas meleleh 6 satuan saat anak
  cuma menahan dasarnya 10 detik.
Dengan `settle()`: tekukan ≤ 2, bagian yang jauh dari jari diam, tak pernah
keluar batas, biaya hitungnya bisa diabaikan.

### Arti jari (PENTING, anak pasti menyentuh TENGAH tanah liat)
- `pointerdown` mengunci satu jari (jari kedua diabaikan), sisi kiri/kanan, dan
  menyimpan salinan bentuk saat itu (`r0`).
- Mulai di dinding (±12 satuan) atau di luarnya: `target` = jarak jari dari sumbu.
- Mulai di DALAM badan: `target = r0[c] + geseran mendatar jari` (menjauhi sumbu
  = membesar, mendekat = mengecil). Jari yang diam tidak mengubah apa pun. Kalau
  memakai jarak dari sumbu, satu ketukan di perut pot membuatnya tergencet dari
  33 ke 11 dalam satu detik.
- Jari yang menyeberangi sumbu tetap milik sisi awalnya. Tinggi jari di luar pot
  dijepit ke cincin terdekat. `pointercancel` = jari dilepas.

### Langkah (`PotteryStep`)
1. `bentuk`
   - `bebas`: mulai dari `lump` milik varian. Tombol: ↩️ ulang dari gumpalan,
     "Lebih tinggi", "Lebih pendek" (tiga tingkat: 60 · 85 · 110, berubah halus),
     "✓ Sudah". Kalau tanah liatnya belum disentuh sama sekali, "✓ Sudah"
     pertama hanya mengulang kalimatnya; yang kedua diterima.
   - `contoh`: tinggi gumpalan = `h` contohnya dan DIKUNCI, tombol
     tinggi/pendek tidak tampil (tinggi bukan yang ditiru, dan anak tak boleh
     mentok karenanya).
     Garis contoh putus-putus digambar DI ATAS tanah liat (garis gelap berlapis
     putih). Di belakangnya tidak terlihat: pada botol 28 dari 32 cincinnya
     tertutup gumpalan.
     Mirip = `similarity ≥ 0,90`, dengan
     `similarity = 1 - rata2|r - contoh| / (R_MAX - R_MIN)`. Begitu tercapai
     garisnya berkilau SEKALI (bunyi `sfx('tick')`), tidak selesai sendiri.
     "✓ Sudah" saat belum mirip = "Sedikit lagi, ikuti garisnya ya!"; tekanan
     KEDUA di langkah itu diterima apa adanya, walau di antaranya anak
     membentuk lagi.
2. `warna`: pilih satu dari LIMA warna glasir (per level) lalu tempelkan jari di
   pot; tiap sentuhan mewarnai pita ±2 cincin dan boleh disapukan naik-turun.
   Boleh banyak warna, boleh ditimpa, boleh tanpa warna. Tombol: ↩️, "Warnai
   semua", "✓ Sudah". Warna pertama sudah terpilih sejak awal.
3. `motif`: pilih satu dari LIMA cap (garis, titik, gelombang, tumpal, daun)
   lalu ketuk tinggi yang diinginkan; motif melingkari pot. Paling banyak tiga
   pita; ketukan ≤ 3 cincin dari pita lama atau ketukan keempat MENGGANTI pita
   terdekat (tak pernah menolak anak). ↩️ membuang pita terakhir. Warna motif
   dipilih engine: cokelat tua di atas warna muda, putih di atas warna gelap.
4. `bakar`: seret pot ke tungku SVG engine (atau ketuk). Pintu menutup, cahaya
   jingga ±2 detik, pintu terbuka, potnya mengilap. Selalu berhasil.
5. `rak` (HANYA l7): pot naik ke rak bersama enam pot sebelumnya, dua baris
   (4 + 3). Di rak semua pot tampil sudah dibakar. Anak menekan "✓ Selesai",
   jadi boleh melihat-lihat dulu.

Penutup tiap level: pot berputar dipamerkan sambil `fact`-nya dibacakan (kalau
ada), BARU `onCorrect()`. `onCorrect` memicu "Hebat! Kamu benar!" yang memotong
kalimat apa pun, jadi tunggu lewat `speak(teks, selesai)` + batas waktu 5 detik
(pola `speakThen` di `PaintStudio.tsx`).

### Karya sesi
Disimpan di memori modul saja (bukan localStorage, bukan Firestore), supaya tak
ada data baru yang harus disebut di halaman Privasi. Kuncinya `data.shelf`; level
ber-`shelf: 0` MENGOSONGKAN rak saat terpasang, kalau tidak "Main Lagi"
memajang pot permainan sebelumnya. Tempat yang kosong (sesi dilanjutkan sesudah
halaman dimuat ulang) diisi pot contoh.

### Cara menggambarnya
- Canvas 2D (`devicePixelRatio` dibatasi 2): siluet dari `r[]` dengan kurva
  halus, bayangan silinder = gradasi mendatar, bibir pot = elips berongga gelap.
  Tanpa WebGL dan tanpa library.
- Warna, guratan, dan motif di-`clip()` ke siluet pot.
- Putaran TERLIHAT: guratan jari tipis dan motif yang bergeser di silinder: pada
  sudut θ, `x = r·sin θ`, lebarnya dikali `cos θ`, hanya yang menghadap depan.
- Satu loop rAF. Bentuk, warna, motif hidup di `useRef`; pointer event hanya
  mencatat posisi; JANGAN `setState` per gerakan. Nolkan id rAF di cleanup
  (StrictMode). Loop mati saat tab disembunyikan dan hidup lagi saat kembali.
- Mengubah ukuran canvas MENGHAPUS isinya: `ResizeObserver` → ukur ulang →
  gambar ulang dari ref. Karya tak boleh hilang saat HP diputar.
- Putarannya tenang (±0,6 putaran per detik). `prefers-reduced-motion`: guratan
  dan motif diam, bentuknya tetap mengikuti jari.
- Bunyi: "ting" gelas saat pot selesai dibakar lewat `playTone({ kind: 'gelas',
  hz: 880 })`, dirender dulu dengan `primeTones()` saat langkah `bakar`
  terpasang. TANPA dengung roda: `tones.ts` hanya punya nada sekali bunyi, dan
  WebAudio langsung bisu di iPhone yang senyap.
- Warna glasir dari `PAINT_HEX` (`src/engine/core/paint.ts`): merah, kuning,
  biru, hijau, putih, cokelat, biru muda (`'biru-muda'`). TANPA ungu dan oranye.
  Tanah liat mentah cokelat kemerahan, sesudah dibakar jingga bata. Pita glasir
  diberi tepi gelap tipis + kilau supaya cokelat dan merah tetap terbaca di atas
  tanah liat; contoh warna putih diberi bingkai.

## Bentuk contoh (titik [tinggi 0..1, jari-jari], sudah dilihat & terbaca)
Diinterpolasi kubik Hermite ke 32 cincin, kemiringan nol di puncak & lembah.
  mangkuk       h 50   [0,17][.12,19][.45,37][.8,46][1,48]
  gelas         h 82   [0,21][.1,22][.55,25][1,31]
  piring dalam  h 34   [0,22][.2,26][.6,42][1,50]
  pot bunga     h 78   [0,23][.4,30][.74,37][.88,43][1,44]
  cobek         h 34   [0,33][.3,40][.7,46][1,46]
  vas           h 112  [0,20][.32,37][.72,15][.85,15][1,25]
  gentong       h 100  [0,26][.5,47][.85,35][1,37]
  guci          h 108  [0,18][.55,42][.84,21][.92,20][1,25]
  tempayan      h 78   [0,24][.5,49][.82,40][1,45]
  botol         h 116  [0,25][.35,33][.62,14][.88,11][1,14]
Gumpalan untuk level contoh: [0,30][.5,33][.85,29][1,22]. Kemiripan awalnya
0,72–0,86, jadi garisnya tidak langsung berkilau sebelum anak berbuat apa pun.
Mengubah bentuk/gumpalan = jalankan ulang pemeriksanya.

## Isi: 7 slot × 5 varian, urutan tetap, tanpa `sessionLevels`
| slot | langkah | variannya beda di | selipan (`fact`) |
|---|---|---|---|
| l1 | bentuk bebas | gumpalan awal | Gerabah dibuat dari tanah liat. |
| l2 | contoh + warna | mangkuk, gelas, piring dalam, pot bunga, cobek | — |
| l3 | contoh + warna | vas, gentong, guci, tempayan, botol | Kasongan di Yogyakarta terkenal dengan gerabahnya. |
| l4 | bebas + motif | gumpalan awal | Plered di Purwakarta terkenal dengan gerabahnya. |
| l5 | contoh + warna + motif | mangkuk, gelas, pot bunga, vas, guci | Banyumulek di Lombok juga membuat gerabah. |
| l6 | contoh + warna + motif + bakar | piring dalam, cobek, gentong, tempayan, botol | Tanah liat dibakar supaya kuat. |
| l7 | KARYA PAMERAN: bebas + warna + motif + bakar + rak | gumpalan awal | — |
- Lima gumpalan awal untuk slot bebas: pendek lebar, tinggi ramping, bulat,
  mengecil ke atas, mengecil ke bawah. Lima warna tiap varian juga bergilir.
- Hanya benda yang bulat diputar. JANGAN kendi bercerat, cangkir bergagang, atau
  celengan hewan: tak bisa dibuat di roda dan bentuknya jadi salah.
- Pemesan HANYA di slot contoh (l2, l3, l5, l6) = hewan berseni registry (beda
  tiap varian dalam satu slot) dengan gelembung berisi GAMBAR potnya. Tidak
  dinarasikan: itu akan menambah belasan rekaman. Jangan anjing, jangan emoji
  hewan. Slot bebas tanpa pemesan, karena tak ada yang dipesan.
- Fakta selain yang di tabel jangan ditambah kecuali sudah pasti benar.
- Proyek sesi: `project: { title: 'Rak Gerabah' }`, stempel emoji
  (🏺 🥣 🪴 🖌️ 🎨 🔥 ⭐), satu per slot.

## Narasi: 22 baris, dipakai ulang antar varian
- "Tekan tanah liatnya, bentuk sesukamu!" (l1, l4)
- "Ikuti garisnya, jadikan <benda>!" × 10 benda
- "Buat karya pameranmu, bentuk sesukamu!" (l7)
- "Pilih warnanya, lalu tempelkan jarimu!" · "Sekarang beri motif!" ·
  "Masukkan ke tungku!" · "Taruh karyamu di rak!"
- "Sedikit lagi, ikuti garisnya ya!" (`POTTERY_LINES`)
- lima selipan di tabel.
Tanpa digit, ≤ ±70 karakter. Kalimat langkah pertama = `level.narration`
(dibacakan shell); template membacakan `say` langkah kedua dan seterusnya.
Tambahkan cabang `pottery` di `extract-narration.mjs` untuk `POTTERY_LINES`
(hanya level `contoh`) dan `data.fact`. Kata yang ragu lafal "e"-nya (cobek,
gentong, tempayan, gerabah) JANGAN didaftarkan di `scripts/pronounce.mjs`.

Render: `npm run narasi`, bandingkan `scripts/narration-lines.json` sebelum dan
sesudah (nol baris lama boleh hilang atau pindah scope tanpa sebab). Lalu di
`.github/render-request.txt` tambah entri paling atas dengan nomor berikutnya
(terakhir #70; cek dulu) TANPA `only:`, dan HAPUS baris lama
`only: kurir-kompas`. Workflow memakai baris `only:` PERTAMA di seluruh berkas,
jadi kalau baris lama itu tertinggal, yang dirender cuma Kurir Kompas, nol baris
game ini, dan run-nya tetap hijau. Tanpa `only:` tidak mahal (berkas yang sudah
ada dilewati) dan sekaligus merender kalimat layar gembok (scope `engine`) yang
belum punya rekaman. Sesudah workflow meng-commit mp3 ke branch: `git pull`, dan
pastikan tiap baris punya entri di `manifest.json` DAN berkasnya ada.

## Daftar & tampilan
- Registry grup `sd2`, `subject: 'seni-rupa'` (sesudah Studio Kolase), emoji
  cadangan 🏺, tanpa `draft`, tanpa `pic` (seninya belum ada; `pic` tanpa berkas
  = 404 di console). Tulis prompt ikonnya di akhir `docs/prompt-ikon-game.md`
  dengan pola entri yang sudah ada.
- Deskripsi Seni Rupa `sd2` di `src/data/subjects.ts` ikut menyebut gerabah.
- Latar `Scene` `rumah`. Perabotnya (meja, lemari, vas) ada di pita bawah layar,
  persis di belakang pot, jadi beri panggungnya alas meja kerja polos supaya pot
  buatan anak tidak bertumpuk dengan vas milik latar.
- Pot sebesar mungkin. Di bawahnya paling banyak dua baris: contoh warna/cap
  (lima sebaris), lalu tombol. Ruang di HP 320 px = 288 px:
  - contoh warna/cap 5 × 50 px + 4 × 8 px = 282 px;
  - tombol langkah bebas 3 × 64 px (ikon SVG + `aria-label`) + "✓ Sudah" 72 px +
    3 × 8 px = 288 px, jadi tulisan "Lebih tinggi"/"Lebih pendek" hanya muat di
    `aria-label`.
- HP dimiringkan: pot di kiri, kalimat + palet + tombol di kanan.
- `touch-action: none` di panggung.

## Pemeriksa CI: `scripts/check-pottery-levels.mjs` (tambahkan ke `ci.yml`)
Memakai fungsi `pottery.ts` yang SAMA dengan layar, acaknya berbenih tetap:
- tiap bentuk contoh & gumpalan di dalam `R_MIN`–`R_MAX` dan tekukannya ≤ 2
  (kalau lebih, `settle()` tak akan pernah mengizinkannya);
- kemiripan gumpalan dengan tiap contoh ≤ 0,87;
- simulasi jari menyusuri garis (goyang ±4 satuan, naik-turun 4 dan 8 detik per
  lintasan, 20 benih) mencapai 0,90 dalam ≤ 25 detik (terukur 1,5–10,6 detik);
- 500 tekanan acak: nol NaN, nol di luar batas, tekukan ≤ 2;
- dasar vas ditahan 10 detik tidak menggeser lehernya;
- jari diam di tengah badan tidak mengubah bentuk;
- langkahnya urut (bentuk → warna → motif → bakar → rak), `shelf` 0–6 urut,
  lima warna unik tanpa ungu/oranye, `rak` hanya di slot terakhir.
Kalau gagal: ubah bentuknya, jangan longgarkan pemeriksanya. Ukuran tombol
TIDAK diperiksa di sini (Node tak bisa mengukur layar), tapi di uji headless.

## Uji (WAJIB sebelum lapor selesai)
`npm ci` dulu (node_modules kosong saat sesi mulai). typecheck, build, semua
`scripts/check-*.mjs`. Headless Chromium (Playwright global sudah ada, JANGAN
`playwright install`) di dev server mode buka, dengan seret mouse sungguhan:
semua varian di 320×568 & 360×640, satu varian per slot di 740×360 &
820×1180, sampai layar "Selamat!". Penjaga pertama tiap ukuran: `innerWidth`
= yang diminta dan `#root` punya anak. Nol scroll tegak/mendatar di layar
permainan, nol gambar gagal (`naturalWidth` > 0), nol error console, target
sentuh ≥ 64 px (contoh warna & cap ≥ 50 px).
Isi canvas tak terbaca dari DOM, jadi panggungnya memuat `data-step`,
`data-shape`, dan `data-r` (diperbarui saat jari dilepas, bukan per gerakan).
Tambahan game ini:
- bentuk pot dengan seret mengikuti garis, dan sekali dengan coretan liar
  (tekukan `data-r` ≤ 2 dan tampak mulus di tangkapan layar);
- ketuk TENGAH pot tanpa menggeser: bentuknya tidak berubah;
- "✓ Sudah" dua kali saat belum mirip lolos; begitu juga di gumpalan bebas yang
  belum disentuh;
- piksel canvas di luar siluet tetap transparan sesudah warna & motif;
- HP diputar di tengah `bentuk`, `warna`, dan `motif`: karyanya tidak hilang;
- 🔊 di langkah kedua membacakan langkah kedua; selipan terdengar sampai habis
  sebelum "Hebat!";
- rak l7 berisi pot buatan sesi itu; sesudah "Main Lagi" rak mulai kosong;
  dilanjutkan sesudah muat ulang = terisi pot contoh;
- `prefers-reduced-motion`: tanpa putaran, tetap bisa dibentuk;
- waktu frame dengan CPU throttle 4×, median ≤ 20 ms.
Lihat tangkapan layar SEMUA bentuk contoh (mangkuk harus terbaca mangkuk, guci
terbaca guci), semua cap motif, dan rak penuh di HP 320 px. LIHAT hasilnya,
jangan percaya kodenya saja. Jangan mengedit `src/` selagi uji jalan (HMR
me-reset game di tengah uji).

## Penutup
- Daftarkan template baru di `TemplateId`/`LevelDataMap` (`types.ts`),
  `TEMPLATES` (`GameShell.tsx`), dan daftar "Engine & Template Game" di
  `CLAUDE.md` (nomor 21). Tombol, contoh warna, dan cap baru → `POP_SELECTOR` di
  `juice.ts` (kecuali elemen yang digerakkan rAF).
- Tulis entri di `CLAUDE.md` "Status Pengerjaan" (keputusan, template,
  jebakan yang kena, angka uji, "BELUM diuji di HP asli").
- Urutannya: commit kecil → push branch → tunggu commit mp3 dari render →
  `git pull` → merge ke `main` → Actions "Deploy development" (`ref: main`,
  `nama: main`). Deploy sebelum mp3-nya masuk = game ini berbicara dengan suara
  HP. Lalu kirim link
  https://2013tib-droid.github.io/Game-Edukasi-Anak/development/main/ ke saya.
- JANGAN "Deploy web". JANGAN menambah pengumuman lonceng. JANGAN memasukkan
  game ini ke `FREE_GAME_IDS`.
```
