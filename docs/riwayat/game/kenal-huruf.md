# Riwayat: kenal-huruf

> Arsip apa adanya dari `CLAUDE.md` lama (dipindah 2026-12-31). Entri terbaru di atas.
> Kalau bertentangan dengan `CLAUDE.md` atau `.claude/rules/`, yang di sana yang berlaku.

- **Pembagian tugas Kenal Huruf vs Taman Huruf** (2026-07-27), teruji headless 380×800 (tiap game dimainkan sampai tamat, tanpa error console & tanpa scroll horizontal):
  - **Kenal Huruf = soal pasangan huruf besar↔kecil**, 26 slot (A–Z) × 2 tipe varian: besar→kecil ("Ini huruf besar F. Mana huruf kecilnya?") dan kecil→besar. `sessionLevels: 8` → 8 huruf acak per sesi, tanpa pengulangan huruf. Id slot `h{L}`, kecuali A/B/M/S/E memakai id lama `l1`–`l5` supaya bintang lama tetap terpakai.
  - **JANGAN buat soal tipe "Mana huruf F?"** (keputusan pemilik, 2026-07-27): huruf jawabannya ikut tertulis di kalimat soal tepat di atas kartu, jadi anak tinggal mencocokkan bentuk tanpa mengenal hurufnya. Prinsip umum: teks/narasi soal tidak boleh memuat jawabannya — tunjukkan satu bentuk huruf sebagai gambar, tanyakan bentuk lainnya.
  - **Taman Huruf = soal benda saja** (lihat gambar → huruf pertama, lalu susun kata). Slot "cocokkan huruf besar/kecil" DIPINDAH ke Kenal Huruf. 7 slot: benda sehari-hari, hewan, makanan & buah, alam & rumah, kendaraan & mainan, susun kata 4 huruf, susun kata 5 huruf — masing-masing 8–12 varian.
  - Tabel huruf mirip + `letterChoices()` + `cap()` pindah ke modul bersama `src/games/tk/letters.ts` (dipakai kedua game). Dua tabel pengecoh: `LOOK` untuk kartu HURUF BESAR (B/D/P, M/N/W) dan `LOOK_LOWER` untuk kartu huruf kecil (b/d/p/q, a/e/o, n/m/r) — pasangan yang tertukar memang beda per bentuk. Default 3 kartu supaya muat satu baris di HP.
