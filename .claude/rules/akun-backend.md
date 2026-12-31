---
paths:
  - "src/auth/**"
  - "functions/**"
  - "firestore.rules"
  - "src/data/access.ts"
  - "src/data/purchase.ts"
  - "src/portal/PrivacyPage.tsx"
  - "src/portal/TermsPage.tsx"
  - "src/portal/useGameAccess.ts"
---

# Akun, akses, pembayaran, backend

Riwayat: `docs/riwayat/akun-akses.md`, `docs/riwayat/pembayaran-kode.md`, `docs/riwayat/fase-6-rilis.md`. Langkah pemilik: `docs/kirim-kode-otomatis.md`, `docs/cetak-kode-di-pc.md`.

## Akses

- Yang mengikat: `users/{uid}.groups`, hanya ditulis Cloud Function. Diperiksa tiap game diluncurkan (`useGameAccess`), sebelum `meta.load()`; jangan dibalik. Game gratis tidak menyentuh jaringan.
- Maks. 3 perangkat; penolakan membawa daftar perangkat supaya bisa dilepas.
- Saklar penguji mati total di build produksi (`TEST_TOGGLE_ALLOWED`).
- Batas yang disadari: chunk config tetap file statis. Menutupnya = keputusan arsitektur yang belum diambil.
- Pakai **`firebase/firestore/lite`**, di-lazy-load lewat `getFirebase()`. App harus tetap jalan tanpa `.env`.

## Login

- Email + kata sandi DAN Google hidup berdampingan. **Jalur email tidak boleh dihapus** (Google menolak browser di dalam WhatsApp/TikTok). Tombol Google satu komponen; pindah halaman menunggu `user` muncul.
- Email terverifikasi = syarat menukar kode, BUKAN syarat bermain atau mendaftarkan perangkat. Sesudah `reload()` perlu `getIdToken(true)`.
- Lupa kata sandi: jawaban sama untuk email terdaftar atau tidak.
- Bintang: localStorage sumber utama, Firestore cadangan, **digabung maksimum per level di kedua arah**, jangan ditimpa. Satu akun = satu kumpulan bintang.

## Kode & Mayar

- Kode `K7P-M4X` (6 karakter tanpa I L O 0 1). Aman karena rem 10 gagal/jam/akun; rem dilonggarkan = panjang kode ditinjau ulang. Kolom input jangan memotong kode format lama. `normalizeCode()` harus sama dengan generator.
- "Kode tidak ada" dan "sudah dipakai" dijawab sama. Kode bocor ditandai terpakai (`revoke-codes.mjs`), tidak dihapus. Generator memakai `create()`, bukan `set()`.
- `mayarWebhook`: header `X-Callback-Token`, idempoten per id transaksi, membuat satu kode baru per pesanan. Produk tak dikenal → tidak dibuatkan kode, ditangani manual. Nama produk SD wajib menyebut kelasnya.
- Pesanan dicocokkan lewat email dari ID token yang terverifikasi, tidak pernah dari data HP. Kode tidak dikirim ke HP lewat jalur lonceng.

## Functions & rules

- Region `asia-southeast2`, sama di client. Runtime Node 22.
- Jangan melempar `HttpsError` di dalam `runTransaction`.
- `activation_codes`, `orders`, `config`, `stats`, `redeem_attempts`, `verify_mail` tertutup dari client. Aturan `update` user memakai `diff().affectedKeys()`; jangan kembali ke perbandingan `==`.
- Kalimat di Privasi harus bisa ditunjuk ke kode yang jalan.
