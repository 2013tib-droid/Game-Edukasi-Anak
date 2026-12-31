# Riwayat pengerjaan

Arsip lengkap semua keputusan, jebakan, dan hasil uji. **Jangan dibaca semua**: buka satu file yang sesuai,
atau cari dengan `grep -rn "kata" docs/riwayat`. Kata "entri di atas/di bawah" di dalamnya merujuk urutan file lama.

**Menambah catatan:** tulis di paling atas file yang sesuai (sesudah kotak keterangan), 5–15 baris: keputusan pemilik,
file yang jadi sumber, jebakan, dan apa yang sudah/belum diuji. Game baru = file baru `game/<id>.md`.

## Topik umum

### `statistik.md`
- Statistik layar gembok + narasinya
- DASBOR STATISTIK pribadi: https://claude.ai/artifact/WBtQePE3sH8mKekjzssH7E
- STATISTIK GAME: skrip functions/scripts/statistik-game.mjs + hitungan anonim game GRATIS

### `portal-landing.md`
- Gerbang orang tua di tombol "Orang Tua"/"Akun" dan lonceng
- Layar gembok jadi halaman jualan, di balik gerbang orang tua
- Daftar game Playgroup & TK dapat latar hutan
- TAMPILAN MAPEL & PORTAL DIROMBAK JADI "RAK BUKU TULIS" (2026-10-11) — versi 2026-10-05 MENYALIN situs orang la
- Layar "Pilih Mata Pelajaran" untuk SD kelas 3 ke atas + nama sapaan anak
- Lonceng notifikasi (pengumuman & update)
- Harga perkenalan SD Kelas 1 & 2 dipasang: Rp29.000 dari Rp49.000
- SD Kelas 1 & 2 ikut dijual sejak launching — "Segera Hadir" dicabut
- Landing: bagian "Segera hadir" — SD Kelas 3 & 4 dan SD Kelas 5 & 6
- Layar ErrorBoundary pakai gambar naga, bukan emoji 🐣
- Judul /kelompok/:id pakai gambar kelompok yang SAMA dengan kartu portal

### `maskot.md`
- BINGKAI RANK MASKOT ala Mobile Legends
- Cincin maskot di balon sapaan layar mapel naik kelas
- BONUS RAJIN: main ulang menambah bintang maskot, SEKALI per game per HARI
- Maskot tahap 10 (Naga Pelangi) jadi seni
- Maskot tahap 11 (Naga Bintang) jadi seni
- Tangga maskot 12 → 20 tahap
- Kartu maskot bukan tombol
- Maskot 6 tahap jadi seni premium
- Tangga maskot 6 → 12 tahap: naga terus tumbuh sampai 555 ⭐
- Maskot tahap 7–9 jadi seni premium: Naga Api, Naga Kristal, Naga Petir

### `aset-seni.md`
- Ikon seni tiga game terbaru TERPASANG: Wajah Perasaan, Timbangan Seimbang, Kurir Kompas
- Ikon seni tiga game cari perbedaan TERPASANG
- 20 benda sehari-hari jadi seni premium (BATCH 4)
- Rumah HEWAN pakai kandang sendiri (barn), bukan rumah manusia
- Ikon kartu Puzzle Gambar & Anggota Tubuh DIPULIHKAN ke main
- Layar "Selamat!" pakai gambar terompet pesta sendiri, emoji 🎉 jadi cadangan

### `engine.md`
- Lapisan premium P1 "hidup" saat disentuh — SEMUA game
- Lapisan premium P3 "proyek sesi" — fitur engine
- Gambar soal jadi besar + seni premium untuk cue tunggal
- Persamaan angka di bawah papan gambar (penjumlahan & pengurangan)
- Lanjutkan permainan (save state per game)
- Ikon game benar-benar SATU sumber: kartu portal & layar intro tak bisa beda lagi

### `suara.md`
- ANGKA DI NARASI DITULIS DENGAN KATA — jangan pernah pakai digit
- Lafal "e" taling: ejaan khusus mesin suara, bukan ejaan layar
- Lafal "e" PEPET: tag <phoneme> IPA, karena ejaan tak punya hurufnya
- Lagu kemenangan saat satu game tamat
- iPhone SENYAP MEMBISUKAN SELURUH WEBAUDIO — bunyi yang harus terdengar wajib lewat elemen media
- Tombol 🔊 membaca layar yang SEDANG dilihat, bukan narasi level

### `akun-akses.md`
- Game berbayar memuat ±10 detik → Firestore LITE + dua pembacaan bersamaan
- Fase 5 (Monetisasi) — SELESAI
- "Masuk dengan Google" ditambahkan di layar Masuk & Daftar
- "Kembali ke beranda kok ke logout?" — TERNYATA TIDAK PERNAH KELUAR; layarnya yang tak pernah mengaku
- Email verifikasi dikirim dari Gmail sendiri, bukan noreply@…firebaseapp.com

### `pembayaran-kode.md`
- Kode aktivasi jadi ENAM karakter (K7P-M4X) + kolomnya menyisipkan tanda hubungnya sendiri
- KODE AKTIVASI BOCOR LEWAT LOG ACTIONS — repo publik + generator yang mencetak CSV
- Kode aktivasi DIKIRIM OTOMATIS setelah bayar di Mayar
- Pesanan Mayar muncul di lonceng & /aktivasi — "Aktifkan sekarang" tanpa mengetik kode
- STATUS BACKEND & PENJUALAN PERTAMA (2026-10-01)
- Tombol beli ke checkout Mayar

### `fase-6-rilis.md`
- Fase 6 Bagian B — langkah 2, 3, 4 & 5 SELESAI; langkah 1 TERHALANG, jadi langkah 6 (mode 'kunci') SENGAJA BELU
- Fase 6 Bagian A (project Firebase & backend) — SELESAI
- Persiapan rilis, bagian yang mudah dulu
- FREE_GAME_IDS diisi: SATU game gratis per kelompok
- LANGKAH 6 — mode 'kunci' MENYALA & TER-DEPLOY

### `rilis-deploy.md`
- DEPLOY PRODUKSI 2026-11-21: Wajah Perasaan, Timbangan Seimbang, Kurir Kompas + pengumuman lonceng
- SD Kelas 5 & 6 (sd3) TAMPIL di produksi — draft dilepas, semua mapel "Segera hadir"
- Kebun Ilmu (IPAS sd2) jadi game GRATIS kedua SD Kelas 3 & 4
- RILIS sd2 (SD Kelas 3 & 4) DIKERJAKAN DI KODE — BELUM ke produksi
- 📣 Pengumuman rilis terpasang 2026-10-17
- ALUR DEPLOY: development dulu, baru produksi
- ✅ TAHAN "DEPLOY WEB" DICABUT 2026-10-06 (keputusan pemilik: "sudah ku merge, deploy", dikonfirmasi sesudah dii
- Runtime Cloud Functions & semua workflow dinaikkan Node 20 → 22

### `fase-awal-rencana.md`
- Rencana isi sd2: 10 game untuk SD Kelas 3 & 4 → docs/rencana-game-sd-kelas-3-4.md
- 3 referensi game baru DICATAT, BELUM diproduksi → docs/rencana-referensi-3-game.md
- Ide dari referensi game "Peta Galaksi" → docs/rencana-referensi-galaksi.md
- Fase 1 (Fondasi) — SELESAI
- Fase 2 (Engine) — SELESAI
- Deploy testing:
- Fase 3 (Migrasi Petualangan Pintar) — SELESAI
- Konsolidasi ke trunk main — SELESAI

### `aturan-lama.md`
- Bagian aturan & deploy `CLAUDE.md` versi panjang, dengan alasan lengkapnya

## Per game (`game/<id>.md`)

Nama file = id game. Pengecualian:
- `cerita-kancil-ilustrasi.md`: latar tempat & ilustrasi halaman Baca Cerita
- `sd1-tujuh-game-awal.md`: tujuh game SD Kelas 1 & 2 pertama (Hitung Hebat, Suku Kata, Ejaan Jitu, Pasangan Pintar, Jam Pintar, Tulis Huruf, Cerita Nusantara)
