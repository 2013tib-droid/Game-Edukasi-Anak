# Riwayat: pasangan-pintar

> Arsip apa adanya dari `CLAUDE.md` lama (dipindah 2026-12-31). Entri terbaru di atas.
> Kalau bertentangan dengan `CLAUDE.md` atau `.claude/rules/`, yang di sana yang berlaku.

- **Seni profesi (Batch 7) + gambar di kotak drag & drop dibesarkan** (2026-09-05, aset dari pemilik; keputusan pemilik untuk memperbaiki ukurannya), teruji headless Chromium di build produksi 360×640, 380×800 & 820×1180:

  **Batch 7 LENGKAP 13/13** (`chef`, `teacher`, `pan`, `stethoscope`, `doctor`, `farmer`, `hoe`, `police-officer`, `firefighter`, `mechanic`, `brush`, `painter`, `wrench`). `police-officer` sengaja BUKAN `police` — id itu sudah dipakai untuk MOBIL polisi. Sejak batch ini `node scripts/check-item-ids.mjs` **bersih total** untuk pertama kalinya: `wrench.webp` sudah dirujuk config sejak 2026-09-03 tapi filenya baru ada sekarang.

  **LUBANG DI DALAM BENDA harus ditembus manual.** Lubang ring kunci pas itu latar yang TERKURUNG garis luar, jadi flood fill `cut-item.py` tak menjangkaunya dan ia tetap **putih opak** — di kotak yang latarnya krem-merah muda itu tampak sebagai bercak putih. Perbaikannya: tembus komponen terang terkurung TERBESAR saja (sorotan putih kecil di badan kunci harus selamat), pola yang sama dengan daftar `HOLES` di `cut-item-sheet.py` — **sengaja per item, jangan diotomatiskan**. **Selalu tempel hasil potong di atas warna mencolok dulu**; di atas kertas putih cacat ini sama sekali tak kelihatan, dan itulah sebabnya ia nyaris lolos.

  **Batch ini membereskan TIGA soal yang keliru, bukan cuma mempercantik.** Ketiganya lahir dari memakai emoji sebagai pengganti sementara, dan ketiganya baru ketahuan saat gambarnya datang:
  - kartu montir dulu memakai gambar kunci **PINTU** (sudah diperbaiki 2026-09-03, tinggal menunggu filenya);
  - petani dipasangkan dengan **"sawah"** — itu TEMPAT kerja, bukan alat, padahal narasinya berbunyi "tarik setiap orang ke ALAT KERJANYA". Sekarang petani ↔ **cangkul**;
  - kotak pelukis berlabel **"kuas"** tapi emojinya 🎨 (**PALET**) — dua benda berbeda. Sekarang seni kuas, emoji cadangannya dibetulkan ke 🖌️.
  **Kalau menambah pasangan profesi baru, periksa dulu emojinya benar-benar benda yang disebut labelnya** — emoji alat kerja sangat sedikit, jadi godaan memakai yang "mirip" besar.

  **Kebocoran jawaban: orangnya tidak boleh MEMBAWA alatnya.** Emoji 🧑‍🔧 menggenggam kunci pas sementara kotaknya berlabel "kunci pas" — anak mencocokkan gambar ke gambar tanpa tahu apa itu montir. Seni barunya tidak memegang apa pun; itu sebabnya prompt batch 7 memuat "tanpa memegang alat". **Pengecualian yang disadari: `doctor` MEMAKAI stetoskop di leher** dan pasangannya memang stetoskop — pemilik memilih memakainya dulu karena emoji lamanya juga begitu (jadi bukan kemunduran). Kalau nanti diganti, prompt-nya tambahkan "tanpa stetoskop di leher".

  **Gambar di kotak tujuan Pasangan Pintar dulu cuma 42px.** `match()` tidak memasang `pictureTargets`, jadi gambar alat memakai ukuran LABEL (aturan yang dibuat untuk titik warna keranjang Pasar Buah) — padahal di sini gambar itu SOALNYA. Terukur di HP 380: alat 42px, kartu orang 68px, kartu emoji **85×72**. Jadi seni yang justru jadi pertanyaan tampil paling kecil di layar. Sekarang `match()` memasang `pictureTargets: true` → alat **80px** (76 di HP 360, 112 di tablet).

  **`.dd-img` diukur TINGGInya, lebarnya ikut gambar** (`height: clamp(62px, 19vw, 92px); width: auto`). Kotak persegi yang lama meng-*letterbox* gambar potret: orang setengah badan jadi 37px lebar di dalam kotak 68px, berdampingan dengan emoji 85px. **JANGAN dibalik jadi `width` tetap + `height: auto`** — itu jebakan lama (2026-08-04) yang membuat gambar lonjong 25% lebih tinggi dari emoji dan melempar HP kecil ke scroll. Tinggi tetap dipatok karena itu sumbu yang bisa menyebabkan scroll; yang dilepas hanya lebarnya.

  **`labelClass()` di `DragDrop.tsx` — nama panjang di kotak dikecilkan bertingkat** (≤9 huruf 20px · ≤12 huruf 17px · 13+ huruf 15px). Kotak yang labelnya turun DUA baris tumbuh 12px, dan itu yang membuat HP 360×640 scroll begitu kotaknya ikut membesar. Tinggi diambil dari NAMA, bukan dari gambarnya — gambarnya soal, namanya cuma keterangan. Pola yang sama dengan `wordClass()` & `mainTextClass()`: **kalau menambah nama panjang, jangan menambal dengan CSS baru.**
  - **Ambangnya 12, bukan 13** — terukur: "tempat sampah" pada 17px memakan **150px** sementara ruang di dalam kotak juga **150px**, jadi tetap pecah dua baris. Pada 15px ia muat satu baris.
  - `.dd-targets--pic` margin-bawah 8px → **4px** dengan alasan yang sama (pelajaran yang sama seperti `.dd-targets` 24px→16px dulu).

  **Cara mengujinya (dipakai di sesi ini, pakai lagi):** level drag & drop yang letaknya di tengah game tak terjangkau dari level 1. Alih-alih menyelesaikan level satu per satu, **seed `localStorage` `pp_session_v1`** dengan `picks` + `index` lalu tekan "Lanjut Level" — mekanisme "lanjutkan permainan" yang memang sudah ada. Begitulah level keranjang Pasar Buah (slot ke-6 & 7) bisa diukur satu per satu.

  **Angka verifikasinya** (semuanya di build produksi, bukan dev server): Pasangan Pintar 10 level drag-drop × 3 ukuran layar, Pasang Kata 12 level × 3 ukuran, Pasar Buah **8 level keranjang** (termasuk yang 4 keranjang, level paling ketat di app) × 2 ukuran — **nol scroll tegak maupun mendatar, nol error console**. `npm run narasi` nol baris berubah di seluruh sesi ini (label kotak tidak pernah dinarasikan), jadi **nol render Azure**.

  **JEBAKAN yang kena di sesi ini:** membesarkan kotak (110→116) membuat HP 360×640 scroll **2px**, lalu label dua baris di slot "Benda & tempatnya" menambah **10px** lagi. Dua-duanya cuma ketahuan karena diukur di HP terkecil dengan varian TERBURUK (nama terpanjang), bukan dari varian yang kebetulan muncul. **Ukur varian terburuk, jangan yang pertama keluar dari undian.**
