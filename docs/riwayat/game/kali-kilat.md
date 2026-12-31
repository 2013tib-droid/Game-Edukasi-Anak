# Riwayat: kali-kilat

> Arsip apa adanya dari `CLAUDE.md` lama (dipindah 2026-12-31). Entri terbaru di atas.
> Kalau bertentangan dengan `CLAUDE.md` atau `.claude/rules/`, yang di sana yang berlaku.

- **Game pertama `sd2`: "Kali Kilat" (perkalian & pembagian)** (2026-09-29), `src/games/sd2/kali-kilat.ts`, terdaftar di `registry.ts`. Kelompok `sd2` masih `draft` (lihat "Penamaan Kelompok"), jadi game ini hanya terlihat di dev server & build penguji. Teruji headless Chromium (sentuhan CDP asli) pada build `VITE_LOCK_MODE=buka`; 96 varian divalidasi lewat skrip (satu jawaban benar, 3 pilihan unik, jawaban cocok dengan persamaan, nol digit di narasi):
  - **12 slot × 8 varian, `sessionLevels: 10`**: kali = tambah berulang bergambar → tabel 2/5/10 → 3&4 → 6&7 → 8&9 → kelipatan → faktor hilang → bagi rata bergambar → fakta bagi → cerita kali → cerita bagi → sifat ×0/×1/×10. Semua `tap-answer` dengan `equation` besar; NOL aset baru (gambar memakai id registry yang ada).
  - **Hasil Kali Kilat maksimal 100** (tabel 10 × 10). Batas bilangan KELOMPOK `sd2` sendiri dinaikkan ke **1.000** (keputusan pemilik 2026-09-29, lihat `docs/rencana-game-sd-kelas-3-4.md`), bukan batas 30 milik `sd1`. Pengecoh dihitung dari kesalahan khas (menjumlah alih-alih mengalikan, lompatan tabel ±1), bukan asal.
  - **Papan bergambar dibatasi 9 gambar.** Terukur: di 360×640 semua level muat tanpa scroll (6 sesi × 10 level, nol error console); versi awal dengan papan 10–12 gambar membuat kartu jawaban terdorong keluar layar. **Di 320×568 papan bergambar (slot l1 & l8) MASIH scroll 90–260 px** dan tiga kartu jawaban patah jadi dua kolom (level tanpa gambar scroll 14 px) — belum diperbaiki, sama seperti batasan 320 px yang sudah tercatat di Anggota Tubuh.
  - Kalimat "Lihat loncatan bilangannya…" sengaja BEDA dari Pola Pintar: kalimat yang dipakai dua game naik ke scope `shared` dan memindahkan file suara game lama.
  - **89 baris narasi baru (scope `kali-kilat`) BELUM dirender ke suara** — sampai workflow render dijalankan, baris itu jatuh ke suara HP. `narration-lines.json` sudah diperbarui (965 baris), nol baris lama berubah/pindah scope.
  - Skrip `extract-narration`, `check-item-ids`, `check-glyphs`, `check-body-parts` sekarang ikut menelusuri folder `src/games/sd2/`.
  - Ikon seni `pic: 'kali-kilat'` (huruf × ungu berwajah, 2026-10-07), belum masuk `FREE_GAME_IDS` (memang belum dirilis), belum ada pengumuman lonceng.
