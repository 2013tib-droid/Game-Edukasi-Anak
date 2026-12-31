# Prompt Ikon Kartu Game

Sasaran: `GameMeta.pic` di `src/games/registry.ts` → file `public/assets/games/<id>.webp`.
Ikon ini dipakai DUA tempat sekaligus (kartu portal + layar intro), jadi satu file cukup.

## Status (2026-09-03) — SELESAI

**Ke-19 game sudah bergambar; tak ada lagi ikon emoji.** Terakhir masuk: `rute-kendaraan`
(jalan berkelok S + rambu berwajah imut), game SD baru yang sengaja dibuat "Jalan
Kendaraan tapi lebih sulit" — ikonnya sengaja BUKAN mobil, supaya tak tertukar dengan
ikon Jalan Kendaraan (mobil merah) walau judulnya mirip. Sebelum itu: `pola-pintar`
(ulat berbuku-buku), game SD yang ditambahkan belakangan (`77b9ca6`) sesudah batch ikon
lainnya selesai.

Jumlahnya 18, bukan 19, karena Cerita Nusantara dilebur ke Cerita Anak menjadi satu game
**"Baca Cerita"** (`d526672`).

`emoji` di registry tetap diisi semua — itu cadangan kalau file gagal dimuat, bukan sisa
yang boleh dibersihkan.

**`public/assets/games/cerita-nusantara.webp` kini YATIM** akibat peleburan itu — tak
dirujuk `pic` mana pun. Jangan buru-buru dihapus: ikon itu buku tertutup bermotif batik
**tanpa tulisan**, sedangkan ikon `cerita-kancil` yang masih terpakai justru bermasalah
(sampulnya bertulisan Inggris "My Story Adventures"). Memindahnya ke `cerita-kancil.webp`
menyelesaikan dua hal sekaligus tanpa menggambar apa pun. Baris prompt untuk menggambar
ikon baru tetap ada di `prompt-ikon-cerita-anak.md` kalau pemilik lebih suka gambar segar.

`emoji` di registry tetap diisi semua — itu cadangan kalau file gagal dimuat, bukan sisa yang
boleh dibersihkan.

`jam-pintar` tidak lagi memakai `iconClock` — barisnya dihapus dari registry karena ia menang
atas `pic`. Syaratnya tetap dipenuhi (muka jam berangka 1–12 lengkap & urut). Jam di dalam
SOAL tetap `Clock.tsx` dan tidak tersentuh.

Dokumen ini tetap berguna kalau nanti ada game baru atau ikon lama diganti — blok gaya, ekor
prompt, dan lima pelajarannya berlaku untuk ikon mana pun.

---

## DUA PELAJARAN DARI PERCOBAAN PERTAMA (2026-09-02) — jangan diulang

Percobaan pertama `pasang-kata` menghasilkan gambar yang **karakternya sudah benar**
(kawaii, peach & mint, outline coklat lembut, mata berkilau, pipi merona) tapi gagal di
tujuh hal sekaligus: ada tulisan **"Kiri"** dan **"Kanan"** di badan puzzle, latar kamar
tidur blur berbokeh, ada bingkai kartu, rasio 16:9, ada bayangan lantai, bintangnya ~10,
dan kilau glitter ala foto.

1. **Kata penunjuk LETAK ikut tertulis di gambar.** Baris promptnya menyebut "keping kiri
   warna peach dan keping kanan warna mint" — dan Gemini menuliskan "Kiri"/"Kanan" di
   badan puzzle-nya. Padahal sisi mana yang peach tidak penting sama sekali.
   **Aturan: jangan pernah menyebut kiri/kanan/atas/bawah kalau tidak benar-benar perlu.**
   Kalau terpaksa perlu, tulis "di sisi yang satu … di sisi lainnya".
2. **Blok gaya di awal chat TIDAK bertahan.** Gaya visualnya diikuti, tapi aturan teknis
   (latar, rasio, bingkai, bayangan) dilupakan mulai gambar pertama.
   **Aturan: tempel EKOR PROMPT di bawah ini pada SETIAP pesan**, jangan mengandalkan
   blok gaya awal saja.

Risiko turunannya: **objek yang biasanya bertuliskan sesuatu di dunia nyata akan diberi
tulisan** — sampul buku dapat judul, balon ucapan dapat kalimat, papan dapat label. Objek
seperti itu wajib diberi "polos, tanpa judul, tanpa tulisan" di baris promptnya sendiri.

## PELAJARAN KETIGA (percobaan kedua, 2026-09-02)

Percobaan kedua lolos semua aturan di atas — nol tulisan liar, latar putih, persegi, tanpa
bingkai. `pasang-kata` langsung terpakai. Tapi `hitung-hebat` gagal karena hal baru:

3. **WAJAH DAN ANGKA/HURUF TIDAK BOLEH BERBAGI PERMUKAAN YANG SAMA.** Mata, pipi, dan senyum
   balok digambar tepat menimpa angka 3, jadi angkanya pudar dan setengah terhapus. Di kartu
   portal balok itu cuma setinggi ±24px — angkanya terbaca sebagai noda. Padahal angka itu
   INTI ikonnya. **Aturan: kalau objeknya membawa angka/huruf yang harus terbaca, sebutkan
   posisi angka dan posisi wajah secara terpisah, dan tegaskan keduanya tidak menimpa.**
   Jam Pintar aman dari ini (angka melingkar di pinggir, wajah di tengah), tapi apa pun yang
   berupa balok/kartu/papan berangka wajib diberi kalimat pemisah itu.

## PELAJARAN KEEMPAT & KELIMA (batch terakhir, 2026-09-02)

Batch terakhir (jam, pulpen, dua lingkaran, papan target) lolos semua aturan gaya, tapi dua
hal baru muncul di tahap POTONG dan tahap PASANG — bukan di tahap prompt:

4. **Latar putih yang TERKURUNG artwork tetap buram.** Lubang huruf "a" di ikon Tulis Huruf
   tidak terjangkau flood-fill dari tepi, jadi di atas latar berwarna tampak sebagai
   gumpalan putih, bukan huruf. Ini jebakan yang memang sudah tertulis di kepala
   `cut-item.py` (dan sengaja begitu — garis putih di sayap jalak harus selamat).
   **Aturan: sesudah memotong, SELALU tempel hasilnya di atas latar berwarna dan lihat.**
   Lubang yang perlu ditembus dikerjakan manual per gambar, jangan diotomatiskan.
   Objek yang rawan: huruf berlubang (a, e, o, d, p), angka 0/6/8/9, gembok, cincin.

5. **Ikon jangan lebih lebar dari rasio ±1,5.** `GameIcon` mengukur lewat TINGGI
   (`width: auto`), dan kotak isi kartu portal cuma **±116px** di HP 360px. Pasangan Pintar
   rasionya 2,08 → dirender 150px dan meluber keluar kartunya. Rekor lama cuma 1,50
   (`kartu-kembar`, 108px) — jadi selama ini pas-pasan aman tanpa ada yang sadar.
   Sekarang `GameIcon` punya `maxWidth: 100%` sebagai pengaman, tapi ikon yang kena
   pengaman itu dirender lebih pendek dari 72px. **Lebih baik dicegah di prompt: minta
   objeknya berdekatan/menumpuk, jangan berjajar melebar.**

### Yang TIDAK perlu dikhawatirkan (sudah diukur, jangan "diperbaiki")

- **Rasio menjulang itu aman.** Sempat dikira susunan tiga balok bertumpuk bermasalah karena
  `GameIcon` mengukur lewat TINGGI (`width: auto`). Terukur rasio isinya 0,71 — masih di dalam
  rentang ikon yang sudah ada (0,54 `tulis-angka` sampai 1,50 `kartu-kembar`). Tak perlu
  memaksa komposisi jadi melebar.
- **Garis putih tipis mengelilingi objek** (khas stiker die-cut) tidak jadi masalah: warnanya
  putih dan menyatu dengan latar, jadi ikut terbuang flood-fill sampai mentok ke outline
  coklatnya.

---

## BLOK GAYA (tempel sekali di awal chat Gemini)

> Kamu akan membantuku membuat ikon untuk game edukasi anak usia 4–8 tahun.
> Semua ikon HARUS mengikuti aturan gaya yang sama persis:
>
> - Gaya kartun **kawaii** yang imut dan ramah anak, sticker style, ilustrasi datar.
> - Warna **PASTEL lembut** (peach, mint, biru muda, kuning krem, ungu muda),
>   shading halus, tanpa gradasi metalik, tanpa tekstur realistis.
> - Outline **tebal tapi lembut berwarna coklat/krem tua** — bukan hitam pekat.
> - Objek utamanya **berwajah imut**: mata besar berkilau, pipi merona, senyum kecil.
> - **Latar putih polos**, tanpa bayangan di lantai, tanpa bingkai, tanpa pola.
> - **Hanya SATU objek utama** di tengah. Hiasan kecil (bintang, percikan) boleh,
>   tapi jangan ramai.
> - **Tanpa teks, tanpa tulisan, tanpa watermark.** Pengecualian hanya kalau
>   huruf/angka itu memang BENTUK objeknya.
> - Format **persegi (1:1)**, resolusi tinggi.

## EKOR PROMPT (WAJIB ditempel di TIAP pesan, sesudah baris objeknya)

> Aturan wajib: format persegi 1:1. Latar putih polos rata, tanpa pemandangan, tanpa
> ruangan, tanpa meja, tanpa blur latar, tanpa bokeh. Tanpa bingkai, tanpa border, tanpa
> sudut membulat di tepi gambar. Tanpa bayangan di lantai, tanpa pantulan, tanpa glitter.
> JANGAN menuliskan kata, huruf, angka, label, judul, atau watermark apa pun di dalam
> gambar. Ilustrasi datar bergaya stiker, bukan foto.

## Baris prompt (kirim SATU per pesan, selalu + EKOR PROMPT)

| id file | Baris prompt |
|---|---|
| `pasang-kata` | Buatkan: dua keping puzzle besar yang saling menyatu, satu keping warna peach dan satunya warna hijau mint, keduanya berwajah imut, dengan tiga bintang kecil pastel di sekitarnya. |
| `hitung-hebat` | Buatkan: tiga balok mainan bertumpuk — balok berangka 1 warna biru muda, balok berangka 2 warna kuning krem, balok berangka 3 warna hijau mint. Angka besar tercetak jelas dan utuh di tengah permukaan tiap balok. Hanya balok paling bawah yang berwajah imut, dan wajahnya digambar KECIL di bagian bawah permukaan balok, di bawah angkanya — wajah dan angka tidak boleh saling menimpa. Tambahkan tiga bintang kecil pastel di sekitarnya. Angka 1, 2, dan 3 harus jelas terbaca; selain ketiga angka itu tidak boleh ada tulisan apa pun. |
| `suku-kata` | Buatkan: satu balon ucapan besar warna biru muda berwajah imut. Bagian dalam balonnya POLOS tanpa kalimat, hanya berisi tiga bulatan kecil berjajar warna peach, kuning, dan mint. Tambahkan tiga bintang kecil pastel di sekitarnya. |
| `ejaan-jitu` | Buatkan: satu papan target bundar pastel berlapis lingkaran merah muda, krem, dan mint, berwajah imut, dengan satu anak panah menancap tepat di titik tengahnya, dikelilingi lima huruf kapital pastel yang beterbangan. Huruf-huruf itu berdiri sendiri-sendiri dan tidak boleh merangkai kata. |
| `pasangan-pintar` | Buatkan: dua lingkaran pastel besar yang dihubungkan satu garis lengkung bertitik-titik — satu lingkaran warna peach berisi gambar bintang kuning, satu lingkaran warna hijau mint berisi gambar hati merah muda — kedua lingkaran berwajah imut. |
| `tulis-huruf` | Buatkan: satu pulpen bertutup warna biru muda berwajah imut dalam posisi miring, sedang menuliskan satu garis tinta biru melengkung yang membentuk huruf a kecil di bawahnya. Selain huruf a itu tidak boleh ada tulisan lain. |
| `cerita-nusantara` | Buatkan: satu buku tertutup bersampul hijau tosca berwajah imut, dengan pita pembatas merah muda menjuntai dari bawahnya dan satu bintang kuning kecil melayang di atasnya. Sampulnya berhias motif batik sederhana warna krem, POLOS tanpa judul dan tanpa tulisan apa pun. |
| `jam-pintar` (opsional) | Buatkan: satu jam dinding bulat pastel berwajah imut, dengan angka 1 sampai 12 tertulis jelas dan urut mengelilingi muka jam, jarum pendek biru tua menunjuk angka 10 dan jarum panjang merah menunjuk angka 2. Selain angka jam itu tidak boleh ada tulisan lain. |
| `pola-pintar` | Buatkan: satu ulat kecil yang lucu dan gemuk, badannya melengkung membentuk busur seperti sedang merayap. Ruas badannya berselang-seling mengikuti pola: hijau mint, kuning krem, hijau mint, kuning krem — lalu satu ruas terakhir KOSONG bergaris putus-putus, seolah ruas itu belum terpasang. Kepalanya hijau mint berwajah imut dengan dua antena kecil melengkung. Tinggi dan lebar ulatnya kira-kira sama. |
| `rute-kendaraan` | Buatkan: satu jalan raya berkelok membentuk huruf S dari atas ke bawah, aspal abu-abu dengan garis putus-putus putih di tengah dan pinggir jalan berwarna oranye lembut, dengan satu rambu penunjuk arah berbentuk bulat warna hijau mint menempel di ujung atas jalan. Rambunya berwajah imut — mata besar berkilau, pipi merona, senyum kecil. Tambahkan dua bintang kecil pastel melayang di sekitarnya. |
| `tangga-membaca` | Buatkan: satu tangga kayu mainan pendek warna kuning krem dengan TIGA anak tangga, berdiri tegak sedikit miring. Di tiap anak tangga menempel satu ubin huruf kecil pastel: huruf a di anak tangga bawah (peach), huruf i di tengah (hijau mint), huruf u di atas (biru muda). Di puncak tangga duduk satu bintang kuning kecil berwajah imut — mata besar berkilau, pipi merona, senyum kecil. Hanya bintang itu yang berwajah; tangga dan ubin hurufnya polos tanpa wajah. Selain huruf a, i, dan u itu tidak boleh ada tulisan apa pun. Tangganya gemuk dan pendek, tinggi gambarnya paling banyak satu setengah kali lebarnya. |

### Kalau hasilnya masih melenceng

Balas di chat yang sama dengan menyebut kesalahannya, jangan mengulang seluruh prompt:

> Ulangi gambar yang sama, pertahankan karakter dan warnanya, tapi perbaiki: ganti
> latarnya jadi PUTIH POLOS rata tanpa ruangan dan tanpa blur, hapus semua tulisan,
> hapus bingkainya, hapus bayangan di lantai, dan buat formatnya persegi 1:1.

### Catatan per ikon
- **`cerita-nusantara` wajib buku TERTUTUP bermotif batik** — buku terbuka ungu sudah
  dipakai `cerita-kancil`, dua ikon buku yang mirip akan membingungkan. Sampul buku itu
  magnet tulisan; jangan hapus bagian "POLOS tanpa judul" dari baris promptnya.
- **`tulis-huruf` wajib pulpen biru** — pensil kayu kuning sudah dipakai `tulis-angka` (TK).
  Perbedaannya ditulis sebagai ciri POSITIF ("pulpen bertutup warna biru muda"), bukan
  sebagai larangan "bukan pensil": kata benda di dalam larangan sering justru ikut digambar.
- **`pasang-kata` (puzzle) vs `pasangan-pintar` (dua lingkaran terhubung)** sengaja dibedakan
  bentuknya; keduanya game "menjodohkan", jangan sampai ikonnya sama-sama puzzle.
- **`hitung-hebat` bukan tanda tambah** — tanda tambah sudah jadi ikon `tambah-tangkas`.
- **`suku-kata`**: balon ucapan itu magnet kalimat. Tiga bulatan di dalamnya = tiga suku kata.
- **`jam-pintar` opsional & berisiko**: mengganti ikonnya berarti melepas `iconClock`
  (muka jam SVG yang angkanya dijamin benar). Gambar AI sering salah menulis angka jam —
  kalau 1–12 tidak lengkap dan urut, JANGAN dipakai, biarkan SVG-nya.
- **`pola-pintar` = ulat berbuku-buku. Konsepnya sudah DUA KALI ditolak — baca dulu
  sebelum mengusulkan yang lain.**
  - **Deret mendatar terlarang.** Itu bahasa gambar paling jelas untuk "lanjutkan polanya",
    tapi empat ubin berjajar rasionya ±3 — jauh melewati batas ±1,5 (Pelajaran Kelima),
    jadi ikonnya mengecil sendiri kena pengaman `maxWidth` dan kalah menonjol dari
    tetangganya. Apa pun konsepnya, deretnya harus MELENGKUNG supaya tinggi ≈ lebar.
  - **Usulan 1: empat ubin dalam grid 2×2 — ditolak, "kaku".** Grid itu bahasa gambar
    spreadsheet, bukan mainan anak.
  - **Usulan 2: untaian manik-manik melengkung — ditolak, "lebih ke cewe".** Manik memang
    alat latihan pola yang klasik, tapi gambarnya terbaca sebagai KALUNG. Ikon game harus
    netral: yang main anak laki-laki maupun perempuan, dan kartu ini duduk di daftar yang
    sama dengan mobil, jam, dan papan target.
  - **Yang dipakai: ulat.** Netral, jelas mainan anak, dan sinyal polanya justru paling
    kuat — BADANNYA SENDIRI yang jadi deretnya, bukan hiasan yang ditempel pada objek lain.
    Badan yang merayap melengkung otomatis memenuhi syarat rasio.
  - Bedakan dari `pasangan-pintar` (DUA lingkaran besar dihubungkan garis putus-putus): di
    sini garis putus-putusnya cuma di SATU ruas badan yang belum terpasang. Bedakan juga
    dari `labirin-warna` (palet cat kayu, kelompok TK).
  - Kalau ulat pun ditolak, alternatif berikutnya yang netral & melengkung: **layang-layang
    dengan ekor berpita berselang-seling** (satu pita kosong bergaris putus-putus). Sinyal
    polanya lebih lemah — polanya di ekor, bukan di badan utamanya — jadi ini cadangan.
- **`tangga-membaca` (2026-10-05) = tangga, BUKAN buku.** Buku sudah dipakai dua ikon cerita
  (`cerita-kancil`, `cerita-nusantara`), dan tangga adalah nama game-nya sendiri: naik satu
  anak tangga = buka satu tahap di peta. Tiga ubin **a · i · u** = suku kata terbuka, tahap
  pertama game ini. Wajahnya SENGAJA di bintang, bukan di tangga: wajah yang ditaruh di anak
  tangga akan menimpa ubin hurufnya (Pelajaran Ketiga). Tangga cenderung MENJULANG kurus —
  kalau hasilnya rasio < 0,5 (lebih kurus dari pensil `tulis-angka`), minta ulang "lebih
  gemuk dan pendek". Lubang di antara anak tangga itu latar TERKURUNG: wajib ditembus manual
  sesudah dipotong (Pelajaran Keempat).
- **`ejaan-jitu` alternatif** kalau papan target terasa terlalu "permainan panah":
  Buatkan: tiga balok huruf kayu pastel berdiri berjajar, balok tengah berwajah imut,
  dengan satu bintang kuning melayang di atasnya.

---

## Setelah gambarnya jadi

1. Beri nama file sesuai kolom `id` (mis. `pasang-kata.png`).
2. Potong latar + ekspor: `python scripts/cut-checkerboard.py <art> public/assets/games/<id>.webp 320`
   (`cut-item.py` kalau latarnya putih polos, bukan kotak-kotak palsu).
3. Tambah satu baris `pic: '<id>',` di entri game itu di `src/games/registry.ts`.
   `emoji` JANGAN dihapus — itu cadangan kalau file gagal dimuat.
4. Lihat dulu hasilnya di atas latar berwarna: bagian gambar yang terang paling rawan
   ikut terpotong flood-fill.

## Temuan sampingan
`public/assets/games/cerita-kancil.webp` **memuat tulisan bahasa Inggris** di dalam gambarnya
("My Story Adventures", "Every chapter is an adventure!"). Aplikasinya berbahasa Indonesia dan
aturan gaya melarang teks di dalam ikon — layak ikut diganti. Kalau dibuat ulang, pakai
EKOR PROMPT di atas supaya sampul & halamannya polos.

---

## Ikon SD Kelas 3 & 4 (`sd2`) — disusun 2026-09-30

Sebelas game (`docs/rencana-game-sd-kelas-3-4.md`). Empat sudah ada di registry dan
sekarang masih emoji: **Kali Kilat ✖️, Kebun Ilmu 🌱, Toko Kembalian 🏪, Ukur Yuk 📏**.
Tujuh sisanya masih rencana, jadi ikonnya boleh dibuat duluan — filenya menunggu gamenya.

Memasang `pic` di game `sd2` **tidak** merilis `sd2`: kelompoknya tetap `draft` dan
tersembunyi di produksi.

Pakai **BLOK GAYA** dan **EKOR PROMPT** yang sama di atas (tempel ekornya di TIAP pesan).
Tiap baris di bawah sudah memuat aturan yang lahir dari lima pelajaran di atas:
objek bertulisan wajib "polos", wajah dan angka tak berbagi permukaan, dan
komposisinya rapat supaya rasio ≤ 1,5.

### Yang sudah dipakai ikon lain — JANGAN diulang

Sebelas ikon baru ini duduk di portal yang sama dengan tetangga SD Kelas 1 & 2, dan orang
tua bisa memegang dua kelompok sekaligus. Bentuk yang sudah terpakai: singa · tenda huruf ·
palet cat · semangka · huruf A · **pensil kuning** · mobil merah · sepasang kartu · puzzle
dua keping · **balok berangka 1-2-3** · balon ucapan · papan target · dua lingkaran
terhubung · pulpen biru · **buku ungu** · **jam dinding** · ulat · jalan berkelok S.

Karena itu: Ukur Yuk **bukan penggaris/pensil** (dekat pensil kuning Tulis Angka),
Waktu Tepat **bukan jam dinding**, Istana Bilangan **bukan balok berangka**,
Detektif Bacaan **bukan buku**, dan hanya SATU dari dua "detektif" yang memegang
kaca pembesar.

### Baris prompt (SATU per pesan, selalu + EKOR PROMPT)

| id file | Status game | Baris prompt |
|---|---|---|
| `kali-kilat` | sudah ada | Buatkan: satu tanda kali besar berbentuk silang tebal dan empuk seperti bantal, warna ungu muda, dengan wajah imut di titik silangnya, ditemani satu petir kecil warna kuning krem di sampingnya dan dua bintang kecil pastel. Tanda silangnya berdiri miring seperti tanda kali di buku hitungan, bukan huruf. Selain bentuk tanda kali itu tidak boleh ada angka atau tulisan apa pun. |
| `kebun-ilmu` | sudah ada | Buatkan: satu pot tanah liat kecil warna peach berwajah imut, dari tanahnya tumbuh satu kecambah hijau mint dengan dua daun bulat, satu tetes air biru muda melayang di atas daunnya dan satu matahari kecil kuning krem di dekatnya. Tinggi dan lebar gambarnya kira-kira sama. |
| `toko-kembalian` | sudah ada | Buatkan: satu mesin kasir mainan warna hijau mint berwajah imut di badan depannya, laci bawahnya sedikit terbuka berisi beberapa koin emas bulat POLOS. Layar kecil di atas mesin kasirnya kosong berwarna biru muda. Koin dan layar tidak boleh bertuliskan angka, harga, atau lambang mata uang apa pun. |
| `ukur-yuk` | sudah ada | Buatkan: satu meteran gulung bundar warna kuning krem berwajah imut di badan bundarnya, pita meterannya yang oranye lembut keluar melengkung ke bawah seperti ekor. Pita itu hanya bergaris-garis skala pendek, TANPA angka. Tambahkan dua bintang kecil pastel. Pita jangan menjulur lurus panjang ke samping — biarkan melengkung dekat badannya supaya tinggi dan lebar gambarnya kira-kira sama. |
| `waktu-tepat` | rencana | Buatkan: satu stopwatch bundar warna biru muda dengan tombol kecil di atasnya, berwajah imut di tengah muka stopwatch-nya. Pinggiran mukanya hanya bergaris-garis kecil, TANPA angka. Satu jarum merah pendek. Dua garis gerak kecil di sisinya seperti sedang berdetak. |
| `istana-bilangan` | rencana | Buatkan: satu istana mungil warna krem dan ungu muda dengan tiga menara beratap lancip dan bendera kecil peach di puncak menara tengah, pintu gerbangnya berwajah imut. Dinding istana polos tanpa angka dan tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |
| `lompat-katak` | rencana | Buatkan: satu katak kecil hijau mint berwajah imut sedang melompat dari satu daun teratai ke daun teratai lain, dengan garis lengkung putus-putus menunjukkan lintasan lompatannya. Daun teratai polos tanpa angka. Kedua daun berdekatan supaya gambarnya tidak melebar. |
| `bagi-kue` | sudah ada (2026-10-08) | Buatkan: satu kue tart bulat warna merah muda dengan krim putih dan satu stroberi di atasnya, sudah terpotong jadi empat bagian SAMA BESAR dengan garis potong lurus dari tengah, satu potongnya sedikit bergeser keluar ke kanan bawah di atas piring kecil putih. Wajah imut digambar di sisi depan tart. Tanpa lilin, tanpa tulisan di atas kue, tanpa pisau. Tinggi dan lebar gambarnya kira-kira sama. |
| `detektif-data` | rencana | Buatkan: satu diagram batang mainan dengan tiga batang tegak berbeda tinggi — biru muda, kuning krem, hijau mint — berdiri di atas satu garis dasar. Batang paling tinggi berwajah imut dan memakai topi detektif coklat kecil. Batang-batang polos tanpa angka dan tanpa label. |
| `detektif-bacaan` | **TERPASANG 2026-10-16** | Buatkan: satu kaca pembesar bergagang peach berwajah imut di gagangnya, lensanya diarahkan ke selembar kertas krem bergaris-garis. Garis di kertas hanya garis abu-abu tipis, TIDAK boleh ada huruf atau kata. Tinggi dan lebar gambarnya kira-kira sama. |
| `susun-kalimat` | **TERPASANG 2026-10-16** | Buatkan: satu kereta mainan kecil yang menanjak miring — lokomotif warna biru muda berwajah imut di depan, diikuti dua gerbong pendek warna peach dan hijau mint, tiap gerbong mengangkut satu kartu putih bergaris KOSONG. Kartu tidak boleh berisi huruf atau kata. Keretanya menanjak diagonal, bukan berjajar mendatar panjang. |
| `sanggar-warna` | **TERPASANG 2026-12-31** | Buatkan: satu mangkuk cat bundar yang gemuk warna hijau mint berwajah imut di badan depannya, tiga tetes cat besar berbentuk tetesan air — satu merah pekat, satu kuning cerah, satu biru pekat — sedang jatuh ke dalam mangkuk, dan cat di dalam mangkuk berpusar warna oranye dan hijau. Tanpa warna ungu. Satu kuas kecil bergagang kayu bersandar di tepi mangkuk. Tanpa palet cat, tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |
| `sahabat-bumi` | **TERPASANG 2026-10-11** | Buatkan: satu tong sampah kecil yang gemuk dan pendek warna hijau mint berwajah imut di badan depannya, tutupnya sedikit terbuka. Dari celah tutupnya tumbuh satu tunas hijau dengan dua daun bulat, dan satu kulit pisang kuning kecil sedang jatuh masuk ke dalam tong dari atas. Satu tetes air biru muda dan dua bintang kecil pastel melayang di sampingnya. Tanpa panah daur ulang, tanpa bola bumi, tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |
| `lab-cahaya-bunyi` | **TERPASANG 2026-10-11** | Buatkan: satu senter genggam kecil yang gemuk warna biru muda dengan kepala lampu kuning krem, berwajah imut di badan senternya, berdiri miring menghadap ke kanan atas. Dari kepala lampunya memancar satu berkas cahaya kuning lembut berbentuk kerucut pendek yang melebar sedikit, dan di dalam berkas cahaya itu melayang dua not musik kecil warna peach dan ungu muda. Dua bintang kecil pastel di sekitarnya. Berkas cahayanya pendek dan miring ke atas, tidak menjulur panjang ke samping. Tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |
| `studio-kolase` | **TERPASANG 2026-12-31** | Buatkan: selembar kertas gambar persegi warna kuning krem yang tebal, di atasnya menempel kolase seekor ikan besar berwajah imut yang tersusun dari sobekan kertas warna biru, kuning, dan merah muda bertepi robek tidak rata. Satu sobekan kertas hijau menempel sebagai rumput laut dan satu botol lem kecil warna oranye bertutup biru berdiri di depan kertasnya. Tanpa warna ungu. Tanpa gunting, tanpa kuas, tanpa palet, tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |

### Catatan per ikon

- **Uang di `toko-kembalian` wajib koin POLOS.** Game-nya memakai foto uang SPECIMEN BI
  dan izin BI belum diurus; ikon yang menggambar uang kertas bernominal (atau lambang "Rp")
  menambah masalah yang sama. Koin emas bulat tanpa tulisan sudah cukup terbaca "uang".
- **Empat baris sengaja menyebut "TANPA angka"** (Ukur Yuk, Waktu Tepat, Istana Bilangan,
  Lompat Katak) walau gamenya soal bilangan: Gemini sering salah menulis angka di skala,
  dan skala penuh angka di kotak ±116 px cuma terbaca noda (Pelajaran Ketiga). Satu-satunya
  ikon yang boleh berangka tetap `hitung-hebat`.
- **Kali Kilat: tanda × harus terbaca TANDA KALI, bukan huruf X** — itu sebabnya ditulis
  "empuk seperti bantal" dan "miring seperti di buku hitungan". Kalau hasilnya tetap mirip
  huruf X, ganti petirnya jadi yang dominan (awan kecil berwajah imut menjatuhkan petir
  berbentuk ×).
- **Susun Kalimat & Lompat Katak rawan MELEBAR** (kereta dan dua daun cenderung berjajar
  mendatar). Kalau rasionya lewat ±1,5, minta ulang: "rapatkan, tinggi dan lebar kira-kira
  sama". Jangan dipasang sebelum diukur — ikon selebar itu meluber keluar kartu portal
  (Pelajaran Kelima).
- **Detektif Bacaan & Detektif Data sengaja beda benda**: kaca pembesar HANYA di Bacaan,
  topi detektif HANYA di Data. Dua kaca pembesar berdampingan di satu daftar akan
  tertukar.
- **Bagi Kue: empat potongnya WAJIB sama besar** (game ini justru memakai potongan TIDAK
  sama besar sebagai pengecoh "apakah ini seperempat?" — ikon yang potongannya miring
  mengajarkan kebalikannya). Tanpa pisau (benda tajam di kartu anak) dan tanpa Bu Beruang:
  beruang sudah jadi tokoh di dalam game lewat seni `bear`, dan kue lebih cepat terbaca
  "pecahan" di kotak ±116 px. Periksa celah putih di antara potongan yang bergeser — kalau
  terkurung, tembus manual sesudah `cut-item.py` (pelajaran ring kunci pas).
- **Katak = hewan, tapi di ikon boleh digambar bebas** (bukan seni `frog.webp`): aturan
  "hewan wajib seni WebP" berlaku untuk SOAL, tempat anak harus mengenali bentuknya.
  Ikon kartu sejak awal digambar Gemini (singa Hutan Hewan juga begitu).

- **Sanggar Warna: JANGAN palet cat** — palet sudah jadi ikon Labirin Warna (TK), dan
  orang tua yang memegang dua kelompok melihat keduanya. Mangkuk pencampur + tiga tetes
  primer justru inti game ini (merah + kuning = oranye di mangkuk). Tiga tetes WAJIB
  merah, kuning, biru yang pekat — kalau Gemini memberi tetes pastel, kuning & oranye di
  pusarannya tak terbedakan di kotak ±116 px (pelajaran Labirin Warna). Periksa lubang
  terkurung di antara gagang kuas & tepi mangkuk sesudah `cut-item.py`.

- **Studio Kolase: JANGAN gunting, kuas, atau palet.** Gunting = benda tajam di kartu
  anak; kuas & palet sudah milik Sanggar Warna dan Labirin Warna. Yang membuat ikon ini
  terbaca "kolase" adalah TEPI ROBEK sobekannya — kalau Gemini memberi potongan bertepi
  lurus rapi, itu terbaca mozaik/stiker; minta ulang "tepi sobekan kertasnya robek,
  bergerigi tidak rata".

- **Sahabat Bumi: BUKAN bola bumi lagi** (ganti 2026-10-11). Bola bumi terbaca persis
  emoji 🌍 yang sedang dipakai kartunya, jadi ikon baru tidak terasa "baru". Tong sampah
  hijau = warna tong organik yang dipakai di dalam game (standar Indonesia), kulit pisang
  = benda organik pertama yang dipilah anak. JANGAN pot/kecambah saja — itu ikon Kebun
  Ilmu; tunasnya di sini cuma hiasan di tutup tong. Tanpa panah daur ulang (lambang itu
  tidak dipakai di game). Periksa lubang terkurung di celah tutup tong sesudah
  `cut-item.py`.

- **Lab Cahaya & Bunyi: senter dengan not musik di dalam cahayanya** — satu benda untuk
  dua materi (cahaya + bunyi). Berkas cahaya rawan MELEBAR dan rawan jadi gradasi pucat
  yang ikut terbuang flood-fill: kalau sesudah dipotong kerucutnya hilang/berlubang,
  minta ulang "berkas cahayanya kuning krem PEKAT dengan outline coklat tipis". Kalau
  rasionya lewat ±1,5, minta "rapatkan, berkas cahayanya lebih pendek". Jangan wayang
  atau gelas: itu isi misi besar, dan di kotak ±116 px cuma terbaca noda.

- **Bingkai stiker putih Gemini meninggalkan garis bayangan ABU-ABU tipis** sesudah
  `cut-item.py` (kena di kedua ikon 2026-10-11, cuma terlihat di atas warna gelap). Dikupas
  dengan flood fill dari area transparan lewat piksel abu-abu terang (selisih RGB < 28,
  terang > 140) lalu serpih < 30 px dibuang. Kilau mata & sorot badan selamat karena
  terkurung warna. Tempel hasilnya di atas biru tua untuk memeriksa.

### Memasangnya

Sama dengan langkah "Setelah gambarnya jadi" di atas: `scripts/cut-item.py <art>
public/assets/games/<id>.webp 320` (latar putih polos) → tempel di atas latar berwarna
dan periksa lubang terkurung (roda kereta, gagang kaca pembesar, lubang pot) → tambah
`pic: '<id>',` di entri registry. Untuk tujuh game yang belum ada, simpan file-nya saja;
`pic` ditambahkan saat entri registry-nya dibuat.

## Ikon dua game coding (`code-quest`) — disusun 2026-10-12

Kode Kelinci (TK) & Misi Kode (SD Kelas 1 & 2) masih memakai emoji 🐰 / 🐢. Pakai BLOK
GAYA + EKOR PROMPT di atas, SATU baris per pesan. Tanpa warna ungu (pemilik tidak
suka ungu).

| id file | Baris prompt |
|---|---|
| `kode-kelinci` | Buatkan: tiga kartu mainan persegi yang membulat dan mengkilap, bertumpuk sedikit miring seperti kipas — satu kartu biru muda, satu hijau mint, satu oranye lembut. Tiap kartu bergambar satu panah putih tebal, dan ketiga panah itu menunjuk ke arah yang berbeda-beda. Di depan tumpukan kartu itu berdiri satu wortel kecil oranye berwajah imut — mata besar berkilau, pipi merona, senyum kecil. Wajahnya hanya di wortel, tidak di kartu. Tanpa kelinci, tanpa hewan lain, tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |
| `misi-kode` | Buatkan: satu papan permainan kecil berpetak tiga kali tiga, petaknya hijau mint dan hijau muda berselang-seling, dilihat sedikit dari atas. Di atas papan ada jejak titik-titik oranye yang berbelok sekali, dari satu pojok papan menuju pojok seberangnya, dan di ujung jejak itu duduk satu stroberi merah kecil berwajah imut — mata besar berkilau, pipi merona, senyum kecil. Di depan papan bersandar satu kartu kuning krem mengkilap bergambar panah melingkar putih tebal (lambang ulangi). Wajahnya hanya di stroberi. Tanpa kura-kura, tanpa hewan lain, tanpa angka, tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |

- **Tokohnya SENGAJA tidak digambar.** Kelinci & kura-kura sudah punya seni di
  `public/assets/items/` dan dipakai di dalam game; ikon yang memuat hewan yang sama
  cuma terbaca "game kelinci", bukan "game coding". Yang membuat ikon ini terbaca coding
  adalah KARTU PANAH — bentuk yang sama dengan kartu di layar game.
- Panah di kartu WAJIB putih tebal di atas warna pekat; panah tipis jadi garis halus di
  kotak ±116 px. Warna kartunya mengikuti warna kartu di game (atas biru, kanan hijau,
  bawah oranye, ulangi kuning).
- **Revisi 2026-10-13:** kata "ke atas/ke kanan/ke bawah" dan "pojok kiri bawah/kanan
  atas" DICABUT dari baris prompt (pelajaran 1 — Gemini menuliskannya di gambar), dan
  kartunya dibuat mengkilap mengikuti tombol baru di layar game. Warna "ungu muda" di
  BLOK GAYA abaikan untuk dua ikon ini.
- Pasang seperti biasa: `scripts/cut-item.py <art> public/assets/games/<id>.webp 320`,
  periksa lubang terkurung di lingkaran panah ulangi, lalu tambah `pic: '<id>',` di
  entri registry-nya.

## Ikon dua game petak warna (`color-path`) — disusun ulang 2026-10-16

Judulnya diganti pemilik di hari yang sama: **"Petak Ajaib" → "Cari Jagung"** (TK,
id tetap `petak-ajaib`) dan **"Kode Warna" → "Panah Warna"** (SD Kelas 1 & 2, id tetap
`kode-warna`). Nama berkas ikon tetap mengikuti ID, bukan judul. **Keduanya SUDAH TERPASANG
(2026-10-16, percobaan pertama, dipotong `cut-item.py` 320 px, nol lubang perlu ditembus).** Pakai BLOK GAYA + EKOR PROMPT di atas, SATU baris per pesan. Tanpa warna ungu
(abaikan "ungu muda" di BLOK GAYA).

| id file | Baris prompt |
|---|---|
| `petak-ajaib` | Buatkan: satu tongkol jagung kuning berkulit daun hijau, berwajah imut — mata besar berkilau, pipi merona, senyum lebar — berdiri di atas satu ubin persegi tebal berwarna merah muda pastel. Di permukaan ubin ada satu panah putih tebal yang menunjuk ke depan. Di sebelahnya satu ubin kecil biru muda dengan panah putih tebal yang menunjuk ke arah lain. Tanpa hewan, tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |
| `kode-warna` | Buatkan: empat ubin persegi tebal yang tersusun berkelok seperti jalan pendek, warnanya merah, kuning, biru muda, dan hijau mint. Tiap ubin bergambar satu panah putih tebal, dan panah-panahnya saling menyambung membentuk jalan berbelok. Di ujung jalan itu satu gelas susu putih berwajah imut — mata besar berkilau, pipi merona, senyum kecil. Tanpa hewan, tanpa rambu, tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |

- **TK = jagungnya yang jadi tokoh** (tujuan di game, dan nama gamenya), ditopang
  ubin berpanah supaya tetap terbaca "petak warna". Sengaja TANPA ayam: kartu hewan
  sudah dipakai banyak game lain, dan ayam di kartu terbaca seperti game hewan.
- **SD = jalan ubin berpanah empat warna** — itu inti "Panah Warna". **"Tanpa rambu"
  wajib**: ikon Rute Kendaraan (kelompok yang sama) sudah rambu berwajah.
- Panah tidak disebut arahnya (pelajaran 1 — kata arah ikut tertulis di gambar).
- Pasang seperti biasa: `scripts/cut-item.py <art> public/assets/games/<id>.webp 320`,
  periksa lubang terkurung di antara ubin, lalu tambah `pic: '<id>',` di entri
  registry-nya.

## Ikon tiga game cari perbedaan (`spot-diff`) — 2026-11-01

`cari-beda` (Playgroup & TK), `teliti-gambar` (SD Kelas 1 & 2), `mata-jeli` (SD Kelas
3 & 4) belum punya seni (masih 👀 / 🖼️ / 🧐). Pakai BLOK GAYA + EKOR PROMPT di atas,
SATU baris per pesan. **Tanpa warna ungu** (abaikan "ungu muda" di BLOK GAYA).

| id file | Baris prompt |
|---|---|
| `cari-beda` | Buatkan: dua cupcake kembar berdiri bersebelahan, krim merah muda pastel dan kertas cupcake mint, keduanya berwajah imut — mata besar berkilau, pipi merona, senyum kecil. Keduanya persis sama, kecuali satu cupcake punya buah ceri merah di puncaknya dan cupcake lainnya tidak. Ceri itu dilingkari cincin hijau tebal. Tanpa hewan, tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |
| `teliti-gambar` | Buatkan: dua kartu gambar kecil yang persis sama, sedikit bertumpuk dan miring, masing-masing berisi pemandangan sederhana: bukit hijau, satu pohon, dan langit biru muda. Satu kartu punya matahari kuning di langitnya, kartu lainnya tidak. Di depan kedua kartu berdiri satu pensil kuning berwajah imut — mata besar berkilau, pipi merona, senyum kecil. Wajahnya hanya di pensil, tidak di kartu. Tanpa hewan, tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |
| `mata-jeli` | Buatkan: satu teropong mainan berwarna biru muda dan kuning krem, berwajah imut di badannya di antara kedua lensa — mata besar berkilau, pipi merona, senyum percaya diri. Kedua lensanya bulat besar mengkilap dengan pantulan kilau putih kecil. Di sekitarnya dua percikan bintang kecil kuning. Tanpa hewan, tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |

- **Tiga benda sengaja berbeda**: cupcake kembar (TK, "beda" paling jelas: satu ceri),
  dua kartu pemandangan (SD 1-2, cara main yang sama dengan layar game), teropong
  (SD 3-4, "mata jeli"). **Kaca pembesar DILARANG** — itu ikon Detektif Bacaan.
- Kiri/kanan sengaja tidak disebut (pelajaran 1): "satu … lainnya".
- Wajah tidak ditaruh di kartu pemandangan (pelajaran 3 — wajah menimpa isi gambar).
- Pasang: `scripts/cut-item.py <art> public/assets/games/<id>.webp 320`, periksa
  lubang terkurung (cincin hijau di ceri, celah antara dua lensa teropong), lalu tambah
  `pic: '<id>',` di entri registry-nya.

## Ikon dua game labirin (`maze`) — 2026-11-06

`taman-labirin` (Playgroup & TK, 🌿) dan `labirin-hujan` (SD Kelas 1 & 2, ☔ — masih di
branch `claude/labirin-sd`) belum punya seni. **KEDUANYA TERPASANG 2026-11-06** (percobaan pertama). Gemini
mengabaikan "latar putih": keduanya datang di kertas krem + bayangan lantai, jadi dipotong
`scripts/cut-beige.py` (baru; `--shadow` untuk Taman Labirin). Pakai BLOK GAYA + EKOR PROMPT di atas, SATU
baris per pesan. **Tanpa warna ungu** (abaikan "ungu muda" di BLOK GAYA).

| id file | Baris prompt |
|---|---|
| `taman-labirin` | Buatkan: satu balok pagar tanaman hijau mint yang gemuk dan membulat, dilihat sedikit dari atas, sehingga permukaan atasnya memperlihatkan labirin kecil dari pagar daun hijau tua dengan jalan berwarna krem kekuningan yang berkelok. Di tengah labirin ada satu bunga merah muda kecil. Wajah imut — mata besar berkilau, pipi merona, senyum lebar — digambar di sisi depan balok, terpisah dari labirin di atasnya dan tidak menimpanya. Jalan labirinnya krem kekuningan, BUKAN putih. Tanpa hewan, tanpa ubin berpetak, tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |
| `labirin-hujan` | Buatkan: satu balok pagar tanaman hijau mint yang gemuk dan membulat, dilihat sedikit dari atas, sehingga permukaan atasnya memperlihatkan labirin kecil dari pagar daun hijau tua dengan jalan berwarna krem kekuningan yang berkelok, dan di salah satu jalannya ada genangan air biru muda yang mengkilap. Tepat di atas balok melayang satu awan hujan biru muda berwajah imut — mata besar berkilau, pipi merona, senyum kecil — dengan tiga tetes hujan biru jatuh dari awan. Wajahnya hanya di awan, tidak di balok. Jalan labirinnya krem kekuningan, BUKAN putih. Tanpa hewan, tanpa payung, tanpa petir, tanpa tulisan. Tinggi dan lebar gambarnya kira-kira sama. |

- **Keduanya balok pagar yang SAMA** supaya terbaca satu keluarga; yang membedakan SD
  cuma awan hujan + genangan — persis beda gamenya.
- **Tanpa hewan**: kelinci/ayam/kucing sudah berseni dan dipakai di dalam game; ikon
  berhewan terbaca "game hewan" (alasan yang sama dengan ikon Kode Kelinci).
- **Tanpa ubin berpetak & jejak titik oranye**: itu ikon Misi Kode. **Tanpa palet**: ikon
  Labirin Warna. **Tanpa jalan aspal/rambu**: ikon Rute Kendaraan.
- **Jalan krem, bukan putih — wajib.** Jalan putih di antara pagar = latar TERKURUNG
  (pelajaran 4): flood-fill `cut-item.py` tak menjangkaunya dan hasilnya bercak putih.
- **Wajah di sisi balok / di awan, BUKAN di permukaan labirin** (pelajaran 3).
- Awan tepat DI ATAS balok supaya rasionya tetap ≤ 1,5 (pelajaran 5); menjulang aman.
- "Tanpa payung" untuk SD: payung ☔ = emoji cadangannya, dan payung bertangkai melebarkan
  gambar.
- Pasang: `scripts/cut-item.py <art> public/assets/games/<id>.webp 320`, tempel di atas
  latar berwarna, periksa celah terkurung di antara pagar & di antara tetes hujan dan
  awan, lalu tambah `pic: '<id>',` di entri registry-nya.

## Ikon "Wajah Perasaan" (`face-feel`) — 2026-11-13

`wajah-perasaan` (Playgroup & TK, 🙂 cadangan) belum punya seni. Pakai BLOK GAYA + EKOR
PROMPT di atas, SATU baris per pesan. **Tanpa warna ungu** (abaikan "ungu muda" di BLOK GAYA).

| id file | Baris prompt |
|---|---|
| `wajah-perasaan` | Buatkan: dua kartu bundar tebal berwarna krem yang sedikit bertumpuk dan miring berlawanan arah. Kartu depan bergambar wajah bulat kuning anak ayam yang TERSENYUM lebar dengan pipi merona; kartu belakang bergambar wajah bulat kuning anak ayam yang SEDIH dengan alis terangkat dan satu tetes air mata biru. Di antara kedua kartu ada satu hati merah muda kecil. Wajah hanya di dalam kartu, garis luar cokelat tebal, warna pastel cerah. Tanpa hewan lain, tanpa tulisan, tanpa emoji. Tinggi dan lebar gambarnya kira-kira sama. |

- **Dua ekspresi berbeda di satu ikon** — itu inti gamenya (mengenali perasaan), dan
  langsung membedakannya dari ikon game lain yang semuanya tersenyum.
- **Wajah anak ayam yang SAMA dengan wajah di dalam game** (`ui/Face.tsx`): kuning, paruh
  oranye kecil, jambul tiga helai. Jangan wajah manusia, jangan emoji 😀.
- **Kartunya krem, BUKAN putih** — putih di antara dua kartu yang bertumpuk jadi latar
  terkurung (pelajaran 4).
- Tanpa ungu: tetes air mata biru muda, hati merah muda.
- Pasang: `scripts/cut-item.py <art> public/assets/games/wajah-perasaan.webp 320`, tempel
  di atas latar berwarna, lalu tambah `pic: 'wajah-perasaan',` di entri registry-nya.

## Ikon "Timbangan Seimbang" (`balance-scale`) — 2026-11-15

`timbangan-seimbang` (SD Kelas 1 & 2, ⚖️ cadangan) belum punya seni. Pakai BLOK GAYA +
EKOR PROMPT di atas, SATU baris per pesan. **Tanpa warna ungu** (abaikan "ungu muda" di
BLOK GAYA).

| id file | Baris prompt |
|---|---|
| `timbangan-seimbang` | Buatkan: sebuah timbangan dua lengan berwajah imut di tiang tengahnya (mata bulat, senyum kecil), lengan kayu cokelat yang MENDATAR seimbang, dua piring kuning tergantung tali. Di piring kiri dua balok mainan pastel (merah muda dan biru muda), di piring kanan satu balok hijau muda yang lebih tinggi. Balok polos tanpa angka. Garis luar cokelat tebal, warna pastel cerah. Tanpa hewan, tanpa tulisan, tanpa angka, tanpa emoji. Tinggi dan lebar gambarnya kira-kira sama. |

- **Lengannya MENDATAR** — itu inti gamenya (seimbang), bukan timbangan yang miring.
- **Balok tanpa angka**: angka di ikon jadi bilangan karangan yang tak ada di soal, dan
  salah ketik angka khas AI terbaca sebagai kesalahan.
- **Bukan timbangan jarum / timbangan digital** (itu Ukur Yuk, `sd2`).
- Celah di antara tali piring dan balok = latar TERKURUNG (pelajaran 4): periksa sesudah
  `cut-item.py`, tembus manual per lubang kalau masih putih.
- Pasang: `scripts/cut-item.py <art> public/assets/games/timbangan-seimbang.webp 320`,
  tempel di atas latar berwarna, lalu tambah `pic: 'timbangan-seimbang',` di entri
  registry-nya.

## Ikon "Kurir Kompas" (`compass-map`) — 2026-11-16

`kurir-kompas` (SD Kelas 3 & 4 · IPAS, 🧭 cadangan) belum punya seni. Pakai BLOK GAYA +
EKOR PROMPT di atas, SATU baris per pesan. **Tanpa warna ungu** (abaikan "ungu muda" di
BLOK GAYA).

| id file | Baris prompt |
|---|---|
| `kurir-kompas` | Buatkan: sebuah kompas bulat berwajah imut (mata bulat, senyum kecil) berbingkai kuning keemasan lembut, dengan jarum merah-putih yang jelas, berdiri di atas selembar peta kertas krem yang terlipat tiga. Di peta terlihat garis jalan cokelat muda, satu sungai biru muda, dan dua blok hijau muda. Garis luar cokelat tebal, warna pastel cerah. Tanpa hewan, tanpa orang, tanpa kendaraan, tanpa tulisan, tanpa huruf, tanpa angka, tanpa emoji. Tinggi dan lebar gambarnya kira-kira sama. |

- **Kompas + peta, BUKAN sepeda / jalan berkelok** — jalan berkelok sudah ikon Rute
  Kendaraan, mobil ikon Jalan Kendaraan. Yang membedakan game ini: membaca arah di peta.
- **Tanpa huruf U/T/S/B di muka kompas**: huruf buatan AI sering salah (N/E/S/W gaya
  Inggris, atau huruf karangan), dan di game utara ditulis "U".
- Jarumnya merah di satu ujung — sama dengan mawar angin di dalam game (utara merah).
- Lipatan peta dan celah di bawah kompas bisa jadi latar TERKURUNG (pelajaran 4): periksa
  sesudah `cut-item.py`, tembus manual per lubang kalau masih putih.
- Pasang: `scripts/cut-item.py <art> public/assets/games/kurir-kompas.webp 320`, tempel di
  atas latar berwarna, lalu tambah `pic: 'kurir-kompas',` di entri registry-nya.

## Ikon "Tangkap Buah" (`catch-fall`) — 2026-12-31

`tangkap-buah` (SD Kelas 1 & 2, 🧺 cadangan) — **SUDAH TERPASANG 2026-12-31.** Pakai BLOK GAYA + EKOR
PROMPT di atas, SATU baris per pesan. **Tanpa warna ungu** (abaikan "ungu muda" di BLOK
GAYA).

| id file | Baris prompt |
|---|---|
| `tangkap-buah` | Buatkan: sebuah keranjang rotan bulat berwajah imut (mata bulat, senyum kecil) di badan depannya, anyaman cokelat madu, berisi apel merah, jeruk, dan pisang yang menyembul di atas bibirnya. Satu apel merah kecil melayang tepat di atas keranjang dengan dua garis lengkung pendek di atasnya (sedang jatuh). Garis luar cokelat tebal, warna cerah hangat. Keranjangnya TANPA gagang. Tanpa hewan, tanpa orang, tanpa pohon, tanpa tulisan, tanpa angka, tanpa emoji. Tinggi dan lebar gambarnya kira-kira sama. |

- **Keranjang berwajah, buahnya menyembul** — ikon Pasar Buah sudah semangka, jadi buah
  sendirian akan tertukar.
- **Tanpa gagang**: gagang melengkung mengurung latar (pelajaran 4), dan keranjang di
  dalam game juga tanpa gagang.
- Apel yang jatuh harus DEKAT keranjang; kalau terlalu jauh, keranjangnya mengecil di kartu.
- Pasang: `scripts/cut-item.py <art> public/assets/games/tangkap-buah.webp 320`, tempel di
  atas latar berwarna, lalu tambah `pic: 'tangkap-buah',` di entri registry-nya.

## Ikon "Mandi Busa" (`bubble-bath`) — 2026-12-31

`mandi-busa` (Playgroup & TK, 🫧 cadangan) **SUDAH TERPASANG** 2026-12-31 (gambar pemilik: bak mandi berwajah, bebek karet di tempat spons). Untuk mengganti: Pakai BLOK GAYA + EKOR PROMPT
di atas, SATU baris per pesan. **Tanpa warna ungu** (abaikan "ungu muda" di BLOK GAYA).

| id file | Baris prompt |
|---|---|
| `mandi-busa` | Buatkan: sebuah bak mandi kecil bulat warna biru muda berwajah imut (mata bulat, senyum lebar) di sisi depannya, penuh busa putih kebiruan yang menggunung di atasnya, dengan satu spons kuning berpori menyembul dari busa. Tiga gelembung sabun menempel rapat di puncak busa. Garis luar cokelat tebal, warna pastel cerah. Tanpa hewan, tanpa orang, tanpa tulisan, tanpa huruf, tanpa angka, tanpa emoji. Tinggi dan lebar gambarnya kira-kira sama. |

- **Tanpa hewan**: judulnya tidak menyebut hewan, dan ikon hewan sudah milik Hutan Hewan.
- **Busanya wajib bertepi biru muda / bergaris luar**: busa putih polos di latar putih ikut
  terbuang `cut-item.py`. Gelembung yang MELAYANG lepas juga terbuang atau jadi serpihan.
- Pasang: `scripts/cut-item.py <art> public/assets/games/mandi-busa.webp 320`, tempel di atas
  latar berwarna, lalu tambah `pic: 'mandi-busa',` di entri registry-nya.

## Ikon "Bengkel Gerabah" (`pottery`) — 2026-12-31

`bengkel-gerabah` (SD Kelas 3 & 4 · Seni Rupa, 🏺 cadangan) — **sudah terpasang 2026-12-31.** Pakai BLOK
GAYA + EKOR PROMPT di atas, SATU baris per pesan. **Tanpa warna ungu** (abaikan "ungu muda"
di BLOK GAYA).

| id file | Baris prompt |
|---|---|
| `bengkel-gerabah` | Buatkan: sebuah guci tanah liat gemuk berwarna jingga bata dengan wajah imut (mata bulat, senyum kecil, pipi merona) di badannya, berdiri di atas roda putar tembikar bundar abu-abu muda. Di atas wajahnya ada satu pita glasir biru muda dan satu pita motif segitiga krem yang melingkari badan guci. Bibir gucinya bundar dan terbuka. Garis luar cokelat tebal, warna pastel cerah. Tanpa tangan, tanpa orang, tanpa hewan, tanpa tulisan, tanpa angka, tanpa emoji. Tinggi dan lebar gambarnya kira-kira sama. |

- **Tanpa gagang & tanpa cerat**: di game ini semua benda bulat diputar; kendi bercerat
  menjanjikan sesuatu yang tak bisa dibuat anak.
- **Roda putarnya wajib terlihat** — itu yang membedakannya dari vas bunga biasa.
- Pasang: `scripts/cut-item.py <art> public/assets/games/bengkel-gerabah.webp 320`, tempel
  di atas latar berwarna, lalu tambah `pic: 'bengkel-gerabah',` di entri registry-nya.

## GAYA SD 5-6: ikon `sd3` TANPA kawaii (keputusan pemilik 2026-12-31)

BLOK GAYA di atas TIDAK dipakai untuk `sd3`. Patokannya ikon `racik-rasa` yang sudah
terpasang. Tiap pesan = paragraf ini + baris objek + EKOR PROMPT:

> Buatkan satu ikon untuk game edukasi anak usia 10-12 tahun. Gaya: ilustrasi datar
> modern yang rapi dan bersih, seperti ikon aplikasi atau game untuk anak yang lebih
> besar. BUKAN kawaii: tanpa wajah, tanpa mata, tanpa mulut, tanpa pipi merona. Bentuk
> tegas dan proporsional, tidak gemuk menggelembung. Warna kaya tapi tenang, bukan
> pastel pucat, dengan dua atau tiga tingkat bayangan datar. Outline cokelat tua yang
> rapi dengan tebal merata.

## `kotak-misteri` (SD Kelas 5 & 6), SUDAH TERPASANG 2026-12-31

GAYA SD 5-6, lalu:

> Objek: satu peti kayu tertutup yang kokoh, bentuknya hampir persegi, dengan penguat
> sudut dari logam biru kehijauan. Tutupnya sedikit terangkat dan cahaya kuning terang
> keluar dari celahnya, isinya tidak terlihat. Papan kayunya polos. Hanya satu peti.
> Warna utama cokelat madu dan biru kehijauan, tanpa ungu.

Jangan menggambar timbangan (itu ikon Timbangan Seimbang) atau tanda tanya.
Sinar yang keluar MELEWATI tepi peti memudar ke putih dan jadi noda bergerigi sesudah
dipotong; dua ujungnya dihapus manual. Kalau digambar ulang, minta "cahaya tetap di dalam peti".

## `bengkel-listrik` (SD Kelas 5 & 6), SUDAH TERPASANG 2026-12-31

GAYA SD 5-6, lalu:

> Objek: satu papan rakitan tebal berwarna biru tua polos, bentuknya hampir persegi
> dengan sudut tumpul, terlihat dari depan. Di atasnya terpasang satu bohlam besar yang
> menyala kuning hangat, kawat pijarnya terlihat jelas di dalam kaca. Di bawah bohlam
> ada satu baterai kecil berwarna jingga dan abu-abu tua, polos tanpa simbol. Satu kabel
> merah dan satu kabel biru muda yang tebal melengkung rapi menghubungkan kedua ujung
> baterai ke dudukan bohlam. Bohlam adalah bagian paling besar. Semuanya berada di dalam
> papan. Warna utama biru tua, kuning, dan jingga, tanpa ungu.

Jangan menggambar stop kontak, tiang listrik, atau petir: anak hanya boleh meniru
percobaan baterai. Papannya sengaja penuh supaya tak ada putih yang terkurung kabel
(pelajaran keempat); hasilnya memang tanpa lubang.

## `racik-rasa` (SD Kelas 5 & 6), SUDAH TERPASANG 2026-12-31

TANPA wajah, bukan kawaii (pemilik: ikon kelas 5–6 "udah ga kawai lagi"). BLOK GAYA
di atas TIDAK dipakai; ini prompt utuh yang menghasilkan gambarnya, + EKOR PROMPT:

> Buatkan satu ikon untuk game edukasi anak usia 10-12 tahun. Gaya: ilustrasi datar
> modern yang rapi dan bersih, seperti ikon aplikasi atau game untuk anak yang lebih
> besar. BUKAN kawaii: tanpa wajah, tanpa mata, tanpa mulut, tanpa pipi merona. Bentuk
> tegas dan proporsional, tidak gemuk menggelembung. Warna kaya tapi tenang, bukan
> pastel pucat, dengan dua atau tiga tingkat bayangan datar. Outline cokelat tua yang
> rapi dengan tebal merata.
>
> Objek: satu teko kaca berisi es sirup jingga dengan beberapa es batu. Warna sirupnya
> bergradasi lembut, jingga pekat di dasar dan makin muda ke permukaan. Satu irisan
> jeruk terselip di bibir teko. Teko punya satu gagang berwarna biru kehijauan. Kacanya
> polos. Hanya satu teko, bentuk keseluruhannya hampir persegi. Warna utama jingga madu
> dan biru kehijauan, tanpa ungu.

Lubang gagangnya ditembus `cut-holes.py` (latar terkurung tetap putih kalau tidak).

## `robot-gudang` (SD Kelas 5 & 6), SUDAH TERPASANG 2026-12-31

GAYA SD 5-6, tapi kalimat "tanpa wajah, tanpa mata, …" DIGANTI (robot tetap punya lampu mata):
"BUKAN kawaii: tanpa mulut, tanpa pipi merona, tanpa mata besar berkilau, bukan boneka." Lalu:

> Objek: satu robot gudang yang kokoh dan proporsional, seperti mesin pekerja sungguhan,
> terlihat dari depan. Kepalanya kotak bersudut tumpul berwarna hijau kebiruan, dengan
> satu layar gelap berisi dua lampu bulat kuning kecil yang polos sebagai mata. Satu
> antena pendek berujung bola jingga. Badannya putih keabu-abuan dengan sambungan logam
> yang tegas. Kedua lengannya memegang rapat satu peti kayu merah polos di depan dada.
> Hanya satu robot dan satu peti, bentuk keseluruhannya hampir persegi. Warna utama
> hijau kebiruan, putih keabu-abuan, dan merah, tanpa ungu.

Dua celah antara lengan dan badan ditembus `cut-holes.py`.

## `meja-redaksi` (SD Kelas 5 & 6), MENUNGGU GAMBAR PEMILIK

GAYA SD 5-6, lalu baris ini, lalu EKOR PROMPT:

> Objek: satu koran terlipat yang tebal, bentuknya hampir persegi, terlihat dari depan.
> Kertasnya berwarna krem hangat. Di halaman depannya hanya ada garis-garis polos
> berwarna abu-abu kecokelatan sebagai pengganti tulisan, dan satu kotak gambar
> sederhana berisi bukit hijau kebiruan dan matahari jingga. Satu pensil merah yang
> tebal tergeletak miring di atas koran, seluruhnya berada di dalam tepi koran. Koran
> polos tanpa judul, tanpa huruf, tanpa angka. Hanya satu koran dan satu pensil. Warna
> utama krem, hijau kebiruan, dan merah, tanpa ungu.

Koran hampir pasti diberi tulisan oleh pembuat gambar: tolak hasil yang ada hurufnya.
Kertasnya krem (bukan putih) supaya tepinya tidak ikut terpotong bersama latar.
Pasang: `cut-item.py <art> public/assets/games/meja-redaksi.webp 320`, tempel di atas latar
berwarna, lalu tambah `pic: 'meja-redaksi',` di entri registry-nya.

## `kapal-penjelajah` (SD Kelas 5 & 6), BELUM ADA GAMBARNYA

GAYA SD 5-6, lalu:

> Objek: satu kapal penjelajah kecil yang kokoh, tampak samping dan menghadap ke kiri.
> Lambungnya merah bata dengan satu garis putih, kabinnya putih gading dengan dua
> jendela bulat, dan satu bendera kecil jingga polos di tiangnya. Kapal itu berada di
> atas selembar peta laut persegi berwarna biru kehijauan muda dengan garis petak yang
> tipis dan rapi, sudut kertasnya sedikit melengkung. Kapal adalah bagian paling besar.
> Peta tanpa angka, tanpa huruf, tanpa simbol. Hanya satu kapal dan satu peta, bentuk
> keseluruhannya hampir persegi. Warna utama merah bata, biru kehijauan, dan jingga,
> tanpa ungu.

Jangan menggambar kompas: itu ikon Kurir Kompas. Tiangnya jangan membentuk lubang
tertutup dengan tali (latar yang terkurung tetap putih).

## `toko-diskon` (SD Kelas 5 & 6), BELUM ADA GAMBARNYA

GAYA SD 5-6, lalu:

> Objek: satu label harga besar dari karton tebal warna kuning keemasan, berbentuk
> persegi panjang dengan satu ujung meruncing, agak miring, dengan tali pendek berwarna
> merah bata di ujung runcingnya. Di tengah label ada satu simbol persen (%) besar warna
> merah bata. Di depan sudut kanan bawahnya ada satu gunting bergagang merah bata dengan
> mata logam, tertutup dan bersandar pada label. Label adalah bagian paling besar. Selain
> simbol persen, tanpa angka, tanpa huruf, tanpa mata uang. Hanya satu label dan satu
> gunting, bentuk keseluruhannya hampir persegi. Warna utama kuning keemasan, merah bata,
> dan hijau toska untuk tepi label, tanpa ungu.

Jangan menggambar mesin kasir atau uang: itu ikon Toko Kembalian. Lubang tali dan lubang
gagang gunting ditembus dengan `cut-holes.py`.
Pasang: `cut-item.py <art> public/assets/games/toko-diskon.webp 320`, tempel di atas latar
berwarna, lalu tambah `pic: 'toko-diskon',` di entri registry-nya.

## `sandi-rahasia` (SD Kelas 5 & 6), BELUM ADA GAMBARNYA

GAYA SD 5-6, lalu baris ini, lalu EKOR PROMPT:

> Objek: satu roda sandi bundar yang tebal, terlihat dari depan, terdiri dari tiga
> lingkaran bertumpuk: lingkaran luar krem hangat, lingkaran tengah biru kehijauan tua,
> dan lingkaran dalam kuning madu. Di lingkaran luar dan tengah hanya ada garis-garis
> pembagi yang polos dan rapi seperti irisan kue. Tepat di tengah lingkaran kuning ada
> satu lubang kunci berwarna cokelat tua. Satu kunci logam jingga yang kokoh menempel
> miring di bagian kanan bawah roda, seluruhnya menumpang di atas roda. Roda polos tanpa
> huruf, tanpa angka, tanpa simbol. Hanya satu roda dan satu kunci, bentuk keseluruhannya
> hampir persegi. Warna utama biru kehijauan, krem, dan kuning madu, tanpa ungu.

Roda hampir pasti diberi huruf oleh pembuat gambar: tolak hasil yang ada hurufnya.
Jangan sampai mirip jam (tanpa jarum) atau kompas. Gagang kunci yang berlubang harus
menumpang di atas roda, supaya lubangnya tidak menyisakan latar putih.

## `irama-kembar` (SD Kelas 5 & 6), BELUM ADA GAMBARNYA

GAYA SD 5-6, lalu baris ini, lalu EKOR PROMPT:

> Objek: satu gong perunggu keemasan yang tergantung di gawangan kayu cokelat yang
> kokoh, terlihat dari depan, dan di depannya satu kendang kayu yang rebah mendatar
> dengan tali krem bersilang di badannya. Tepat di atas gawangan ada dua lampu bohlam
> kecil yang menyala, satu biru dan satu jingga, menempel pada kayunya. Gong adalah
> bagian paling besar. Tanpa huruf, tanpa angka, tanpa not musik. Hanya satu gong, satu
> kendang, dan dua lampu, bentuk keseluruhannya hampir persegi. Warna utama kuning
> perunggu, cokelat kayu, biru, dan jingga, tanpa ungu.

Celah antara gong dan gawangan terkurung, jadi latarnya tetap putih di situ: sesudah
`cut-item.py`, jalankan `cut-holes.py`. Lalu tambah `pic: 'irama-kembar',` di registry.

## `gerbang-logika` (SD Kelas 5 & 6), BELUM ADA GAMBARNYA

GAYA SD 5-6, lalu:

> Objek: satu pintu museum berdaun dua yang kokoh, terlihat dari depan. Kusennya batu
> berwarna krem hangat dengan atap segitiga pendek. Kedua daun pintunya biru tua dengan
> bingkai emas polos, sedikit terbuka sehingga ada cahaya kuning hangat di celahnya. Di
> tengah atap segitiga ada satu lampu bulat hijau yang menyala. Di depan pintu, menempel
> pada bagian bawah kusen, ada satu tiket emas polos berukuran besar. Pintu dan tiket
> tanpa huruf, tanpa angka, tanpa simbol. Hanya satu pintu dan satu tiket, bentuk
> keseluruhannya hampir persegi. Warna utama biru tua, krem, dan emas, tanpa ungu.

Kusennya krem (bukan putih) supaya tepinya tidak ikut terpotong bersama latar. Jangan
menggambar kabel atau bohlam: itu ikon Bengkel Listrik.
Pasang: `cut-item.py <art> public/assets/games/gerbang-logika.webp 320`, tempel di atas
latar berwarna, lalu tambah `pic: 'gerbang-logika',` di entri registry-nya.

## `kota-kubus` (SD Kelas 5 & 6), BELUM ADA GAMBARNYA

GAYA SD 5-6, lalu baris ini, lalu EKOR PROMPT:

> Objek: satu gedung bertingkat yang tersusun dari balok-balok kubus kayu cat yang sama
> besar, dilihat sedikit dari atas dan dari sudut, sehingga sisi depan, sisi kanan, dan
> atapnya kelihatan. Bagian kiri belakang empat kubus tingginya, bagian tengah dua kubus,
> dan bagian kanan depan satu kubus, seperti tangga. Kubusnya biru langit tua, kecuali
> satu kubus jingga yang sedang ditaruh di puncak menara. Garis antar kubus terlihat
> jelas. Tiap kubus biru punya satu jendela persegi kecil berwarna kuning hangat. Tanpa
> huruf, tanpa angka, tanpa orang, tanpa pohon. Hanya satu gedung, bentuk keseluruhannya
> hampir persegi. Warna utama biru, jingga, dan kuning hangat, tanpa ungu.

Jangan sampai mirip kubus rubik (warna-warni) atau mainan bongkar pasang bertonjolan.
Pasang: `cut-item.py <art> public/assets/games/kota-kubus.webp 320`, tempel di atas latar
berwarna, lalu tambah `pic: 'kota-kubus',` di entri registry-nya.
