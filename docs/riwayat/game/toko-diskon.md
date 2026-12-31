# Riwayat: toko-diskon

> Entri terbaru di atas. Aturan yang berlaku tetap di `CLAUDE.md` dan `.claude/rules/`.

- **Game SD Kelas 5 & 6 "Toko Diskon": persen, desimal, untung-rugi** (2026-12-31; 9 level disetujui pemilik, termasuk l7 & l8 sebagai Tantangan). Template baru `discount-shop`, terpisah dari `cashier` (Toko Kembalian sudah dibeli orang). **`draft: true`**, Matematika, tidak masuk `FREE_GAME_IDS`.
  - **Sumber aturan `src/engine/core/discount.ts`** (`cutTarget`, `fillAnswer`, `fillFault`, `bestPromo`, `tipOf`, `shopLines`), dipakai `DiscountShop.tsx`, builder `src/games/sd3/toko-diskon.ts`, `scripts/check-discount-levels.mjs` (CI, mencoba semua angka yang bisa diketik dan semua letak gunting), dan narasi. CSS berawalan `td-`.
  - **Isi 9 × 6 varian**: l1 pecahan → persen di pita · l2 pasang diskon, isi potongan · l3 potongan → harga bayar · l4 urutkan berat desimal, lalu harganya · l5 promo dua toko · l6 untung atau rugi · l7 berapa persen (Tantangan) · l8 harga awal (Tantangan) · l9 misi: diskon terbesar yang masih untung → hasil jual → untung.
  - **Dicocokkan dengan dokumen resmi** (teks aslinya): CP (BSKAP 046/2025) persen = Fase B; "masalah yang berkaitan dengan uang" & mengurutkan desimal satu angka = Fase C. **Diskon dan untung-rugi tidak disebut di CP SD.** Singapura P5 1.1–1.4 (persen, discount) & P6 1.1 (mencari keseluruhan); Inggris Year 5–6; California 6.RP.3.c & 7.RP.3. Panduan Matematika 2025 (server menolak sambungan) dan teks Cambridge tidak terbaca.
  - **Pita harga**: gunting memotong dari KIRI supaya angka di bawahnya = persen diskonnya. Jingga = potongan/modal, toska = bayar/hasil jual. Persen di gunting ditulis hanya kalau persennya JAWABAN (l1, l7); di l2 tidak, karena anak cuma menyamakan dua tulisan.
  - **Jawaban yang diketik selalu kelipatan Rp1.000** (anak mengetik ribuannya), paling besar Rp100.000. Builder menolak soal yang kesalahan khasnya kebetulan benar (10% dari Rp100.000 = Rp10.000).
  - **Salah = senyap** dan akibatnya diperlihatkan: bendera di pita, harga jadinya, atau "Rp48.000 −20% = Rp38.400". Kekecualian: dua kartu (toko mana, untung/rugi) → overlay.
  - Istilah untuk anak: modal, untung, rugi (bukan "laba").
  - **JEBAKAN:** (1) `FracSym` butuh `fraction-kitchen.css`; tanpa itu "−¼" terbaca "−14" dan pengukur tidak menangkapnya, hanya terlihat di tangkapan layar. (2) "Potongan Rp… / Bayar Rp…" tak muat berdua di 320 px → potongannya ditulis "−Rp12.000". (3) Gambar barang = persegi terbesar yang muat (`container-type: size`), kalau tidak stikernya melayang jauh. (4) Uji: dev server butuh `VITE_FORCE_OPEN=1`, kalau tidak game non-gratis berhenti di "Belum bisa dibuka".
  - Tombol angka 45–56 px di HP (sebelas tombol dalam dua baris), di bawah 64 px, supaya tanpa scroll.
  - **76 baris narasi baru**, scope `toko-diskon`, nol baris lama berubah → render #81.
  - Teruji headless (dev server, suara dipalsukan): ke-54 varian × 320×568, 360×640, 740×360 & 820×1180 sampai tamat, tiga kali salah dulu di tiap langkah dan kalimat salahnya dicocokkan; nol scroll, nol elemen keluar layar, nol error console. Build produksi: game tidak tampil. **BELUM: HP asli, suara didengar.**
  - Ikon masih emoji 🏷️; prompt gambarnya di `docs/prompt-ikon-game.md`.
