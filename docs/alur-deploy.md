# Alur Deploy: Development dulu, baru Produksi

> Keputusan pemilik 2026-10-07: **setiap fitur/game baru WAJIB lewat jalur development dulu**,
> dicek di HP, baru dibawa ke produksi. Ikuti dokumen ini untuk semua tambahan fitur berikutnya.

## Ringkasan untuk pemilik (keputusan yang sudah diambil — jangan ditanyakan ulang)

| Keputusan | Isinya |
|---|---|
| **Satu link development** (2026-10-09) | Semua game baru/update dicek di **satu alamat**: `https://2013tib-droid.github.io/Game-Edukasi-Anak/development/main/`. Tidak ada link per game lagi. |
| **Development selalu terbuka** (2026-10-09) | Di link development **semua game langsung bisa dimainkan** — tanpa gembok, tanpa tombol 🔓/🔒, tanpa login. Pilihan "Terkunci" yang dulu tersimpan di HP diabaikan. |
| **Kunci dipasang menjelang rilis** (2026-10-09) | Kalau game `sd2` sudah hampir selesai dan mau dicoba alur belinya, pemilik cukup bilang **"pasang kunci di development"** — Claude melepas `VITE_FORCE_OPEN` di `.github/workflows/deploy-dev.yml`. |
| **Development dulu, baru produksi** (2026-10-07) | Fitur baru → link development → dicek pemilik di HP → merge → baru "Deploy web" ke petualanganpintar.com kalau pemilik bilang "deploy". |
| **Situs pembeli tidak ikut berubah** | petualanganpintar.com tetap terkunci seperti biasa; pengaturan development tidak bisa menyala di sana. |

## Dua jalur

| | Development | Produksi |
|---|---|---|
| Tombol | Actions → **"Deploy development"** (`.github/workflows/deploy-dev.yml`) | Actions → **"Deploy web"** (`.github/workflows/deploy-web.yml`) |
| Alamat | `https://2013tib-droid.github.io/Game-Edukasi-Anak/development/<nama>/` | `https://petualanganpintar.com` |
| Siapa yang buka | Pemilik / penguji saja | Pembeli |
| Jenis build | Build PENGUJI: **SEMUA game terbuka, tanpa saklar 🔓/🔒** (`VITE_FORCE_OPEN=1`, keputusan pemilik 2026-10-09 — pilihan kunci yang tersimpan di HP diabaikan), kelompok `draft` (sd2, sd3) tampil, HashRouter, `noindex` | Build RILIS: saklar mati total, kelompok `draft` tersembunyi |
| Firebase | Project produksi yang SAMA (akun, kode, bintang = data sungguhan) | Project produksi |
| Boleh dijalankan Claude? | Ya — tidak menyentuh situs pembeli | **Hanya sesudah pemilik bilang "deploy"** (dry run dulu) |

Daftar semua versi development yang sedang hidup: `https://2013tib-droid.github.io/Game-Edukasi-Anak/development/`

## SATU ALAMAT SAJA: `/development/main/` (keputusan pemilik 2026-10-09)

> *"Semua di main aja… biar ga bingung kalo ada update game."*

- **Setiap** "Deploy development" memakai **`nama: main`**, apa pun `ref`-nya. Pemilik cukup membuka satu link:
  `https://2013tib-droid.github.io/Game-Edukasi-Anak/development/main/`
- **"Deploy development" HANYA dari `ref: main` (keputusan pemilik 2026-10-12: *"jadi rancu soalnya. Ga 1 pintu"*).**
  Fitur selesai → merge ke `main` dulu → baru deploy development dari `main`. JANGAN deploy dari branch fitur.
  - Kenapa: 2026-10-12 empat branch (landing + maskot ayam, Bagi Kue, hitung pulau, ikon pulau) di-deploy bergantian
    dari branch masing-masing ke folder yang sama. Tiap deploy menghapus yang sebelumnya — maskot pagi itu hilang
    dari link tanpa ada yang sadar. Diperbaiki dengan menggabungkan keempatnya ke `main` (PR #128).
  - Merge ke `main` itu AMAN: yang menentukan situs pembeli tetap "Deploy web" (produksi), dan itu selalu ditanyakan
    ke pemilik dulu. `main` boleh berisi fitur yang masih dicek di development.
  - Kalau suatu fitur ternyata ditolak sesudah di-merge, betulkan/cabut lewat commit baru di `main` — jangan
    kembali ke deploy per branch.
- Subfolder lain (`/development/<nama>/`) tidak dipakai lagi; yang lama boleh dihapus dengan `hapus: true`.

## Langkah untuk SETIAP fitur baru

1. **Kerjakan di branch pendek dari `main`** (`claude/<fitur>`), seperti biasa (lihat "Branch & Alur Kerja" di CLAUDE.md).
2. **Uji di sesi** (typecheck, build, headless) seperti biasa.
3. **Deploy ke development dulu** — Actions → "Deploy development" → Run workflow:
   - `ref` = **selalu `main`** — fitur di-merge ke `main` dulu (keputusan pemilik 2026-10-12, lihat di atas).
   - `nama` = **selalu `main`** (keputusan pemilik 2026-10-09, lihat di atas).
   - Claude boleh menjalankannya sendiri lewat `actions_run_trigger` (`workflow_id: deploy-dev.yml`, `ref: main`, `inputs: { ref, nama }`).
4. **Kirim link ke pemilik** untuk dicek di HP. Bentuk link:
   - Beranda: `…/development/<nama>/#/portal?test=1`
   - Kelompok tertentu: `…/development/<nama>/#/kelompok/<id>?test=1` (mis. `sd2`)
   - Game tertentu: `…/development/<nama>/#/game/<id>?test=1`
   - Semua game sudah terbuka di development (tanpa saklar). Untuk mencoba alur TERKUNCI menjelang rilis: lepas `VITE_FORCE_OPEN` di `deploy-dev.yml`, lalu pakai `?test=1` + saklar 🔒.
   - **Workflow-nya dijalankan dengan `ref` = branch fiturnya juga** (bukan `main`) kalau branch itu mengubah `deploy-dev.yml` — GitHub memakai berkas workflow dari ref yang dijalankan.
   - Halaman butuh ±1–2 menit sesudah workflow hijau; minta pemilik muat ulang kalau masih versi lama.
5. **Pemilik menyetujui** → merge PR ke `main`.
6. **Produksi**: hanya kalau pemilik minta deploy — Actions → "Deploy web" dengan `dry_run: true` dulu, lalu `false`.
7. **Bersihkan** subfolder development yang sudah tak dipakai: "Deploy development" dengan `hapus: true` + `nama` yang sama. (`development/main/` boleh dibiarkan sebagai pratinjau `main` terbaru — jalankan ulang dengan `ref: main` tiap kali `main` berubah.)

## Development TIDAK BOLEH bergembok (keputusan pemilik 2026-10-10)

> *"https://…/development/main/#/portal jangan digembok. Ada beberapa sesi baru pas deploy, jadi ke gembok.
> Gembok diterapkan kalo sudah mau deploy ke production (petualanganpintar.com)."*

- Build development dibangun dengan **`VITE_LOCK_MODE: buka`** di `deploy-dev.yml`. Dulu `kunci`, jadi tiap HP/browser
  yang baru membuka link development (belum pernah menekan 🔓) melihat game bergembok — terutama game baru `sd2`
  yang justru sedang mau dicek.
- **Gembok hanya untuk produksi.** Build "Deploy web" tidak memasang `VITE_LOCK_MODE`, jadi jatuh ke
  `DEFAULT_LOCK_MODE = 'kunci'` di `src/data/access.ts`. **Jangan ubah baris itu** dan jangan pasang `buka` di `deploy-web.yml`.
- **Ditambah `VITE_FORCE_OPEN: '1'`** (keputusan pemilik 2026-10-09: *"development buka aja"*): pilihan 🔒 yang pernah
  tersimpan di HP (`pp_lock_mode_v1`, dipakai bersama seluruh `github.io`) DIABAIKAN dan saklar 🔓/🔒 disembunyikan —
  tanpa ini HP yang pernah menekan 🔒 tetap melihat gembok walau bawaannya `buka`. Hanya hidup di build penguji.
- Perubahan ini baru berlaku sesudah "Deploy development" dijalankan ulang (build lama tetap bergembok).

## Pengganti build `uji-*` lama

Build penguji manual ke folder `uji-<nama>/` (salin `dist/` sendiri ke branch Pages) **tidak dipakai lagi** —
gunakan "Deploy development". `guardTesterBuild` masih menerima base `/uji-…/` hanya supaya build lama tidak rusak.

## Penjaga yang membuat dua jalur tak bisa tertukar

- `guardTesterBuild()` (`vite.config.ts`): build penguji hanya boleh berbase `/uji-…/` atau `/development/<nama>/`.
- `scripts/check-release-build.mjs`: menolak build ber-base `/development/` atau `/uji-` dan build yang memuat `pp_test_mode_v1`.
  Workflow "Deploy web" menjalankannya; workflow "Deploy development" justru GAGAL kalau pemeriksa ini meloloskan build dev.
- Akibatnya: build development yang tersalin ke produksi akan **rusak (aset 404)**, bukan membuka semua game gratis.

## Hal yang perlu diingat

- Halaman development **PUBLIK**: siapa pun yang tahu URL-nya bisa membuka semua game lewat 🔓. Jangan sebarkan ke pembeli.
- Login/aktivasi di development memakai data **sungguhan** — jangan menukar kode aktivasi jualan di sana untuk coba-coba.
- Domain `2013tib-droid.github.io` harus ada di Firebase → Authentication → **Authorized domains** supaya "Masuk dengan Google" jalan di development.
- Sesi Claude tidak bisa membuka `github.io` (403); verifikasi dari sesi = workflow hijau + berkasnya ada di branch Pages
  (`claude/web-demo-html-wa4dr9`, folder `development/<nama>/`). Konfirmasi tampilan tetap di HP pemilik.
- Riwayat: jalur ini dibuat di PR #97 (2026-10-06); run pertama "Deploy development" #1 sukses 2026-10-07 (`development/main/`).
