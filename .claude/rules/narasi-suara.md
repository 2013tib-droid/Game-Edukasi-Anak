---
paths:
  - "src/games/**"
  - "src/engine/audio/**"
  - "scripts/*narration*"
  - "scripts/pronounce.mjs"
  - "scripts/sample-*"
  - ".github/render-request.txt"
  - "public/assets/voice/**"
---

# Narasi & suara

Alasan lengkap: `docs/riwayat/suara.md`.

## Menulis narasi

- **Angka ditulis dengan KATA** (`terbilang`, `rupiahWords` di `src/games/numbers.ts`; waktu di `src/games/time.ts`). Digit = `npm run narasi` gagal. Lambang angkanya di papan/kartu.
- Kunci file suara = isi kalimat. **Mengubah satu kata = rekaman baru.** Jangan "merapikan" kalimat lama tanpa alasan; pakai ulang kalimat yang ada.
- Kalimat yang dipakai ≥ 2 game pindah ke scope `shared`, dan file lamanya ikut pindah. Bandingkan `narration-lines.json` sebelum/sesudah.
- Teks di dalam gambar umpan balik harus sama persis dengan yang diucapkan.
- Kalimat baru dari data (bukan `narration`) harus ikut dikumpulkan `extract-narration.mjs`.

## Merender (Azure, hanya lewat GitHub Actions)

1. `npm run narasi` → `scripts/narration-lines.json`.
2. Tambah permintaan di paling atas `.github/render-request.txt`, push. Workflow meng-commit mp3 ke branch itu: `git pull --no-rebase` sebelum push berikutnya.
   - `only: <scope>` / `redo: lafal` / `redo: <kata>` harus di AWAL barisnya sendiri. **Yang dipakai adalah baris pertama di seluruh file**, jadi hapus perintah milik render lama.
   - Ada baris pindah scope → jangan pakai `only:`.
3. Render selesai terlalu cepat = perintahnya tidak terbaca; baca log "Baca permintaan render".

- Suara: `id-ID-Gadis:DragonHDLatestNeural` −15% untuk soal, `id-ID-ArdiNeural` −8% untuk cerita, `en-US-JennyNeural` −15% untuk kata Inggris. Dipilih dengan telinga; angkanya jangan disamakan.
- Lafal e taling/pepet: `scripts/pronounce.mjs`. **Kalau ragu jangan didaftarkan**, dengarkan dulu hasilnya. Perubahan lafal butuh `redo:`.
- Jangan menghapus `manifest.json`. Nama folder aset jangan diawali `_`.
- Hapus `sample-suara/` SESUDAH merge, tanpa menyentuh `sample-request.txt`.

## Bunyi di engine

- **iPhone senyap membisukan WebAudio.** Bunyi yang wajib terdengar lewat elemen `<audio>` (render ke klip WAV dulu). WebAudio langsung hanya cadangan.
- Satu antrean untuk semua suara, satu elemen `<audio>` dipakai ulang. `speak()` memotong, `speakNext()` mengantre. Efek bunyi memakai elemen sendiri supaya tak memotong narasi.
- Rekaman tak ada → jatuh ke suara HP. Tak boleh ada jalur yang berakhir tanpa bunyi.
