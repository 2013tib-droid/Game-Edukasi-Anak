# Riwayat: meja-redaksi

> Entri terbaru di atas. Aturan yang berlaku tetap di `CLAUDE.md` dan `.claude/rules/`.

- **Game SD Kelas 5 & 6 "Meja Redaksi": menafsirkan & menilai bacaan sebagai editor koran sekolah** (2026-12-31; 9 level disetujui pemilik). Template baru `news-desk`, sengaja terpisah dari `read-find` yang sudah dijual. **`draft: true`**, mapel Bahasa Indonesia, tidak masuk `FREE_GAME_IDS`.
  - **Sumber aturan `src/engine/core/newsDesk.ts`** (`judge*`, `NEWS_LINES`, `newsLines`), dipakai `NewsDesk.tsx`, builder `src/games/sd3/meja-redaksi.ts`, `scripts/check-news-levels.mjs` (CI), dan narasi. Gambar pembaca di `ui/NewsArt.tsx`, CSS berawalan `nd-`.
  - **Isi 9 × 6 varian**: l1 judul · l2 yang belum ditulis · l3 coret kalimat melenceng · l4 pindahkan semua pendapat · l5 simpulan lalu buktinya (3 kisah bernilai, 3 kabar) · l6 dua catatan bertentangan · l7 sumber terkuat · l8 Tantangan: ganti kata yang memihak · l9 naskah layak → betulkan catatan → judul.
  - **Dicocokkan dengan dokumen resmi** (teks aslinya): CP Bahasa Indonesia Fase C (BSKAP 046/2025) "menganalisis informasi serta nilai-nilai", kosakata denotatif & konotatif; Inggris Year 5–6 fakta vs pendapat & simpulan berbukti; Common Core 5–6; PIRLS 2021. **Dua sumber bertentangan & kredibilitas sumber = PENGAYAAN** (CP Fase D); fakta/pendapat tidak disebut CP Fase C; ide pokok = Fase B. Panduan Bahasa Indonesia Kemendikdasmen, silabus Singapura & rincian Cambridge **TIDAK terbaca**.
  - **Keputusan pemilik: isi berita tidak dibacakan**, hanya petunjuk & tanggapan. Karena itu bacaannya boleh berangka ("pukul 07.00").
  - **Salah = senyap, tanpa overlay sama sekali**: pembaca koran menyebut alasannya. Petunjuk memudar mulai salah ke-2 dan dihitung ulang tiap bagian, supaya salah di naskah pertama tidak membocorkan judul di l9.
  - **JEBAKAN:** (1) judul yang benar gampang selalu jadi yang terpanjang; pemeriksa menolak kalau lebih dari separuh. (2) Kotak petunjuk harus bertinggi tetap: tanggapan yang lebih pendek menggeser baris yang mau diketuk. (3) Nama field `who` milik daftar id seni (`check-item-ids.mjs`), jadi sumber memakai `from`. (4) Baris di HP 320 px tinggi 43 px dan di HP miring 37 px, di bawah 64 px, karena enam baris harus muat tanpa scroll; lebarnya penuh.
  - **35 baris narasi baru**, scope `meja-redaksi`, nol baris lama berubah.
  - Teruji headless (dev server, `VITE_FORCE_OPEN=1`): ke-54 varian × 320×568, 360×640, 740×360 & 820×1180 sampai tamat, tiga kali salah dulu di tiap bagian; nol scroll, nol teks meluber, nol error console. Build produksi: game tidak tampil & URL-nya "Game tidak ditemukan". **BELUM: HP asli, suara didengar.**
  - Ikon masih 📰; promptnya di `docs/prompt-ikon-game.md`.
