# Prompt 3 game santai: satu per tingkatan (TK · SD 1-2 · SD 3-4)

> Dibuat 2026-12-31 atas permintaan pemilik: *"game nya refreshing aja jangan
> terlalu mikir"*. **STATUS: PROMPT SAJA, belum ada satu pun yang dibuat.**
>
> Tiap game punya DUA prompt:
> - **Prompt A** untuk Claude Code (membuat gamenya). Salin satu blok ke sesi BARU.
> - **Prompt B** untuk Gemini (menggambar ikon kartunya). Boleh menyusul; sebelum
>   gambarnya ada, kartunya memakai emoji.
>
> Kerjakan **satu game per sesi, bergantian**: ketiganya menyentuh `registry.ts`,
> `types.ts`, `GameShell.tsx`, `narration-lines.json`, dan `render-request.txt`,
> jadi akan bentrok kalau dikerjakan bersamaan.

| Tingkat | Game | Yang dilakukan anak | Rasanya |
|---|---|---|---|
| Playgroup & TK | **Mandi Busa** 🫧 | Menggosok hewan berlumpur sampai berbusa, disiram, dikeringkan, didandani | Menenangkan, lucu |
| SD Kelas 1 & 2 | **Tangkap Buah** 🧺 | Menggeser keranjang menangkap buah yang jatuh dari pohon | Gerak, seru |
| SD Kelas 3 & 4 | **Bengkel Gerabah** 🏺 (Seni Rupa) | Membentuk tanah liat di roda putar dengan jari, diwarnai, dibakar | Santai, bangga hasil sendiri |

Urutan yang disarankan: **Mandi Busa → Tangkap Buah → Bengkel Gerabah** (dari engine
paling sederhana ke paling rumit).

## Keputusan yang sudah tertanam di ketiga prompt (ubah di sini kalau tidak cocok)

1. **Tidak bisa kalah dan tidak ada jawaban salah.** Tanpa waktu habis, tanpa nyawa,
   tanpa skor. Akibatnya anak **selalu dapat 3 bintang** per level. Itu disengaja.
2. **Tiap game tetap punya tujuan kecil** (bersih, keranjang penuh, gerabah jadi),
   jadi ada akhirnya dan anak tidak main tanpa henti. Satu sesi ±4–6 menit.
3. **Nol gambar baru yang wajib.** Semua memakai seni yang sudah ada + gambar engine.
4. **Bengkel Gerabah masuk mapel Seni Rupa**, karena setiap game SD 3-4 wajib punya
   mapel. Membuat gerabah memang materi seni rupa tiga dimensi.
5. Ketiganya terkunci untuk pembeli (bukan game gratis).

---

## GAME 1 (Playgroup & TK): "Mandi Busa"

### Prompt A: untuk Claude Code

```
Kita buat game BARU untuk kelompok Playgroup & TK (group id `tk`) bernama
"Mandi Busa" (id `mandi-busa`). BACA DULU `CLAUDE.md` (terutama "Standar UX
Anak", "Suara Narasi", dan entri game terbaru di "Status Pengerjaan").

## Rasa game ini
REFRESHING, bukan soal. Anak 4–7 tahun menggosok hewan yang belepotan lumpur
sampai penuh busa, menyiramnya, mengeringkannya, lalu mendandaninya. Yang
dinikmati: gosokan jarinya langsung terlihat dan terdengar. Kalau di tengah
pengerjaan muncul ide pertanyaan, pilihan jawaban, atau hitungan: JANGAN
dipasang. Muatan belajarnya cukup kebiasaan mandi dan motorik jari.

Keputusan yang sudah final, jangan ditanyakan lagi: tidak ada salah
(`onWrong` tidak pernah dipanggil), tidak ada waktu, tidak ada skor, selalu
tiga bintang, tidak memasang `hints`.

## Template engine baru `bubble-bath`
- `src/engine/core/bath.ts` = SATU sumber: tahap (`BathStage`), ambang
  bersih, ukuran kuas, titik periksa, `BATH_LINES` (kalimat tetap). Dipakai
  template, config, pemeriksa CI, dan `extract-narration.mjs`.
- `src/engine/templates/BubbleBath.tsx` + `src/engine/ui/bubble-bath.css`.
- Data level: `BubbleBathData { who: id item, stages: BathStage[] }` dan
  untuk level dua teman `who` boleh dua id (tampil bergantian, bukan sekaligus:
  di HP 320 px dua hewan jadi terlalu kecil).

### Tahapnya
1. `gosok`: hewan tertutup noda lumpur. Jari menggosok = lumpur hilang dan
   busa putih tumbuh di bekas jarinya.
2. `siram`: jari menyeret gagang pancuran (SVG engine); air jatuh di bawahnya,
   busa yang kena air luruh.
3. `handuk`: tetes air di badan diusap handuk (SVG engine) sampai kering.
4. `hias`: baki berisi tiga hiasan SVG engine (pita, topi mandi, kalung
   bunga, kacamata renang…). Anak menyeret atau mengetuk yang DISUKAI, menempel
   di titik jari dilepas, boleh lebih dari satu, boleh digeser lagi. Tombol
   "✓ Selesai" selalu aktif, juga tanpa hiasan.

### Cara menggambarnya
- Gambar hewan = `<img>` seni WebP registry, TIDAK diubah warnanya. Di atasnya
  satu `<canvas>` seukuran gambar: noda digambar lalu dipotong mengikuti badan
  hewan (`globalCompositeOperation = 'destination-in'` dengan gambar hewannya),
  jadi lumpur tak pernah keluar dari badannya. Menggosok = `destination-out`
  dengan kuas bulat berpinggir lembut.
- Busa = lingkaran putih kebiruan bersorot yang digambar ke canvas, bukan elemen
  DOM. Busa dan air yang berjatuhan = kolam partikel tetap (maksimal ±40).
- Gerakan digambar di SATU loop `requestAnimationFrame`; pointer event hanya
  mencatat posisi dan garis antar titik diisi (gosokan cepat tak boleh
  berlubang). JANGAN `setState` per gerakan jari (pelajaran PathTrace). Nolkan
  id rAF di cleanup (jebakan StrictMode, entri Timbangan Seimbang).
- `devicePixelRatio` canvas dibatasi 2. `getImageData` dibaca SEKALI saat
  gambar siap untuk mencari titik periksa (kisi ±16×16, hanya yang di dalam
  badan). Kemajuan dihitung dari titik yang sudah kena kuas, bukan dengan
  membaca canvas tiap gerakan.
- **80% titik kena = tahap selesai**; sisanya dibersihkan engine dengan sapuan
  kilau. Jangan menuntut 100%: mencari noda terakhir sebesar kuku itu
  menyebalkan, kebalikan dari tujuan game ini.
- Kuas ±22% lebar gambar, supaya satu tahap selesai dalam ±6–10 detik gosokan.
- Diam 4 detik: noda yang tersisa berdenyut pelan dan gambar tangan 👆 SVG
  menggosok sebentar. Tanpa kalimat teguran.
- Kemajuan terlihat dari hewannya sendiri + satu batang kecil bergambar gelembung.

### Yang membuatnya menyenangkan
- Hewan bereaksi lewat CSS di pembungkusnya: bergoyang geli saat digosok,
  mengibaskan air sesudah disiram, melompat kecil sesudah kering.
- Sesekali gelembung besar melayang naik; disentuh = pecah "plop" + percikan
  kecil (`sparkleAt`). Hiburan saja, tidak dihitung apa pun.
- Bunyi gosok lembut, air, dan "plop" disintesis dan diputar lewat elemen media,
  ikuti pola `src/engine/audio/tones.ts` (iPhone senyap membisukan WebAudio
  langsung). Bunyinya tidak boleh memotong narasi.
- Di antara tahap: jeda ±0,7 detik dengan kilau, lalu kalimat tahap berikutnya.
- `prefers-reduced-motion`: tanpa goyangan dan partikel, permainannya tetap utuh.

## Isi: 6 slot × 5 varian, urutan tetap, tanpa `sessionLevels`
l1 gosok saja · l2 gosok + siram · l3 gosok + siram + handuk · l4 CUCI
KENDARAAN (mobil, bus, truk, traktor, jip: gosok + siram) · l5 dua teman
bergantian (gosok + siram) · l6 MANDI LENGKAP empat tahap.
- Hewan: gajah, bebek, panda, beruang, sapi, kuda, monyet, kelinci, singa,
  pinguin, kambing, harimau (semua sudah berseni). JANGAN anjing, JANGAN emoji
  hewan, dan jangan ada hewan yang sama dua kali dalam varian satu slot.
- Noda diacak-tetap dari benih per varian (`seeded()` di `core/collage.ts`):
  4–7 gumpalan, tak pernah menutupi mata dan mulut sepenuhnya, supaya hewannya
  tetap terlihat senang, bukan sengsara.
- Proyek sesi: `project: { title: 'Album Mandi' }`, stempel per level (emoji
  benda, bukan hewan: 🫧 🚿 🧼 🚗 🛁 ⭐).
- Narasi sedikit dan dipakai ulang lintas varian: "Aduh, kotor sekali! Ayo
  gosok sampai berbusa!", "Sekarang siram busanya!", "Keringkan dengan
  handuk!", "Dandani sesukamu!", "Wah, sudah bersih dan wangi!". Total
  ±10 baris.
- Judul TIDAK menyebut nama hewan.

## Pemeriksa CI: `scripts/check-bath-levels.mjs` (tambahkan ke `ci.yml`)
Semua varian: id item terdaftar dan berseni WebP, tahap tak kosong dan
urutannya benar (gosok → siram → handuk → hias), tak ada hewan kembar dalam
satu slot, noda muat di kotak gambar, kuas ≥ 48 px di HP 320×568.

## Daftar & tampilan
Registry grup `tk` (paling bawah), emoji cadangan 🫧, tanpa `draft`. Latar
`Scene` `rumah` untuk hewan, `kota` untuk kendaraan. Hewan sebesar mungkin.
HP dimiringkan: hewan di kiri, kalimat + baki di kanan. `touch-action: none`
di panggung supaya layar tak ikut bergeser.

## Narasi
`npm run narasi`, lalu bandingkan `scripts/narration-lines.json` sebelum dan
sesudah. Kalau semua baris baru scope `mandi-busa` dan nol baris lama pindah
scope: tambah entri paling atas di `.github/render-request.txt` (nomor render
berikutnya) dengan `only: mandi-busa` di AWAL barisnya sendiri. Kalau ada baris
yang naik ke `shared`, render TANPA `only:`. Narasi tanpa digit, kalimat
≤ ±70 karakter. Kata yang ragu lafal "e"-nya JANGAN didaftarkan
di `scripts/pronounce.mjs`.

## Uji (WAJIB sebelum lapor selesai)
`npm ci` dulu (node_modules kosong saat sesi mulai). typecheck, build, semua
`scripts/check-*.mjs`. Headless Chromium (Playwright global sudah ada, JANGAN
`playwright install`) di dev server mode buka, dengan seret mouse sungguhan:
semua varian di 320×568 & 360×640, satu varian per slot di 740×360 &
820×1180, sampai layar "Selamat!". Penjaga pertama tiap ukuran: `innerWidth`
= yang diminta dan `#root` punya anak. Nol scroll tegak/mendatar di layar
permainan, nol gambar gagal (`naturalWidth` > 0), nol error console, target
sentuh ≥ 64 px.
Tambahan game ini: gosok dengan seret zigzag sampai tiap tahap selesai sendiri;
satu sapuan CEPAT tak meninggalkan lubang; diam 5 detik memunculkan petunjuk;
level `hias` bisa diselesaikan tanpa hiasan; ukur waktu frame dengan CPU
throttle 4× selagi menggosok (target median ≤ 20 ms). Lihat tangkapan layar:
lumpur dan busa tak keluar dari badan hewan.
LIHAT hasilnya lewat tangkapan layar, jangan percaya kodenya saja. Jangan
mengedit `src/` selagi uji jalan (HMR me-reset game di tengah uji).

## Penutup
- Daftarkan template baru di `TemplateId`/`LevelDataMap` (`types.ts`),
  `TEMPLATES` (`GameShell.tsx`), dan daftar "Engine & Template Game" di
  `CLAUDE.md`. Field baru yang berisi id item → `ID_FIELDS` di
  `scripts/check-item-ids.mjs`. Tombol/kartu baru → `POP_SELECTOR` di
  `juice.ts` (kecuali elemen yang digerakkan rAF).
- Tulis entri di `CLAUDE.md` "Status Pengerjaan" (keputusan, template,
  jebakan yang kena, angka uji, "BELUM diuji di HP asli").
- Commit kecil, merge ke `main`, jalankan Actions "Deploy development"
  (`ref: main`, `nama: main`), lalu kirim link
  https://2013tib-droid.github.io/Game-Edukasi-Anak/development/main/ ke saya.
- JANGAN "Deploy web". JANGAN menambah pengumuman lonceng. JANGAN memasukkan
  game ini ke `FREE_GAME_IDS`.
```

### Prompt B: ikon untuk Gemini

```
Buatkan: satu bak mandi kecil gemuk warna biru muda berwajah imut (mata bulat
berkilau, pipi merona, senyum kecil), penuh busa putih kebiruan yang meluap di
tepinya. Di atas busanya ada satu bebek karet kuning kecil tanpa wajah manusia,
dan tiga gelembung sabun bulat biru muda menempel rapat di atas busa. Busanya
bergaris luar jelas supaya terpisah dari latar.

Gaya kartun kawaii yang imut, ilustrasi datar bergaya stiker, warna pastel cerah
(peach, mint, biru muda, kuning krem), TANPA warna ungu, garis luar cokelat tebal
yang lembut. Format persegi 1:1. Latar putih polos rata, tanpa pemandangan, tanpa
ruangan, tanpa meja, tanpa blur. Tanpa bingkai, tanpa sudut membulat di tepi gambar.
Tanpa bayangan di lantai, tanpa pantulan, tanpa glitter. JANGAN menuliskan kata,
huruf, angka, label, judul, atau watermark apa pun. Bukan foto. Tinggi dan lebar
gambarnya kira-kira sama.
```

- Simpan: `scripts/cut-item.py <art> public/assets/games/mandi-busa.webp 320`, lalu
  tambah `pic: 'mandi-busa',` di registry.
- Yang rawan: busa putih di atas latar putih. Kalau ikut terpotong, minta ulang dengan
  "busa biru muda", jangan menaikkan toleransi skrip.

---

## GAME 2 (SD Kelas 1 & 2): "Tangkap Buah"

### Prompt A: untuk Claude Code

```
Kita buat game BARU untuk kelompok SD Kelas 1 & 2 (group id `sd1`) bernama
"Tangkap Buah" (id `tangkap-buah`). BACA DULU `CLAUDE.md` (terutama "Standar
UX Anak", "Suara Narasi", dan entri game terbaru di "Status Pengerjaan").

## Rasa game ini
REFRESHING: jeda dari game berhitung dan membaca. Buah berjatuhan dari pohon,
anak menggeser keranjang dengan satu jari untuk menangkapnya. Yang dilatih
cuma mata dan tangan. JANGAN menambahkan soal hitungan, huruf, atau pertanyaan
penutup: itu sudah milik game lain.

Keputusan yang sudah final, jangan ditanyakan lagi: tidak bisa kalah, tidak
ada waktu habis, tidak ada nyawa, tidak ada skor, `onWrong` tidak pernah
dipanggil (selalu tiga bintang), tidak memasang `hints`.

## Template engine baru `catch-fall`
- `src/engine/core/catchFall.ts` = SATU sumber: jadwal jatuh dari benih
  (`seeded()` di `core/collage.ts`), aturan tangkap, penyesuaian otomatis,
  `CATCH_LINES`. Logikanya murni (tanpa DOM) supaya pemeriksa CI bisa
  mensimulasikannya.
- `src/engine/templates/CatchFall.tsx` + `src/engine/ui/catch-fall.css`.

### Cara main
- Jari di MANA PUN pada panggung menggeser keranjang ke kiri-kanan (jari tak
  perlu tepat di keranjang, dan tak menutupi pandangan). Keranjang mendatangi
  jari dengan halus, bukan melompat. Tombol panah keyboard juga jalan.
- Buah jatuh di kolom-kolom (4 di HP tegak, 6 di tablet dan HP miring), sedikit
  bergoyang. Dedaunan bergerak sebentar sebelum buahnya lepas, jadi anak sempat
  bersiap.
- Tertangkap = keranjang membal, buah masuk dan TERLIHAT menumpuk di keranjang,
  bunyi nada naik (tangkapan beruntun = nada makin tinggi, pentatonik), percikan
  kecil. Batang kemajuan = deretan bayangan buah yang terisi satu per satu.
- Tidak tertangkap = buah memantul pelan di rumput, lalu ayam (seni `chicken`)
  berlari kecil mengambilnya. Lucu, bukan kegagalan; tanpa bunyi salah, tanpa
  kalimat.
- Level selesai saat keranjang penuh (8–14 buah), tak peduli berapa yang lolos.
- **Penyesuaian otomatis**: tiga buah berturut-turut lolos → buah berikutnya
  jatuh lebih lambat dan di kolom dekat keranjang; tertangkap lagi → kembali
  normal. Jadi anak yang pelan pun PASTI selesai. Jangan ditampilkan di layar.
- Lama jatuh dari atas ke keranjang 3,2 dtk (l1) sampai paling cepat 2,2 dtk
  (l7), diukur dalam WAKTU, bukan piksel, supaya sama di semua ukuran layar.
  Paling banyak tiga buah melayang bersamaan, dan dua buah yang tiba hampir
  bersamaan tak boleh berjarak lebih dari dua kolom.

### Bumbu per level (satu per level, dikenalkan bergantian)
- `biasa`: semua buah boleh.
- `pesanan`: gambar buah pesanan di atas ("Tangkap apel saja!"). Buah lain
  memantul "boing" dari keranjang tanpa akibat apa pun.
- `emas`: sesekali buah berkilau; tertangkap = hujan buah lima detik yang semuanya
  masuk sendiri ke keranjang.
- `angin`: daun beterbangan, buah melayang miring sedikit dan pelan.
- `lebar`: ketuk kupu-kupu yang lewat = keranjang melebar enam detik.

### Teknis
- SATU loop `requestAnimationFrame` memakai selisih waktu (dibatasi 50 ms),
  menulis `transform` langsung ke DOM. Kolam elemen tetap (±12 buah) dengan
  `ItemPic`; JANGAN membuat/menghapus elemen atau `setState` per frame. State
  React hanya berubah saat buah tertangkap. Nolkan id rAF di cleanup.
- Daerah tangkap = lebar keranjang + setengah lebar buah di tiap sisi (murah
  hati). Keranjang ≥ 92 px di HP 320, buah ≥ 54 px.
- Berhenti saat tab disembunyikan (`visibilitychange`) dan lanjut tanpa
  lompatan. Buah pertama baru jatuh ±1,2 detik sesudah level tampil supaya
  narasinya sempat terdengar.
- Bunyi disintesis lewat elemen media, ikuti pola
  `src/engine/audio/tones.ts` (iPhone senyap membisukan WebAudio langsung), dan
  tak boleh memotong narasi.
- `prefers-reduced-motion`: tanpa goyangan, daun, dan angin; jatuhnya lebih
  lambat.

## Isi: 7 slot × 5 varian, urutan tetap, tanpa `sessionLevels`
l1 biasa pelan · l2 biasa · l3 pesanan satu buah · l4 emas · l5 angin ·
l6 pesanan dua buah + kupu-kupu · l7 PESTA PANEN (emas + kupu-kupu, keranjang
besar, 14 buah).
- Buah = seni registry (apel, jeruk, mangga, pir, stroberi, pisang, semangka,
  nanas, ceri, lemon, alpukat, anggur). Di level `pesanan`, buah yang mirip warna
  dan bentuknya tak boleh satu layar: jeruk/lemon, apel/ceri/stroberi,
  mangga/pir, semangka/alpukat.
- Buah yang di dunia nyata tak tumbuh di pohon (semangka, nanas, stroberi) hanya
  dipakai di level `angin` dan pesta: datang dari awan, bukan dari pohon.
- Proyek sesi: `project: { title: 'Keranjang Panen' }`, stempel emoji buah.
- Narasi pendek dan dipakai ulang: "Geser keranjangmu, tangkap buahnya!",
  "Tangkap apel saja ya!", "Ada buah emas! Tangkap!", "Anginnya bertiup!
  Tangkap buahnya!", "Pesta panen! Penuhi keranjangnya!". Total ±15 baris.

## Pemeriksa CI: `scripts/check-catch-levels.mjs` (tambahkan ke `ci.yml`)
Simulasikan SEMUA varian dengan logika di `catchFall.ts`: (1) pemain sempurna
menamatkan level dalam 20–60 detik; (2) pemain lambat (bereaksi 0,8 detik,
keranjang setengah kecepatan) tetap tamat dalam 100 detik; (3) tiap buah bisa
dijangkau dari posisi tangkapan sebelumnya; (4) di level `pesanan` buah yang
dipesan minimal 60% dari yang jatuh dan tak ada pasangan mirip; (5) keranjang
≥ 92 px dan buah ≥ 54 px di HP 320×568. Kalau gagal, ubah jadwalnya, jangan
longgarkan pemeriksanya.

## Daftar & tampilan
Registry grup `sd1`, tepat SEBELUM Baca Cerita (Baca Cerita tetap paling
bawah), emoji cadangan 🧺, tanpa `draft`. Latar `Scene` `kebun`; dahan pohon
melintang di atas digambar SVG engine, keranjang rotan SVG engine. HP
dimiringkan: panggung selebar layar, kalimat satu baris di atas.
`touch-action: none` di panggung.

## Narasi
`npm run narasi`, lalu bandingkan `scripts/narration-lines.json` sebelum dan
sesudah. Kalau semua baris baru scope `tangkap-buah` dan nol baris lama pindah
scope: tambah entri paling atas di `.github/render-request.txt` (nomor render
berikutnya) dengan `only: tangkap-buah` di AWAL barisnya sendiri. Kalau ada baris
yang naik ke `shared`, render TANPA `only:`. Narasi tanpa digit, kalimat
≤ ±70 karakter. Kata yang ragu lafal "e"-nya JANGAN didaftarkan
di `scripts/pronounce.mjs`.

## Uji (WAJIB sebelum lapor selesai)
`npm ci` dulu (node_modules kosong saat sesi mulai). typecheck, build, semua
`scripts/check-*.mjs`. Headless Chromium (Playwright global sudah ada, JANGAN
`playwright install`) di dev server mode buka, dengan seret mouse sungguhan:
semua varian di 320×568 & 360×640, satu varian per slot di 740×360 &
820×1180, sampai layar "Selamat!". Penjaga pertama tiap ukuran: `innerWidth`
= yang diminta dan `#root` punya anak. Nol scroll tegak/mendatar di layar
permainan, nol gambar gagal (`naturalWidth` > 0), nol error console, target
sentuh ≥ 64 px.
Tambahan game ini: pasang `data-x`/`data-item` di tiap buah supaya pemain
otomatis bisa mengejarnya dengan `mouse.move`. Uji juga: tidak menyentuh apa pun
30 detik (permainan tetap hidup, ayam memungut buah, tak ada pesan kalah);
buah bukan pesanan memantul dan kemajuan tak berubah; tab disembunyikan
10 detik lalu kembali (tak ada hujan buah sekaligus). Ukur waktu frame dengan
CPU throttle 4× (target median ≤ 20 ms).
LIHAT hasilnya lewat tangkapan layar, jangan percaya kodenya saja. Jangan
mengedit `src/` selagi uji jalan (HMR me-reset game di tengah uji).

## Penutup
- Daftarkan template baru di `TemplateId`/`LevelDataMap` (`types.ts`),
  `TEMPLATES` (`GameShell.tsx`), dan daftar "Engine & Template Game" di
  `CLAUDE.md`. Field baru yang berisi id item → `ID_FIELDS` di
  `scripts/check-item-ids.mjs`. Tombol/kartu baru → `POP_SELECTOR` di
  `juice.ts` (kecuali elemen yang digerakkan rAF).
- Tulis entri di `CLAUDE.md` "Status Pengerjaan" (keputusan, template,
  jebakan yang kena, angka uji, "BELUM diuji di HP asli").
- Commit kecil, merge ke `main`, jalankan Actions "Deploy development"
  (`ref: main`, `nama: main`), lalu kirim link
  https://2013tib-droid.github.io/Game-Edukasi-Anak/development/main/ ke saya.
- JANGAN "Deploy web". JANGAN menambah pengumuman lonceng. JANGAN memasukkan
  game ini ke `FREE_GAME_IDS`.
```

### Prompt B: ikon untuk Gemini

```
Buatkan: satu keranjang rotan bulat gemuk warna cokelat muda berwajah imut
(mata bulat berkilau, pipi merona, senyum lebar gembira). Keranjangnya penuh
buah: satu apel merah, satu jeruk, dan satu pisang yang menyembul dari atasnya.
Satu apel merah kecil sedang jatuh tepat di atas keranjang, dengan dua garis
lengkung kecil warna krem di belakangnya sebagai tanda jatuh. Keranjangnya tanpa
gagang. Hanya keranjang yang berwajah, buahnya polos.

Gaya kartun kawaii yang imut, ilustrasi datar bergaya stiker, warna pastel cerah
(peach, mint, biru muda, kuning krem), TANPA warna ungu, garis luar cokelat tebal
yang lembut. Format persegi 1:1. Latar putih polos rata, tanpa pemandangan, tanpa
ruangan, tanpa meja, tanpa blur. Tanpa bingkai, tanpa sudut membulat di tepi gambar.
Tanpa bayangan di lantai, tanpa pantulan, tanpa glitter. JANGAN menuliskan kata,
huruf, angka, label, judul, atau watermark apa pun. Bukan foto. Tinggi dan lebar
gambarnya kira-kira sama.
```

- Simpan: `scripts/cut-item.py <art> public/assets/games/tangkap-buah.webp 320`, lalu
  tambah `pic: 'tangkap-buah',` di registry.
- Keranjangnya **tanpa gagang** karena lubang di dalam gagang jadi latar terkurung yang
  harus ditembus manual.

---

## GAME 3 (SD Kelas 3 & 4, Seni Rupa): "Bengkel Gerabah"

### Prompt A: untuk Claude Code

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
- `src/engine/core/pottery.ts` = SATU sumber: bentuk = array jari-jari
  `r[0..31]` dari dasar ke bibir; `press()`, `smooth()`, `similarity()`,
  bentuk contoh (`POT_SHAPES`), batas `R_MIN`/`R_MAX`, `POTTERY_LINES`. Murni
  tanpa DOM. Dipakai template, config, pemeriksa CI, `extract-narration.mjs`.
- `src/engine/ui/PotArt.ts`: menggambar pot ke `<canvas>` (juga dipakai rak).
- `src/engine/templates/Pottery.tsx` + `src/engine/ui/pottery.css`.

### Langkah (`PotteryStep`)
1. `bentuk`: jari menyentuh dinding tanah liat. Tinggi jari menentukan cincin
   mana, jaraknya dari sumbu menentukan jari-jari tujuan. Dinding MENDATANGI jari
   perlahan (±8% selisih per frame 60 fps, dihitung dari selisih waktu) dengan
   pengaruh lonceng ±4 cincin ke atas dan bawah, lalu dihaluskan, jadi hasilnya
   selalu mulus dan tak bisa bergerigi. Sentuh sisi kiri atau kanan sama saja.
   Dua tombol besar: "Lebih tinggi" dan "Lebih pendek" (dua–tiga tingkat), dan
   ↩️ "Ulang dari gumpalan".
   - `bebas`: tombol "✓ Sudah" selalu aktif.
   - `contoh`: siluet samar putus-putus di belakang tanah liat. Begitu mirip
     (longgar), siluetnya berkilau. "✓ Sudah" ditekan saat masih jauh = kalimat
     "Sedikit lagi, ikuti garisnya ya!"; ditekan SEKALI LAGI = diterima apa
     adanya. Tak boleh ada anak yang tertahan.
2. `warna`: pilih satu dari LIMA warna glasir (per level) lalu tempelkan jari di pot; karena
   potnya berputar, warnanya melingkar jadi pita. Boleh banyak warna, boleh
   ditimpa. Ada tombol "Warnai semua".
3. `motif`: pilih satu dari LIMA cap motif (garis, titik, gelombang, tumpal,
   daun) lalu ketuk tinggi yang diinginkan; motif melingkari pot. Paling banyak tiga pita.
4. `bakar`: seret pot ke tungku SVG engine (atau ketuk). Pintu menutup, cahaya
   jingga ±2 detik, pintu terbuka, potnya kini mengilap. Selalu berhasil, tak
   pernah retak.
5. `rak`: pot baru naik ke rak bersama pot dari level sebelumnya.

### Cara menggambarnya
- Canvas 2D (`devicePixelRatio` dibatasi 2): siluet dari `r[]` dengan kurva
  halus, bayangan silinder = gradasi mendatar, bibir pot = elips. Tanpa WebGL
  dan tanpa library.
- Putaran TERLIHAT: guratan jari tipis di tanah liat, dan motif yang bergeser
  di silinder: pada sudut θ, `x = r·sin θ`, lebarnya dikali `cos θ`, hanya yang
  menghadap depan yang digambar.
- Satu loop rAF. Pointer event hanya mencatat posisi; JANGAN `setState` per
  gerakan. Nolkan id rAF di cleanup. Roda berhenti dan loop mati saat tab
  disembunyikan.
- Putarannya tenang (±0,6 putaran per detik). `prefers-reduced-motion`: guratan
  diam, bentuknya tetap mengikuti jari.
- Bunyi: dengung roda SANGAT pelan (boleh dilewatkan kalau mengganggu narasi)
  dan bunyi "ting" gelas (`playTone` jenis `gelas` di
  `src/engine/audio/tones.ts`) saat pot selesai dibakar.
- Warna glasir dari `PAINT_HEX` (`src/engine/core/paint.ts`): merah, kuning,
  biru, hijau, putih, cokelat, biru muda. TANPA ungu, dan kuning–oranye tak
  bersamaan. Tanah liat mentah cokelat kemerahan, sesudah dibakar jingga bata.
- Karya sesi disimpan di memori modul saja (bukan localStorage, bukan
  Firestore), supaya tak ada data baru yang harus disebut di halaman Privasi.
  Kalau sesi dilanjutkan sesudah halaman dimuat ulang, rak diisi pot contoh.

## Isi: 7 slot × 5 varian, urutan tetap, tanpa `sessionLevels`
l1 bentuk bebas · l2 bentuk contoh mudah (mangkuk, gelas, piring dalam, pot
bunga, cobek) + warna · l3 bentuk contoh (vas, gentong, guci, tempayan, botol)
+ warna · l4 bebas + motif · l5 contoh + warna + motif · l6 contoh + warna +
motif + bakar · l7 KARYA PAMERAN: bebas, semua langkah, lalu rak lengkap.
- Hanya benda yang bulat diputar. JANGAN kendi bercerat, cangkir bergagang, atau
  celengan hewan: tak bisa dibuat di roda dan bentuknya jadi salah.
- Pemesan di l2–l6 = hewan berseni dengan gelembung gambar ("Beruang butuh
  mangkuk!"), sekadar alasan membuat. Jangan anjing, jangan emoji hewan.
- Selipan satu kalimat sesudah jadi, paling banyak satu per slot, dibacakan: "Gerabah dibuat
  dari tanah liat.", "Tanah liat dibakar supaya kuat.", "Kasongan di Yogyakarta
  terkenal dengan gerabahnya.", "Banyumulek di Lombok juga membuat gerabah.",
  "Plered di Purwakarta terkenal dengan gerabahnya.". Hanya fakta yang sudah
  pasti; ragu = jangan ditulis.
- Narasi sedikit dan dipakai ulang: "Tekan tanah liatnya, bentuk sesukamu!",
  "Ikuti garisnya, jadikan mangkuk!", "Pilih warnanya, lalu tempelkan jarimu!",
  "Sekarang beri motif!", "Masukkan ke tungku!". Total ±25 baris.
- Proyek sesi: `project: { title: 'Rak Gerabah' }`, stempel emoji
  (🏺 🥣 🪴 🖌️ 🎨 🔥 ⭐).

## Pemeriksa CI: `scripts/check-pottery-levels.mjs` (tambahkan ke `ci.yml`)
Semua varian: tiap bentuk contoh ada di dalam `R_MIN`–`R_MAX` dan cukup landai
untuk dicapai `press()`; simulasi jari yang menyusuri siluet dari gumpalan awal
mencapai `similarity` yang diterima dalam ≤ 25 detik; 500 tekanan acak tak
pernah menghasilkan NaN, jari-jari di luar batas, atau lompatan antar cincin
yang bergerigi; langkahnya urut (bentuk → warna → motif → bakar → rak); warna
tanpa ungu; tombol utama ≥ 64 px dan contoh warna/cap ≥ 50 px di HP 320×568
(lima sebaris; enam × 64 px memang tak muat di layar 320 px).

## Daftar & tampilan
Registry grup `sd2`, `subject: 'seni-rupa'` (sesudah Studio Kolase), emoji
cadangan 🏺, tanpa `draft`. Tambahkan "gerabah" ke deskripsi Seni Rupa `sd2` di
`src/data/subjects.ts`. Latar `Scene` `rumah`. Pot sebesar mungkin; palet dan
cap SATU baris di bawahnya. HP dimiringkan: pot di kiri, kalimat + palet di
kanan. `touch-action: none` di panggung.

## Narasi
`npm run narasi`, lalu bandingkan `scripts/narration-lines.json` sebelum dan
sesudah. Kalau semua baris baru scope `bengkel-gerabah` dan nol baris lama pindah
scope: tambah entri paling atas di `.github/render-request.txt` (nomor render
berikutnya) dengan `only: bengkel-gerabah` di AWAL barisnya sendiri. Kalau ada baris
yang naik ke `shared`, render TANPA `only:`. Narasi tanpa digit, kalimat
≤ ±70 karakter. Kata yang ragu lafal "e"-nya JANGAN didaftarkan
di `scripts/pronounce.mjs`.

## Uji (WAJIB sebelum lapor selesai)
`npm ci` dulu (node_modules kosong saat sesi mulai). typecheck, build, semua
`scripts/check-*.mjs`. Headless Chromium (Playwright global sudah ada, JANGAN
`playwright install`) di dev server mode buka, dengan seret mouse sungguhan:
semua varian di 320×568 & 360×640, satu varian per slot di 740×360 &
820×1180, sampai layar "Selamat!". Penjaga pertama tiap ukuran: `innerWidth`
= yang diminta dan `#root` punya anak. Nol scroll tegak/mendatar di layar
permainan, nol gambar gagal (`naturalWidth` > 0), nol error console, target
sentuh ≥ 64 px (contoh warna & cap ≥ 50 px).
Tambahan game ini: bentuk pot dengan seret sungguhan mengikuti siluet, dan sekali
dengan coretan liar (hasilnya tetap mulus); "✓ Sudah" dua kali saat belum
mirip harus lolos; motif dan warna tak keluar dari badan pot; HP diputar di
tengah langkah `bentuk` tidak menghilangkan karya. Ukur waktu frame dengan CPU
throttle 4× (target median ≤ 20 ms). Lihat tangkapan layar SEMUA bentuk contoh:
mangkuk harus terbaca mangkuk, guci terbaca guci.
LIHAT hasilnya lewat tangkapan layar, jangan percaya kodenya saja. Jangan
mengedit `src/` selagi uji jalan (HMR me-reset game di tengah uji).

## Penutup
- Daftarkan template baru di `TemplateId`/`LevelDataMap` (`types.ts`),
  `TEMPLATES` (`GameShell.tsx`), dan daftar "Engine & Template Game" di
  `CLAUDE.md`. Field baru yang berisi id item → `ID_FIELDS` di
  `scripts/check-item-ids.mjs`. Tombol/kartu baru → `POP_SELECTOR` di
  `juice.ts` (kecuali elemen yang digerakkan rAF).
- Tulis entri di `CLAUDE.md` "Status Pengerjaan" (keputusan, template,
  jebakan yang kena, angka uji, "BELUM diuji di HP asli").
- Commit kecil, merge ke `main`, jalankan Actions "Deploy development"
  (`ref: main`, `nama: main`), lalu kirim link
  https://2013tib-droid.github.io/Game-Edukasi-Anak/development/main/ ke saya.
- JANGAN "Deploy web". JANGAN menambah pengumuman lonceng. JANGAN memasukkan
  game ini ke `FREE_GAME_IDS`.
```

### Prompt B: ikon untuk Gemini

```
Buatkan: satu vas tanah liat gemuk warna jingga bata berwajah imut (mata bulat
berkilau, pipi merona, senyum kecil) yang sedang dibentuk di atas roda putar
bundar warna krem. Leher vasnya dihiasi satu pita motif segitiga kecil warna
biru muda dan satu pita garis kuning. Dua garis lengkung kecil warna krem di
samping roda menandakan rodanya berputar. Tanpa tangan, tanpa orang, tanpa bunga
di dalam vas, tanpa gagang.

Gaya kartun kawaii yang imut, ilustrasi datar bergaya stiker, warna pastel cerah
(peach, mint, biru muda, kuning krem), TANPA warna ungu, garis luar cokelat tebal
yang lembut. Format persegi 1:1. Latar putih polos rata, tanpa pemandangan, tanpa
ruangan, tanpa meja, tanpa blur. Tanpa bingkai, tanpa sudut membulat di tepi gambar.
Tanpa bayangan di lantai, tanpa pantulan, tanpa glitter. JANGAN menuliskan kata,
huruf, angka, label, judul, atau watermark apa pun. Bukan foto. Tinggi dan lebar
gambarnya kira-kira sama.
```

- Simpan: `scripts/cut-item.py <art> public/assets/games/bengkel-gerabah.webp 320`,
  lalu tambah `pic: 'bengkel-gerabah',` di registry.
- Vasnya **tanpa gagang** (lubang gagang = latar terkurung) dan **tanpa tangan** (tangan
  buatan AI sering salah jumlah jari).

---

## Sesudah ikon digambar

Tempel hasil potongnya di atas warna mencolok dulu (biru tua, lalu krem): cacat potong
tidak kelihatan di atas putih. Aturan lengkapnya di `docs/prompt-ikon-game.md`.
