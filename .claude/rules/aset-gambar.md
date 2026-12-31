---
paths:
  - "public/assets/**"
  - "src/engine/ui/items.ts"
  - "src/engine/core/mascot.ts"
  - "scripts/cut-*"
  - "scripts/trim-alpha.py"
  - "scripts/story-art.py"
  - "scripts/spot-photo/**"
  - "docs/prompt-*"
---

# Gambar & aset

Riwayat: `docs/riwayat/aset-seni.md`, `docs/riwayat/maskot.md`. Prompt per jenis gambar: `docs/prompt-*.md`.

## Memotong kiriman pemilik (pilih menurut bahannya)

| Bahan | Skrip |
|---|---|
| Stiker bergaris di latar putih | `cut-item.py` |
| Render 3D lembut (maskot) | `cut-soft.py` (`--hole=x,y`) |
| Latar sudah transparan | `trim-alpha.py` |
| Latar kotak-kotak palsu | `cut-checkerboard.py` |
| Mockup layar penuh / gradien | `cut-gradient.py` |
| Latar krem / lembar banyak item | `cut-beige.py` / `cut-item-sheet.py` |
| Ilustrasi cerita (latar dipakai) | `story-art.py`, lebar 900 |

- **Selalu tempel hasilnya di atas warna gelap/mencolok dan LIHAT** sebelum dipasang.
- Latar yang terkurung (lubang gagang, celah kaki) ditembus manual per gambar dengan `cut-holes.py --list` lalu `--hole=x,y`. Jangan diotomatiskan: sorot putih milik gambarnya sering lebih besar dari lubangnya.
- Ukuran: ikon game 320 px, item ±256–512, maskot 256. Emoji tetap diisi sebagai cadangan (`onError`).
- Isi `pic`/`art`/`item` hanya kalau berkasnya sudah ada (404 mengotori console).
- Aset masuk `public/assets` di `main`. Branch Pages bukan tempat menyimpan aset.

## Aturan isi

- Seni kendaraan menghadap KIRI, tampak samping. Warna buah tidak boleh berubah (dipakai menyortir).
- Benda yang sama jangan emoji di satu game dan bergambar di game lain. Item = satu benda; adegan penuh hanya untuk cerita (`StoryPage.art`).
- Orang di soal profesi tidak membawa alat kerjanya. Tidak ada potongan tubuh melayang.
- Seni yang titiknya diukur (anak, tanaman, wajah, mandi busa, lukisan Mata Jeli) diganti = koordinat diukur ulang, periksa dengan skrip `check-*`.
- Bendera Merah Putih, seragam sekolah/pramuka, dan lambang Garuda/sila tidak diwarnai ulang atau dikarang. Uang memakai foto SPECIMEN: nominal ditulis di bawahnya, tanda SPECIMEN jangan ditutup.
- **Logo = `public/assets/logo.svg` saja** (landing + favicon), jangan bikin salinan.
- Maskot: satu teman yang tumbuh, 20 tahap di `MASCOTS` (`mascot.ts`, satu-satunya tempat ambang). Bingkai rank digambar app, bukan di seninya. Ambang tahap lama jangan dinaikkan. Mahkota hanya tahap 12, 14 (daun), 20.
