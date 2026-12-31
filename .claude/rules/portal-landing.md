---
paths:
  - "src/portal/**"
  - "src/app/**"
  - "src/data/**"
  - "index.html"
---

# Landing, portal, lonceng

Riwayat: `docs/riwayat/portal-landing.md`, `docs/riwayat/statistik.md`.

## Landing (`/`, `LandingPage.tsx`) — fitur tetap, jangan dihapus atau di-bypass

- Portal anak di `/portal`. Tiap klaim di landing harus benar terhadap kode; jumlah game dihitung dari registry.
- Harga muncul di landing dan `priceLabel` (`groups.json`): samakan keduanya. Link beli hanya di `src/data/purchase.ts` (link `/pl/…`), kontak hanya di `src/data/contact.ts`.
- Kartu di landing rata tengah dan satu keluarga; kelompok yang belum dijual tanpa tombol beli.
- "Hubungi Kami": WhatsApp + email, tombol kecil, tanpa janji waktu balasan, landing & area orang tua saja.

## Portal & mapel

- Tampilan milik sendiri "rak buku tulis" (`Notebook.tsx`), judul papan kayu (`SignTitle`), latar `Scene` per kelompok. **Jangan kembali ke kartu gradien + pil tag + tombol "Mulai Belajar"**: itu salinan situs orang lain.
- Buku hanya label + nama, tanpa deskripsi. Teks & balon jangan putih/kecil. Mapel bergame satu langsung membuka gamenya (`subjectPath`).
- Nama sapaan anak hanya di localStorage HP itu.

## Gerbang orang tua & layar gembok

- `ParentGate` (lewat `createPortal`) menjaga tombol akun, lonceng, dan layar jualan. Lolos tidak diingat.
- `LockScreen`: lapis anak tanpa harga & link; harga + beli hanya di lapis orang tua.
- Tombol akun diputuskan di dalam `TopBar` (`user ? 'Akun' : 'Orang Tua'`), tidak digambar selama `loading`.

## Lonceng (`src/data/announcements.ts`)

- Tambah entri di atas. `id` unik, tidak diubah, tidak dipakai ulang.
- `audience`: `'semua'` (bawaan; game baru & promo) · `'pembeli'` · id kelompok. Pemilik bilang "khusus pembeli" → `'pembeli'`.
- Pengumuman dipasang menjelang Deploy web, tidak untuk yang masih `draft`.

## Statistik (`stats.ts`)

- Hanya angka jumlah, tanpa cookie/id. Yang diizinkan di area anak cuma `countFreePlay` (game gratis) dan `countLock`. **Penghitung lain di area anak dilarang** tanpa keputusan pemilik.
- Peristiwa baru harus ada di `ALLOWED_EVENTS` functions dan backend di-deploy lebih dulu.

## Jebakan CSS

- `.topbar` ber-`backdrop-filter`: elemen `position: fixed` di dalamnya cuma menutupi header.
- Halaman eager (`NotFoundPage`, `ErrorBoundary`, splash) jangan memakai kelas dari `engine.css`.
