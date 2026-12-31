# Riwayat: racik-rasa

> Entri terbaru di atas. Aturan yang berlaku tetap di `CLAUDE.md` dan `.claude/rules/`.

- **Game SD Kelas 5 & 6 "Racik Rasa": rasio & pecahan lewat meracik es sirup** (2026-12-31; 9 level disetujui pemilik). Template baru `ratio-mix`. **`draft: true`**, tidak masuk `FREE_GAME_IDS`.
  - **Sumber aturan `src/engine/core/ratio.ts`** (`sameRatio`, `goalMix`, `fixTarget`, `taste`, `mixColor`, `RATIO_LINES`), dipakai template `RatioMix.tsx`, builder `src/games/sd3/racik-rasa.ts`, `scripts/check-ratio-levels.mjs` (CI), dan narasi. Gambar teko/botol/gelas di `src/engine/ui/Drinks.tsx`, CSS berawalan `rr-`.
  - **Isi 9 × 6 varian**: l1 baca rasio · l2 racik sesuai resep · l3 untuk beberapa gelas · l4 cari rasa yang sama · l5 rasio satuan lalu bandingkan · l6 betulkan rasa · l7 susu pecahan liter × teko · l8 bagi total · l9 pesanan tiga langkah (3 bahan → betulkan → bagi).
  - **Dicocokkan dengan dokumen resmi** (teks aslinya): CP Fase C (BSKAP 046/2025) rasio satuan, proporsi, pecahan × bilangan asli; Singapura P6 1.1–1.7; Inggris Year 6. Notasi a : b, membagi total, dan 3 bahan = **pengayaan**. Cambridge & Amerika untuk topik ini TIDAK terverifikasi.
  - **Salah = senyap**: anak menuang sendiri, warnanya ikut rasio, "Sajikan" yang belum pas menyebut rasanya ("Hmm, terlalu manis."). Kekecualian: kartu pilihan (overlay). Petunjuk baru muncul sesudah salah. Resep "rasa" menerima kelipatan mana pun yang muat di teko.
  - **JEBAKAN:** (1) sirup merah dicampur warna air biru muda jatuh ke UNGU → campuran memakai warna bening hangat (`CLEAR`), biru hanya untuk air murni. (2) Lebar teko dihitung dari tinggi layar saja meluber di 360 px → dibatasi `vw` juga. (3) Teko di l4/l5 sengaja tertutup keramik, kalau tidak warnanya membocorkan jawaban. (4) Uji: ukur tata letak sesudah animasi `juice-pop` selesai, tombol yang sedang membesar terbaca "meluber".
  - **48 baris narasi baru**, scope `racik-rasa`, nol baris lama berubah.
  - Teruji headless (dev server): ke-54 varian × 320×568, 360×640, 740×360 & 820×1180 sampai tamat, dengan salah dulu di tiap langkah; nol scroll, nol teks meluber, nol error console. Build produksi: game tidak tampil & URL-nya "Game tidak ditemukan". **BELUM: HP asli, suara didengar.**
  - **Ikon seni terpasang 2026-12-31** (`pic: 'racik-rasa'`, gambar pemilik: teko es jeruk TANPA wajah; `cut-item.py` lalu `cut-holes.py` untuk lubang gagang). 🥤 tinggal cadangan. Pemilik menilai ikon kelas 5–6 tidak kawaii lagi.
