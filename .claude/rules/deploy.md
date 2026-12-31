---
paths:
  - ".github/workflows/**"
  - "vite.config.ts"
  - "firebase.json"
  - "deploy/**"
  - "scripts/check-release-build.mjs"
  - "docs/alur-deploy.md"
---

# Deploy

Langkah lengkap: `docs/alur-deploy.md`. Riwayat: `docs/riwayat/rilis-deploy.md`.

| | Workflow | Alamat | Izin |
|---|---|---|---|
| Development | "Deploy development", `ref: main`, `nama: main` | `…github.io/Game-Edukasi-Anak/development/main/` | boleh langsung |
| Produksi | "Deploy web", `dry_run: true` lalu `false` | petualanganpintar.com | **hanya kalau pemilik minta** |
| Backend | "Deploy backend", dry run dulu | Cloud Functions + rules | **hanya kalau pemilik minta** |

- Development jangan dari branch fitur (saling menimpa) dan jangan digembok. Memakai Firebase PRODUKSI, jadi data sungguhan. Link-nya jangan disebar ke pembeli.
- Fitur yang butuh function/peristiwa baru: **backend dulu, web belakangan**. Dry run tidak menangkap masalah billing/izin.
- Sebelum Deploy web, sebutkan ke pemilik semua yang ikut tayang sejak deploy terakhir.
- Build penguji hanya boleh berbase `/development/<nama>/` atau `/uji-…/` (`guardTesterBuild`); `check-release-build.mjs` menolak build penguji di produksi. Jangan lepas penjaga ini.
- Branch Pages (`claude/web-demo-html-wa4dr9`) sekarang hanya pengalih + development. **Jangan men-deploy app ke folder `app/`.** Jekyll membuang berkas berawalan `_`/`.`.
- `firebase.json` tanpa kunci `comment`. `/assets/voice` immutable; `items` & `mascot` tidak.
- Dry run juga tampil hijau "success". Pastikan langkah "Deploy ke Firebase Hosting" = success, bukan skipped, sebelum menyebutnya tayang.
- Sesudah deploy: catat nomor run + commit di `docs/STATUS.md`. HP yang masih membuka versi lama bisa memunculkan layar "tersendat"; muat ulang menyembuhkannya.
- Git Bash di Windows merusak nilai env berbentuk path; pakai PowerShell.
