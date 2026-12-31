# Bagian umum CLAUDE.md lama (lengkap)

> Arsip apa adanya dari `CLAUDE.md` lama (dipindah 2026-12-31). Entri terbaru di atas.
> Kalau bertentangan dengan `CLAUDE.md` atau `.claude/rules/`, yang di sana yang berlaku.

## Ringkasan Proyek

Platform web berbayar berisi kumpulan mini-game edukasi untuk anak Indonesia, dijual per kelompok jenjang. Dibuat oleh kreator individu (solo dev), target pasar B2C: orang tua di Indonesia yang mengakses lewat **HP Android dan tablet**.

**Peran Claude Code:** membangun SEMUANYA — portal web + auth, migrasi game yang sudah ada, dan template/engine game agar penambahan konten cepat.

## Keputusan Produk (SUDAH FINAL — jangan diubah tanpa konfirmasi)

| Aspek | Keputusan |
|---|---|
| Scope rilis pertama | 2 kelompok: **Playgroup dan TK (4–7 th)** dan **SD Kelas 1 & 2** (lihat "Penamaan Kelompok") |
| Jumlah game | 10–15 mini-game per kelompok (kualitas premium) |
| Platform | Web app: **React (Vite) + TypeScript + Firebase** (Auth, Firestore, Hosting) |
| Bahasa pemrograman | **TypeScript strict** untuk seluruh app & engine — config game type-safe (typo field ketahuan saat build, bukan saat anak main). Game lama `petualangan-pintar.html` tetap vanilla JS sampai Fase 3 |
| Perangkat target | HP Android & tablet — mobile-first, touch-first |
| Demo gratis | Saat launching: **1 game gratis per kelompok** (keputusan pemilik 2026-09-22, menggantikan "2 per kelompok" 2026-09-04) — TK: **Hutan Hewan**; SD Kelas 1 & 2: **Tulis Huruf**. Sisanya wajib login (lihat "Rencana Akses Saat Launching") |
| Aset | Gambar AI-generated + narasi TTS Bahasa Indonesia |
| Harga | Naik per jenjang: Playgroup & TK Rp39rb (perkenalan Rp19rb), SD Kelas 1 & 2 Rp49rb (perkenalan Rp29rb) — selalu < Rp50rb |
| Update | Beli sekali = bugfix gratis; konten besar baru = ekspansi berbayar |
| Penjualan | Lynk.id / Mayar.id (QRIS, e-wallet) + itch.io untuk showcase demo |
| Promosi | TikTok/Reels organik |

## Penamaan Kelompok (KEPUTUSAN PEMILIK — 2026-07-29)

Judul kelompok menyebut **jenjang sekolah**, umur/kelas pindah ke awal deskripsi. Data ada di `src/data/groups.json` (dipakai `HomePage` & `GroupPage`); label harga di landing (`LandingPage.tsx`) harus ikut sama.

| id | title | description |
|---|---|---|
| `tk` | Playgroup dan TK | Usia 4–7 tahun · Berhitung, mengenal huruf, warna & bentuk |
| `sd1` | SD Kelas 1 & 2 | Usia 6–8 tahun · Membaca, berhitung lanjut, logika sederhana |

- **"SD Awal" DIPENSIUNKAN.** SD akan punya 3 tahap, dan "SD Awal/Tengah/Akhir" bukan istilah yang dipakai orang tua Indonesia. Pola resminya: **"SD Kelas 1 & 2" → "SD Kelas 3 & 4" → "SD Kelas 5 & 6"** — orang tua tahu persis anaknya kelas berapa, tanpa perlu menerjemahkan istilah.
- **Saklar `draft` untuk kelompok yang sedang digarap (2026-09-29).** Entri di `groups.json` boleh diberi `"draft": true`: kelompok itu disembunyikan dari `/portal` dan `/kelompok/:id` di build produksi, tapi tetap tampil di dev server & build penguji (`VITE_ALLOW_TEST_TOGGLE=1`). Keputusannya satu tempat: `isGroupVisible()` di `access.ts`. Ini cuma soal TAMPILAN, bukan gerbang — backend tetap menolak kode untuk kelompok yang belum ada di `GROUPS` functions. Urutan rilis `sd2`: hapus `draft` → tambah `sd2` di `GROUPS` & `groupFromName()` functions + deploy backend → tambah satu game ke `FREE_GAME_IDS` → ubah kartu "Segera hadir" di landing jadi kartu harga. Menambah `sd2` juga berarti melebarkan `GroupId` di `types.ts`. **Di langkah yang sama, hapus `draft: true` dari game `kode-kelinci` (TK) & `misi-kode` (SD 1-2) di `registry.ts`** — keduanya sengaja menunggu launching ini (keputusan pemilik 2026-10-12; saklar `draft` per game = `isGameVisible()` di `access.ts`).
- **Id kelompok TIDAK ikut berubah** (`tk`, `sd1`) supaya route `/kelompok/:groupId`, registry game, dan progress lama tetap jalan. Tahap SD berikutnya nanti pakai id baru (`sd2`, `sd3`), bukan mengubah `sd1`.
- Judul jangan memuat umur/kelas lagi (dulu "TK (5–7 tahun)"): umur selalu jadi bagian PERTAMA deskripsi, dipisah "·".

## Sistem Akses (Anti-Pembajakan)

Prinsip: **jual AKSES, bukan file.** Game hanya bisa dimainkan setelah login dan validasi online.

Alur pembeli:
1. Beli kelompok di Lynk.id/Mayar.id → menerima **kode aktivasi unik** (dikirim otomatis oleh platform penjualan sebagai "produk digital" berupa kode).
2. Buka portal → daftar/login dengan **Firebase Auth**: **email + kata sandi**,
   atau **"Masuk dengan Google"** (sejak 2026-09-21 — lihat "Masuk dengan Google"
   di Status Pengerjaan). Keduanya hidup berdampingan; jalur email TIDAK boleh
   dihapus.
3. Masukkan kode aktivasi → Cloud Function memvalidasi kode di Firestore → tandai kode terpakai → set klaim akses kelompok di dokumen user.
4. Game kelompok itu terbuka untuk akun tersebut.

Aturan teknis (**semuanya SUDAH terpasang di Fase 5** — lihat "Status Pengerjaan"):
- Kode aktivasi: sekali pakai, disimpan di koleksi `activation_codes` (field: `code`, `group`, `used`, `usedBy`, `usedAt`). Dibuat lewat **Actions → "Buat kode aktivasi"** (`functions/scripts/generate-codes.mjs`).
- **Batas perangkat: maksimal 3 device** per akun (`users/{uid}/devices`, ditulis hanya oleh Cloud Function).
- Validasi akses dilakukan **saat game diluncurkan** (online check), bukan hanya saat login — `useGameAccess` di `GamePage`.
- Konten game premium lazy-load per game, dan gate di level route + Firestore security rules. **CATATAN JUJUR:** chunk config-nya tetap file statis yang bisa diunduh siapa pun yang tahu URL-nya — yang dijual adalah AKSES (akun + kode + batas perangkat). Menutup celah itu = menyajikan config lewat Cloud Function bertoken, keputusan arsitektur yang **belum diambil**.
- Firestore Security Rules ketat: user hanya bisa baca dokumen miliknya; kode aktivasi tertutup total dari client.

## Rencana Akses Saat Launching (KEPUTUSAN PEMILIK — diperbarui 2026-09-22)

- ~~**Sekarang (pra-rilis): SEMUA game dibuka**~~ → **SUDAH TIDAK BERLAKU sejak 2026-09-22**: mode `'kunci'` menyala (langkah 6), jadi hanya game di `FREE_GAME_IDS` yang terbuka tanpa login.
- **Saat launching: 1 game GRATIS per kelompok** — TK: `hutan-hewan`; SD Kelas 1 & 2: `tulis-huruf`. Semua game lain wajib **login + kode aktivasi**.
  - **Menggantikan keputusan 2026-09-04** yang memberi DUA game gratis per kelompok (TK `hutan-hewan` + `tulis-angka`; SD `hitung-hebat` + `cerita-kancil`).
  - Yang TETAP berlaku dari keputusan 2026-09-04: **tiap kelompok berbayar wajib punya demo.** Sampai 2026-09-22 `FREE_GAME_IDS` cuma berisi `hutan-hewan`, jadi SD sama sekali tak punya pintu masuk — orang tua harus membayar tanpa pernah melihat apa pun. Kelompok baru nanti (`sd2`, `sd3`) wajib menambah satu game ke daftar itu.
  - **Kedua game gratis TIDAK BOLEH bertemplate sama.** Dulu aturan ini berbunyi "dua template berbeda per kelompok"; dengan satu game per kelompok, yang dijaga jadi variasi antar-kelompok. Hutan Hewan sudah tap-answer, jadi demo SD sengaja **tracing** (`tulis-huruf`) — bukan `hitung-hebat` yang juga tap-answer. Kalau dua-duanya "pilih jawaban yang benar", calon pembeli menyimpulkan ke-19 game isinya begitu semua.
  - **Harga yang dibayar, dan itu disadari:** demo SD jadi bukan berhitung, padahal itu yang paling dicari orang tua SD. Ditukar dengan memperlihatkan kemampuan engine yang paling kasatmata bedanya dari game gratisan.
  - Game gratis **tidak minta login** dan **tidak dipotong** (level penuh).
  - **Alasan lengkap, opsi yang ditolak, dan langkah eksekusinya: `docs/rencana-trial.md`.**
- **SUDAH DIEKSEKUSI 2026-09-22**: `FREE_GAME_IDS` terisi DAN `DEFAULT_LOCK_MODE = 'kunci'` — lihat entri langkah 6 di "Status Pengerjaan".
- Cara mengeksekusinya **satu baris saja** — lihat "Sistem Kunci Game" di bawah (dulu harus mengubah `freeDemo` di 11 config + registry; field itu sudah DIHAPUS).

## Sistem Kunci Game (SAKLAR BUKA/TUTUP — 2026-07-29)

> Dulu status gratis/berbayar ditulis dua kali per game (`freeDemo` di config + di `registry.ts`) — 22 tempat yang gampang tidak sinkron. Sekarang **satu sumber**: `src/data/access.ts`.

- **`src/data/access.ts` = satu-satunya sumber kebenaran.**
  - `FREE_GAME_IDS = ['hutan-hewan', 'tulis-huruf']` — daftar game yang tetap gratis saat terkunci: **SATU per kelompok** (sejak 2026-09-22; sebelumnya cuma `hutan-hewan`, jadi SD tidak punya demo sama sekali). Kelompok baru nanti (`sd2`, `sd3`) wajib menambah satu game ke daftar ini.
  - `DEFAULT_LOCK_MODE` — **`'kunci'` sejak 2026-09-22 (launching)**: hanya `FREE_GAME_IDS` yang terbuka. `'buka'` (semua game terbuka) sekarang cuma tombol darurat kalau alur pembelinya sendiri rusak — untuk mencoba-coba pakai build penguji, jangan mengubah baris ini.
  - `isGameUnlocked(id)` menjawab "apakah kunci berlaku untuk game ini"; **`canPlayGame(id, group, ownedGroups)`** adalah keputusan akhirnya — dipakai `GroupPage` (gembok + label GRATIS) dan, lewat `useGameAccess`, oleh `GamePage` (gerbang akses). **Jangan menaruh keputusan akses di tempat lain.**
  - Sejak Fase 5, bagian yang mengikat bukan lagi mode kunci ini, melainkan `users/{uid}.groups` di Firestore yang cuma bisa ditulis Cloud Function. Mode kunci hanya menentukan **apakah** kepemilikan itu perlu diperiksa.
  - Field `freeDemo` sudah dihapus dari `GameConfig`/`MixedGameConfig` dan dari `GameMeta` — jangan dihidupkan lagi.
- **Tiga cara mengubah mode** (prioritas dari atas):
  1. **Saklar di layar (untuk testing)** — tombol 🔓 Terbuka / 🔒 Terkunci di `TopBar` (landing & portal) dan di bawah daftar game (`/kelompok/:id`). Sekali ketuk, langsung berubah tanpa reload & tanpa build ulang; tersimpan di `localStorage` (`pp_lock_mode_v1`) per perangkat.
  2. **Env saat build**: `VITE_LOCK_MODE=kunci npm run build`.
  3. **Kode**: `DEFAULT_LOCK_MODE` di `access.ts` — **sudah `'kunci'` sejak launching 2026-09-22**.
- **Saklar hanya tampil di mode penguji**, supaya orang tua pembeli tak pernah melihatnya: aktif di dev server, atau setelah membuka URL berakhiran **`?test=1`** (di build HashRouter: `.../app/#/portal?test=1`). Matikan lagi dengan `?test=0`. Statusnya tersimpan di `localStorage` (`pp_test_mode_v1`).
- **DAN saklar itu MATI TOTAL di build produksi** (sejak Fase 5, `TEST_TOGGLE_ALLOWED` di `access.ts`). Kalau tidak, saklarnya cuma satu baris `localStorage` — pembeli mana pun bisa membuka semua game tanpa membayar. Build penguji untuk HP sendiri: **`VITE_ALLOW_TEST_TOGGLE=1 VITE_LOCK_MODE=kunci npm run build`**. Di build tanpa env itu, override `localStorage` diabaikan dan `?test=1` tidak berefek (teruji).
- Verifikasi cepat: buka `/kelompok/tk` & `/kelompok/sd1` saat mode `kunci` — hanya Hutan Hewan tanpa gembok & berlabel "GRATIS"; game lain menampilkan layar 🔒 + ajakan aktivasi. Sudah teruji headless 380×800 (buka↔kunci, persist setelah reload, TK & SD, layar gembok, Hutan Hewan tetap bisa dimainkan, nol error console).

## Arsitektur & Struktur Folder

```
/
├── CLAUDE.md
├── src/
│   ├── app/                  # routing, layout, splash
│   ├── auth/                 # login, register, aktivasi kode, device limit
│   ├── portal/               # beranda, pilih kelompok, pilih game, progress anak
│   ├── engine/               # ENGINE GAME REUSABLE (lihat bawah)
│   │   ├── core/             # game loop, scene manager, state
│   │   ├── ui/               # tombol besar, popup bintang, progress bar
│   │   ├── audio/            # manajer narasi TTS + SFX (lazy load)
│   │   └── templates/        # template tipe game (lihat daftar)
│   ├── games/
│   │   ├── tk/               # 10–15 game TK (tiap game = 1 folder, config + assets)
│   │   └── sd1/              # 10–15 game SD Awal
│   └── data/                 # konfigurasi soal/level per game (JSON)
├── functions/                # Cloud Functions: validasi kode, klaim akses
├── scripts/                  # generator kode aktivasi, pipeline aset
└── public/assets/            # gambar AI, audio TTS (terorganisir per game)
```

## Engine & Template Game

Buat engine sehingga **menambah game baru = menulis file config JSON + aset**, bukan menulis kode dari nol. Template tipe game yang dibutuhkan:

1. **Tap-jawab** (pilih jawaban benar dari 2–4 gambar/angka/huruf)
2. **Drag & drop** (pasangkan, urutkan, kelompokkan)
3. **Tracing** (menulis huruf/angka dengan jari — mengikuti REL per goresan, seperti `path-trace`)
4. **Memory/mencocokkan kartu**
5. **Hitung & ketuk** (counting objek)
6. **Cerita interaktif** (narasi + pilihan)
7. **Spell** (susun kata dengan mengetuk huruf berurutan)
8. **Path-trace** (susuri jalan dengan jari — antar kendaraan ke tujuan)
9. **Puzzle** (susun kepingan gambar sampai utuh)
10. **Sentuh gambar** (`tap-picture` — sentuh bagian yang benar pada SATU gambar utuh; figur `anak` untuk Anggota Tubuh, figur `tanaman` untuk Kebun Ilmu — tabelnya di `src/engine/ui/figures.ts`)
11. **Kasir** (`cashier` — tarik uang dari dompet tak terbatas ke SATU baki sampai jumlahnya pas; Toko Kembalian)
12. **Putar jam** (`clock-set` — putar jarum panjang dengan jari, jarum pendek ikut; busur waktu, cincin jam 24; Waktu Tepat)
13. **Kereta kata** (`word-train` — kata = gerbong yang diseret/diketuk ke rel; susun urutan, sentuh gerbong, atau isi gerbong kosong; kalimat dibacakan saat kereta berangkat; Susun Kalimat)
14. **Kode kartu panah** (`code-quest` — susun panah lalu Jalankan; Kode Kelinci, Misi Kode)
15. **Petak warna** (`color-path` — tokoh berjalan sendiri, anak memasang SATU panah per warna petak = aturan bersyarat; bisa DUA tokoh berjalan bersamaan dengan aturan yang sama; Petak Ajaib, Kode Warna)
16. **Cari perbedaan** (`spot-diff` — dua gambar, gambar kedua dibuat MESIN dari gambar pertama + daftar perubahan; Cari Beda, Teliti Gambar, Mata Jeli)
17. **Labirin** (`maze` — tarik tokoh dengan jari lewat lorong; Taman Labirin, Labirin Hujan)
18. **Wajah perasaan** (`face-feel` — wajah anak ayam digambar ENGINE: pilih wajah yang cocok dengan kejadian, BENTUK wajah sendiri dengan menyeret mulut & alis, cari penyebabnya, pilih hal baik yang dilakukan; Wajah Perasaan)
19. **Timbangan seimbang** (`balance-scale` — taruh balok angka/gambar di timbangan dua lengan yang miring sungguhan sampai seimbang; makna "=", bilangan yang hilang, pasak; Timbangan Seimbang)
20. **Peta bermawar angin** (`compass-map` — peta kota berpetak dengan mawar angin & legenda; tarik kurir menurut arah MATA ANGIN lalu "Sampai!", jawab "di sebelah mana", baca simbol & skala; peta bisa diputar sehingga utara tidak di atas; Kurir Kompas)
21. **Tangkap buah** (`catch-fall` — geser keranjang dengan satu jari, tangkap buah yang jatuh; buah emas, angin, kupu-kupu; SATU kali main; TIDAK BISA KALAH dan tanpa jawaban salah; seluruh aturannya di `core/catchFall.ts` tanpa DOM; Tangkap Buah)
22. **Mandi busa** (`bubble-bath` — gosok noda sampai berbusa → siram → keringkan → dandani; REFRESHING: tanpa salah, tanpa soal, selalu tiga bintang; Mandi Busa)
23. **Gerabah** (`pottery` — tanah liat berputar di roda, dinding mengikuti jari; warnai, beri motif, bakar; TANPA salah; Bengkel Gerabah)

Setiap game dideklarasikan lewat config: `{ id, group, title, template, levels[], assets{} }`. Status gratis/terkunci TIDAK di sini — lihat "Sistem Kunci Game".

## Standar UX Anak (WAJIB)

- Tombol besar (min 64px), target sentuh lega, tanpa teks kecil.
- **Semua instruksi dinarasikan audio Bahasa Indonesia** (anak TK belum lancar membaca). Teks hanya pendamping.
- Feedback positif selalu: salah = "Coba lagi, kamu pasti bisa!" — tidak ada hukuman. Dua overlay-nya memakai seni pemilik di `public/assets/feedback/`: `hebat-benar.webp` (singa) untuk benar, `coba-lagi.webp` (kucing) untuk salah. **Kalimatnya tergambar di dalam gambar**, jadi jangan tambahkan `.feedback-text` di sebelahnya — emoji 🌟/💪 + teks lama hanya muncul sebagai cadangan kalau aset gagal dimuat (`src/engine/ui/Feedback.tsx`). Narasi suaranya tidak berubah. Gambar singa datang sebagai JPEG berlatar putih: dipotong pakai `scripts/cut-item.py`, lalu bayangan abu-abu sisa tepi stiker dikupas manual — flood fill saja meninggalkan cincin abu-abu tipis.
  - **Kalimat di dalam gambar WAJIB sama persis dengan yang diucapkan** (`ENGINE_LINES` di `scripts/extract-narration.mjs`). Gambar kucing sempat bertuliskan "Ayo semangat! Kamu pasti bisa!" sementara suaranya "Coba lagi, kamu pasti bisa!" (ketahuan 2026-09-05, begitu rekaman `engine` akhirnya terdengar di HP) — anak yang belum lancar membaca mendengar satu kalimat sambil melihat kalimat lain, persis kebalikan dari guna overlay ini. Yang diluruskan **gambarnya**, karena kalimat itu sudah jadi kalimat resmi umpan balik di seluruh proyek dan dipakai semua game. Prompt penggantinya: **`docs/prompt-gambar-feedback.md`** (di situ juga ada daftar salah-ketik khas AI untuk kalimat ini — `Iagi` bukan `lagi` adalah jebakan nomor satu). **Gambar penggantinya sudah terpasang** (720×533, 75 kB) dan teruji headless di 360×640, 380×800 & 820×1180: gambarnya benar-benar termuat (`naturalWidth` 720, bukan sekadar ada `<img>`), teks cadangan tidak muncul, nol scroll, dan klip yang berbunyi `engine/bba8e787ee7e.mp3` — sekarang sama dengan tulisannya.
  - **Skrip potongnya tergantung bahannya, jangan asal pakai `cut-item.py`.** Gambar singa dulu datang berlatar putih; gambar kucing baru ini datang dengan **latar yang sudah transparan**, jadi dipotong dengan **`scripts/trim-alpha.py`** (baru — pangkas pinggiran kosong + rapikan alpha + kecilkan, tanpa menebak apa pun). Menjalankan `cut-item.py` pada berkas transparan BERBAHAYA: ia mencari latar PUTIH, sedangkan di gambar ini bagian putih justru milik gambarnya (badan kucing DAN spanduknya). Tiga pemotong yang ada sekarang: `cut-item.py` (stiker di latar putih) · `cut-soft.py` (render 3D lembut di latar putih) · `trim-alpha.py` (latar sudah transparan).
- Progresi: bintang per level + maskot yang berkembang (lanjutkan konsep dari game "Petualangan Pintar" yang sudah ada).
- Tidak ada iklan, tidak ada link keluar, tidak ada pembelian di dalam area anak. Area orang tua (akun, pembelian) dipisah di balik "gerbang orang tua" (mis. soal matematika sederhana).
- Performa: harus mulus di Android low-mid end. Bundle kecil, lazy-load aset per game, gambar WebP, audio terkompresi.
- Responsif portrait & landscape untuk HP + tablet.

## Fase Pengerjaan

1. **Fase 1 — Fondasi:** setup Vite + React + TS + Firebase, routing, Auth, halaman portal dasar, Firestore rules. ✅ **SELESAI** (lihat "Status Pengerjaan" di bawah)
2. **Fase 2 — Engine:** core engine + 6 template game + sistem audio/narasi + progress bintang. ✅ **SELESAI**
3. **Fase 3 — Migrasi:** porting game "Petualangan Pintar" (HTML standalone yang sudah ada) ke format engine sebagai game pertama kelompok TK.
4. **Fase 4 — Konten:** produksi 10–15 game per kelompok via config + aset. Saat rilis 1 game gratis per kelompok (lihat "Rencana Akses Saat Launching").
5. **Fase 5 — Monetisasi:** Cloud Function validasi kode, script generator kode, device limit, halaman aktivasi. ✅ **SELESAI** (2026-08-11, teruji di Firebase Emulator — lihat "Status Pengerjaan")
6. **Fase 6 — Rilis:** buat project Firebase & deploy backend, sinkron bintang ke Firestore, halaman Privasi/S&K/refund, verifikasi email, analytics, lalu nyalakan mode `'kunci'` — deploy Firebase Hosting, build versi demo untuk itch.io, sanity test di Android asli. **Langkah & prompt lengkapnya: `docs/fase-6-rilis-prompt.md`** (Bagian A = yang harus dikerjakan pemilik sendiri di Firebase Console). **Bagian A SELESAI 2026-09-16. Bagian B SELESAI 2026-09-22 — langkah 1–6 semuanya lewat, mode `'kunci'` MENYALA & ter-deploy.** Sisa Fase 6: build demo itch.io + sanity test di Android asli (tugas pemilik).

Kerjakan bertahap, satu fase selesai & teruji dulu sebelum lanjut. Selalu tanyakan konfirmasi sebelum keputusan arsitektur besar di luar dokumen ini.

## Saluran Kontak "Hubungi Kami" (KEPUTUSAN PEMILIK — 2026-07-29)

- **WhatsApp = saluran utama, email = cadangan.** Orang tua Indonesia sudah hidup di WA (hambatan paling kecil); email tetap ada untuk pesan panjang + lampiran dan untuk yang enggan chat langsung. Keduanya cuma link — tanpa backend, tanpa data yang disimpan, tanpa moderasi. (Form dalam app ditolak: butuh Cloud Function + rules + anti-spam, dan pemilik tak bisa membalas.)
- **Kontak diisi di satu file: `src/data/contact.ts`** (`contact.whatsapp` = format internasional digit saja mis. `62812…`, `contact.email`). `whatsappUrl()`/`emailUrl()` menyusun link + pesan pembuka. Email = **`petualangsmart@gmail.com`** (sejak 2026-09-21, menggantikan alamat pribadi `2013.tib@gmail.com` yang dulu ditandai `Temporary`). **Alamat ini WAJIB sama dengan *project support email* di Firebase → Authentication → Google**, karena alamat itulah yang ditampilkan Google di layar izin saat orang tua menekan "Masuk dengan Google" — dua alamat berbeda di layar izin dan di halaman jualan terbaca seperti tautan palsu. Satu file ini sekaligus mengisi landing (`FeedbackSection`) dan kaki halaman Privasi & Ketentuan (`LegalPage`), jadi jangan menyalin alamatnya ke tempat lain.
- **Nilai kosong = seluruh bagian TIDAK dirender** (`FeedbackSection` mengembalikan `null`). Jadi aman ter-deploy sebelum kontak diisi — tak pernah ada tombol mati.
- Nomor & email itu **PUBLIK** begitu ter-deploy (ada di JS yang dikirim ke browser). Sebaiknya nomor WhatsApp Business, bukan pribadi.
- **Nada bicara (revisi pemilik 2026-07-29):** judul **"Hubungi Kami"** (bukan "Ada kritik atau saran?"), pengantar satu baris *"Ada pertanyaan lebih lanjut? Silakan hubungi lewat:"*. Pesan otomatis WA/email cukup **satu kalimat** — *"Halo, saya mau bertanya tentang Petualangan Pintar."* JANGAN kembalikan format laporan masukan (kolom "Masukan saya", merek HP, browser) — sudah ditolak. JANGAN menjanjikan waktu balasan.
- **Tombolnya sengaja kecil**: dua chip 40px selebar tulisannya ("WhatsApp", "Email"), putih + bingkai tipis, warna merek hanya di ikon. Ini pelengkap di kaki halaman, tidak boleh bersaing dengan tombol "Main Sekarang". Percobaan pertama (blok penuh 54px hijau solid) ditolak pemilik karena terlalu menonjol.
- Komponen: `src/portal/FeedbackSection.tsx` + `feedback.css` (stylesheet sendiri supaya bisa dipakai ulang di halaman orang tua lain). Tampil di **landing (`/`) saja**, setelah FAQ.
- **JANGAN pasang di area anak** (`/portal`, `/kelompok/*`, `/game/*`): standar UX anak melarang link keluar dari area anak.

## Branch & Alur Kerja (WAJIB — biar fitur tak "hilang" lagi)

> Riwayat proyek ini kacau karena tiap sesi bikin branch `claude/xxx` baru, kerja di situ, lalu tak pernah digabung — akibatnya landing page & fitur berulang kali "hilang" dan deploy saling menimpa. Aturan di bawah menghentikan itu. **Ada SATU trunk: `main`.**

- **`main` = satu-satunya sumber kebenaran.** Semua fitur yang sudah jadi ADA di `main`: landing page baru, engine (6 template + variant-slots anti-bosan + papan gambar `boardItems`), 4 dunia TK, seni hewan WebP. `main` dibentuk (2026-07-24) dari konsolidasi branch `petualangan-pintar-fase-3` (landing baru + variant engine) + `asset-generation-prompts` (seni hewan WebP + l8).
- **Mulai kerjaan baru = cabang PENDEK dari `main`** (`git checkout main && git pull && git checkout -b claude/<fitur>`), kerjakan satu hal, lalu **merge balik ke `main`** dan hapus branch-nya. Jangan biarkan branch fitur hidup lama & menyimpang.
- **Sebelum mulai, selalu `git checkout main` dulu** — jangan mencabang dari branch `claude/xxx` lama yang mungkin ketinggalan fitur. Kalau ragu apakah `main` punya fitur X, cek dulu, jangan asal bikin ulang.
- Branch lama (`landing-page-*`, `asset-generation-prompts`, `add-level-4-worlds`, `audio-smoothness-lag`, dll.) sudah **usang/terkonsolidasi** — jangan lanjutkan kerja di sana. (`audio-smoothness-lag` = fork lama tak kompatibel; ide-nya — audio queue player, cegah narasi berulang — di-reimplement ulang di engine `main` kalau dibutuhkan, bukan di-merge.)

## Konvensi

- Bahasa UI & narasi: Indonesia. Nama variabel/komentar kode: Inggris.
- Semua konten soal/level di file `.ts` typed `src/games/**` (bukan hardcode di komponen).
- Commit kecil dan sering, pesan commit deskriptif.
- Jangan tambah library berat tanpa alasan kuat (target device low-end).

## Landing Page & Logo (FITUR TETAP — JANGAN SAMPAI HILANG)

> Landing page berkali-kali "hilang" karena dikerjakan di branch yang tak pernah ter-merge. **Landing page & logo adalah fitur permanen app — bukan eksperimen.** Jangan hapus, bypass route-nya, atau ganti tanpa konfirmasi pemilik.

- **Landing page = route `/`** → `src/portal/LandingPage.tsx` (+ `src/portal/landing.css`). Halaman marketing menghadap orang tua: hero "Petualangan Pintar" + logo, tombol **🎮 Main Sekarang**, chip 8 dunia (4 TK + 4 SD), kartu harga perkenalan dua kelompok setara (TK Rp19.000 coret Rp39.000 −50%, SD Rp29.000 coret Rp49.000 −40%), akses orang tua lewat **`TopBar`** (`src/portal/TopBar.tsx`, tombol "Orang Tua" → `/masuk`). Pemilih kelompok anak pindah ke **`/portal`** (`src/portal/HomePage.tsx`).
  - Cek cepat masih utuh: `src/app/App.tsx` punya `<Route path="/" element={<LandingPage />} />` dan `<Route path="/portal" element={<HomePage />} />`. Kalau `/` menunjuk `HomePage` atau `LandingPage.tsx` hilang → **pulihkan dari `main` dulu**.
- **Bagian yang diambil dari mockup landing ChatGPT milik pemilik (2026-10-11)** — mockup buatan pemilik sendiri, jadi boleh dijadikan arah. Diterapkan: chip ke-4 "Aman untuk anak" di hero · **"Sambil bermain, anak belajar"** (6 medali seni registry: huruf, membaca, menulis, berhitung, pola & logika, ingatan & fokus — tanpa 🧠) · **"Kenapa orang tua memilih"** (6 kartu, jumlah game DIHITUNG dari registry untuk kelompok yang `isGroupVisible`, bukan ditulis — development ikut menghitung `sd2` yang `draft`, produksi hanya kelompok yang dijual, dan angkanya naik sendiri begitu `draft` dilepas; keterangannya "Game untuk Playgroup, TK, dan Sekolah Dasar." (pemilik 2026-10-12)) (ikonnya `art` di `reasons` — "Teman yang tumbuh" = `mascot-2.webp`; lima sisanya = seni pemilik di `public/assets/reasons/` (2026-10-12, prompt `docs/prompt-ikon-alasan.md`; perisai dipotong pakai masker pink yang dilebarkan karena latarnya pink pucat, kunci & pensil pakai masker saturasi — pensil hanya komponen badannya supaya kertas, coretan & debu terbuang); emoji tetap cadangan `onError`) · judul "Pilih paket untuk si kecil" + pita "Harga perkenalan" (tanpa sub-judul & tanpa keterangan per kartu — dihapus pemilik 2026-10-12) · FAQ 5 → 8 (usia, cara bayar, refund; jawaban "dicoba gratis" kini menyebut Hutan Hewan & Tulis Huruf, "setelah bayar" menyebut kode dikirim otomatis ke email) · **ajakan penutup** dengan tombol "Coba Gratis" yang sama (`TryFreeButton`, satu komponen, event `landing_main_click`) · layar ≥ 720 px melebar (harga & FAQ dua kolom, keterampilan sebaris). **Hero jadi pita taman selebar layar** (`src/portal/HeroGarden.tsx`, SVG engine, nol aset: bukit di bawah, pohon+semak+bunga di dua pojok bawah, awan hanya ≥ 720 px karena di HP pojok atas dipakai ikon game melayang). **Anak ayam petualang = `public/assets/ui/petualang.webp`** (seni pemilik 2026-10-12 dari prompt `docs/prompt-maskot-petualang.md`, dasarnya `mascot-3`, dipotong `cut-soft.py` 400 px, 25 kB) di tengah hero menggantikan lingkaran logo (`HeroMascot`, logo jadi cadangan `onError`); **logo pindah ke kiri `TopBar` lewat prop `brand`** (landing saja; nama "Petualangan Pintar" baru tampil ≥ 480 px) — tetap berkas `logo.svg` yang sama dengan favicon. **SENGAJA TIDAK diambil:** testimoni & rating "4.9 · 2.300+ keluarga" (ulasan karangan), "Bisa offline" (tak ada service worker), "Update gratis" (hanya bugfix yang gratis), carousel tangkapan layar (belum ada), menu navigasi atas. **Setiap kartu "kenapa memilih" WAJIB benar terhadap kode yang jalan** — testimoni boleh ditambah kalau sudah ada ulasan asli pembeli + izinnya. Teruji headless 320/360/820/1024 px: nol scroll mendatar, nol error console. BELUM diuji di HP asli.
- **Logo = satu aset kanonik `public/assets/logo.svg`** (anak ayam + pelangi + bintang). Dipakai di **semua** tempat lewat file itu — jangan bikin salinan/varian inline:
  - Favicon di `index.html` (`<link rel="icon" href="/assets/logo.svg">`; Vite tambah `base` saat build).
  - Logo header landing (`LandingPage.tsx`, via `${import.meta.env.BASE_URL}assets/logo.svg`).
  - **Kalau logo diganti, ganti aset `public/assets/logo.svg` itu saja — otomatis ikut di landing + favicon.** Jangan biarkan logo landing beda dari favicon.

## Deploy Web (PENTING)

- **ATURAN TETAP (keputusan pemilik 2026-10-07): SETIAP fitur/game baru → "Deploy development" DULU, kirim link-nya ke pemilik untuk dicek di HP, baru merge & produksi.** Langkah lengkap + bentuk link: **`docs/alur-deploy.md`**. Build `uji-*` manual tidak dipakai lagi.
- **DUA JALUR DEPLOY (2026-10-06, permintaan pemilik):**
  - **Produksi** → Actions → **"Deploy web"** → `https://petualanganpintar.com` (Firebase Hosting, build rilis). Tahan deploy sudah dicabut 2026-10-06 (lihat di bawah).
  - **Development** → Actions → **"Deploy development"** (`.github/workflows/deploy-dev.yml`) → `https://2013tib-droid.github.io/Game-Edukasi-Anak/development/<nama>/` (daftar semua di `/development/`). Input `ref` (bawaan `main`) & `nama` (bawaan dari ref). Build PENGUJI: **semua game TERBUKA — `VITE_LOCK_MODE: buka`, TANPA gembok (keputusan pemilik 2026-10-10: *"development jangan digembok, gembok diterapkan kalo sudah mau deploy ke production"*); gembok `'kunci'` HANYA di produksi**, saklar 🔓/🔒 hidup, kelompok `draft` (sd2) tampil, HashRouter, `noindex`. Memakai project Firebase PRODUKSI yang sama (data sungguhan). Input `hapus` membuang subfoldernya. **Tidak termasuk larangan "Deploy web"** — tidak menyentuh situs pembeli.
  - Tak bisa tertukar: `guardTesterBuild` kini menerima base `/uji-…/` ATAU `/development/<nama>/` saja, dan `check-release-build.mjs` menolak base `/development/` (workflow dev malah GAGAL kalau pemeriksa itu meloloskan build dev).
  - Halaman development PUBLIK — siapa pun yang tahu URL-nya bisa membuka semua game lewat saklar. Jangan sebarkan ke pembeli.
- **Tahan deploy web 2026-10-05 sudah DICABUT 2026-10-06** — lihat entri teratas "Status Pengerjaan". Deploy tetap lewat Actions → "Deploy web" (dry run dulu), dan tetap tanya pemilik dulu.
- **SEJAK 2026-09-30 SITUS PRODUKSI = `https://petualanganpintar.com` (Firebase Hosting), deploy lewat Actions → "Deploy web".** GitHub Pages TIDAK lagi menyajikan app: `index.html`, `404.html` & `app/index.html` di branch Pages sudah diganti pengalih (`deploy/pages-pengalih/index.html`, commit `85d90a0`) yang menerjemahkan `…/app/#/x` → `petualanganpintar.com/x`. **Jangan men-deploy app ke `app/` lagi** — itu menimpa pengalihnya. Aturan di bawah ini tinggal berlaku untuk build penguji `uji-*` saja.
- **GitHub Pages menyajikan situs dari branch `claude/web-demo-html-wa4dr9`** (folder root), BUKAN dari branch default. Yang harus tampil di web WAJIB di-build lalu di-push ke branch itu — push ke branch lain tidak memicu build Pages.
- **Deploy HANYA dari `main`.** Build `app/` selalu dari `main` (yang pasti punya landing page + semua fitur). JANGAN pernah deploy `app/` dari branch fitur yang belum punya landing page — itulah penyebab landing page berulang ketimpa. Cek cepat landing (di atas) sebelum build.
- **Struktur branch Pages:** app React (landing di route `/`) disajikan di subfolder **`app/`**. Root `index.html` = **redirect ke `./app/`** (bukan landing statis; satu landing kanonik). `404.html` juga redirect ke `app/` (app pakai HashRouter). `petualangan-pintar.html` tetap ada sebagai sumber standalone, tak ditaut dari root.
- **Cara deploy:** `DEPLOY_BASE=/Game-Edukasi-Anak/app/ VITE_USE_HASH_ROUTER=1 npm run build`, lalu ganti isi folder `app/` di branch Pages dengan hasil `dist/` (termasuk `dist/assets/logo.svg`, `dist/assets/items/*.webp`, `dist/assets/voice/`, `dist/assets/og-image.jpg`, ikon PWA & `dist/manifest.webmanifest`). Produksi nanti (Firebase Hosting) pakai `base` default `/` + BrowserRouter. **Sebelum menyalin `dist/`, jalankan `node scripts/check-release-build.mjs dist`** — ia menolak build penguji (lihat "PENJAGA BUILD PENGUJI").
- **Di Windows, set variabelnya lewat PowerShell**, bukan Git Bash: `$env:DEPLOY_BASE='/Game-Edukasi-Anak/app/'; $env:VITE_USE_HASH_ROUTER='1'; npm run build`. Git Bash (MSYS) menerjemahkan nilai yang berbentuk path Unix jadi path Windows — `DEPLOY_BASE=/Game-Edukasi-Anak/app/` diam-diam berubah jadi `/Program Files/Git/Game-Edukasi-Anak/app/`, dan **build-nya tetap sukses**, jadi salahnya baru ketahuan kalau `dist/index.html` diperiksa. Selalu cek `grep -o 'src="[^"]*index-[^"]*"' dist/index.html` sebelum menyalin ke branch Pages (2026-09-02).
- **JEBAKAN: Pages menjalankan Jekyll, dan Jekyll MEMBUANG berkas/folder berawalan `_` atau `.`** dari situs yang terbit. Berkasnya tetap terlihat di branch lewat GitHub API — yang hilang cuma versi yang disajikan, jadi bug-nya kelihatan seperti "aset tidak ikut ter-deploy" padahal deploy-nya benar. Ini yang membisukan `app/assets/voice/_shared/` & `_engine/` selama sebulan (2026-08-07 → 2026-09-04, lihat "Suara `shared`/`engine` hilang di situs live"). Aturannya: **jangan pernah menamai folder aset dengan awalan `_`**, dan taruh berkas kosong **`.nojekyll` di AKAR branch Pages** (bukan di `app/` — Pages memeriksanya di akar situs). Cek cepat sebelum menyalin: `find dist -name '_*' -o -name '.*'` harus kosong.
- **`SITE_URL` menentukan gambar pratinjau saat link dibagikan.** Bawaannya URL GitHub Pages, jadi build Pages tak perlu menyebutnya. **Saat pindah ke Firebase Hosting WAJIB diisi** — kalau tidak, link produksi yang dibagikan di WhatsApp/TikTok menarik gambar dari domain Pages yang lama: `SITE_URL=https://<domain-produksi>/ npm run build`.
- **DOMAIN PRODUKSI: `petualanganpintar.com`** (dibeli pemilik di NEO/Biznet Gio 2026-09-30, promo tahun pertama; perpanjangan harga normal). Disajikan **Firebase Hosting** lewat workflow **Actions → "Deploy web"** (`.github/workflows/deploy-web.yml`): base `/` + BrowserRouter, `SITE_URL=https://petualanganpintar.com/`, config Firebase web ditulis langsung di workflow (nilainya publik, sama dengan di bundel) supaya build tak bergantung `.env` laptop. Workflow memeriksa: bukan build penguji, config ter-bundle, base `/`, og:image berdomain produksi. Langkah Console (custom domain + record DNS di NEO + Authorized domains) dikerjakan pemilik. `ACTIVATION_URL` di `functions/src/index.ts` SUDAH menunjuk `https://petualanganpintar.com/aktivasi` (2026-09-30; berlaku setelah backend di-deploy — dipakai email kode Mayar & continue URL verifikasi email, jadi domainnya wajib ada di Authorized domains). **Pengalih GitHub Pages sudah disiapkan di `deploy/pages-pengalih/index.html`** (menerjemahkan `#/…` HashRouter lama jadi path) tapi BARU dipasang ke branch Pages (`index.html`, `404.html`, `app/index.html`) SESUDAH `https://petualanganpintar.com` terbuka tanpa peringatan sertifikat — dipasang lebih awal = pembeli mendarat di layar "connection is not private". **SUDAH DIPASANG 2026-09-30** setelah pemilik memastikan domainnya terbuka.
- URL live: `https://2013tib-droid.github.io/Game-Edukasi-Anak/` (redirect ke `/app/`). Setelah push, build Pages butuh ±1–2 menit; browser HP sering menyimpan cache versi lama (hard-refresh).
- **Sesi Claude TIDAK bisa membuka URL live-nya** — kebijakan jaringan sesi memblokir `github.io` (403 di CONNECT), sama seperti host Azure. Jadi setelah deploy, **jangan mengaku situsnya sudah terverifikasi**. Yang BISA diverifikasi dari sesi: isi branch Pages lewat GitHub API (`/contents/app/...`) dan pengujian headless terhadap `npm run dev`/`vite preview` lokal. Konfirmasi akhir di HP asli tetap tugas pemilik.

## Aturan Desain Soal (dari pemilik proyek)

- **Soal tidak boleh monoton satu jenis item.** Contoh: soal "ketuk N buah" harus selalu mencampur buah target dengan 2–3 jenis buah pengecoh, dan jumlah buah target dilebihkan dari yang diminta — anak harus mengenali item yang benar DAN berhenti menghitung di angka yang diminta. Terapkan prinsip campuran/pengecoh yang sama saat membuat tipe soal baru agar tetap menantang.

## File Sumber yang Tersedia dari Pemilik Proyek

- `petualangan-pintar.html` — game standalone yang sudah jadi (vanilla JS, localStorage): sumber untuk Fase 3.
- (Opsional) versi React component dari game yang sama.
- Folder aset AI (gambar) & audio TTS akan ditambahkan bertahap di `public/assets/`.
