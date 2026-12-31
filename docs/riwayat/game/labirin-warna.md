# Riwayat: labirin-warna

> Arsip apa adanya dari `CLAUDE.md` lama (dipindah 2026-12-31). Entri terbaru di atas.
> Kalau bertentangan dengan `CLAUDE.md` atau `.claude/rules/`, yang di sana yang berlaku.

- **Labirin Warna: soal warna menyebut bentuknya + 7 bangun datar baru** (2026-07-27), teruji headless 380×800 (dimainkan sampai tamat, tanpa error console & tanpa scroll horizontal):
  - **Soal warna WAJIB menyebut nama bentuknya.** Dulu "Semua bentuknya sama. Sentuh warna merah!" — anak tidak tahu sedang melihat benda apa. Sekarang `warnaQ(bentuk, warna)` → **"Semua bentuknya sama. Sentuh bintang warna merah!"** (keputusan pemilik). Terapkan prinsip yang sama kalau membuat tipe soal warna baru: sebut bentuk + warnanya.
  - **`ShapeId` bertambah 7 bangun datar**: `persegi-panjang`, `trapesium`, `segilima`, `segienam`, `layang-layang`, `bulan` (bulan sabit), `awan` — total 14 bentuk, SVG-nya di `src/engine/ui/Shape.tsx`. Alasannya referensi bentuk terasa itu-itu saja.
  - Pool varian Labirin Warna diperbanyak memakai bentuk baru itu (±110 varian di 10 slot; id slot `l1`–`l10` tidak berubah, jadi bintang lama aman). Pasangan pengecoh mirip yang baru: kotak/persegi panjang, segilima/segienam, bulan/awan. (Pasangan ketupat/layang-layang dibatalkan — lihat catatan 2026-07-28 di bawah.)

- **Bentuk yang tak familiar DIHAPUS dari Labirin Warna** (2026-07-28, keputusan pemilik), teruji headless 380×800 (6× main = 60 soal, nol bentuk terlarang, tanpa scroll horizontal & tanpa error console) + skrip validasi config (10 slot, 109 varian, nol kartu kembar tak sengaja, tiap deret pola tetap 6 sel):
  - **Belah ketupat dihapus** karena (1) di samping layang-layang keduanya tak terbedakan tanpa mengukur panjang sisi, (2) bentuknya sendiri **kurang familiar untuk anak TK**. Semua ±20 varian yang memakainya diganti bentuk yang lebih dikenal anak (lingkaran, kotak, segitiga, bintang, hati, oval, persegi panjang, bulan sabit, awan) — termasuk dua soal warna, satu soal "cari bentuk", soal "yang beda sendiri", "bentuk & warna", dan kartu pengecoh Pola Ajaib.
  - **Trapesium, segilima & segienam ikut dihapus** (keputusan pemilik di sesi yang sama): nama-nama itu materi SD, bukan TK. Tersisa **10 bentuk yang akrab untuk anak**: lingkaran, oval, kotak, persegi panjang, segitiga, bintang, hati, bulan sabit, awan, layang-layang.
  - `ShapeId` untuk keempat bentuk itu tetap ada di engine (`types.ts` + `Shape.tsx`) tapi tak dipakai game mana pun — **jangan dipakai lagi di varian baru**; aturan ini juga ditulis di komentar kepala `src/games/tk/labirin-warna.ts`.
  - Pasangan pengecoh mirip yang dipakai sekarang: kotak/persegi panjang, lingkaran/oval, bintang/hati, bulan/awan, segitiga/layang-layang.
  - `Shape.tsx` kini menandai tiap SVG dengan `data-shape="<kind>"` supaya tes headless bisa memeriksa bentuk yang tampil di layar.
