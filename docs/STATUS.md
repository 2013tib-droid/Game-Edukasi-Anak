# Status terkini

> Hanya keadaan SEKARANG, maksimal 1 halaman. Ganti barisnya, jangan menumpuk riwayat. Untuk deploy, riwayat Actions lebih dipercaya daripada catatan ini.
> Diperbarui: 2026-12-31

## Yang tayang

| | Terakhir | Commit |
|---|---|---|
| Situs (Deploy web) | 2026-12-31, run 52895031942 (#59) | `d63afff` |
| Backend (Deploy backend) | 2026-12-31, run 52888734690 (#22) | `47c3e94` (functions & rules belum berubah lagi sejak itu) |
| Narasi | 3.005/3.005 baris punya rekaman | render #81–#85 |

- Dijual: `tk`, `sd1`, `sd2`. `sd3` cuma "Segera hadir".
- Jumlah game: TK 16 · SD 1-2 17 · SD 3-4 20. Semuanya sudah punya ikon seni. SD 5-6: 11 game `draft` (Kotak Misteri, Bengkel Listrik, Racik Rasa, Robot Gudang, Meja Redaksi, Kapal Penjelajah, Toko Diskon, Sandi Rahasia, Irama Kembar, Gerbang Logika, Kota Kubus); semuanya sudah punya ikon seni kecuali Meja Redaksi, Kapal Penjelajah, Toko Diskon, Sandi Rahasia, Irama Kembar, Gerbang Logika & Kota Kubus.
- Mode kunci menyala di produksi, development terbuka.

## Belum beres

- [ ] **Kotak Misteri (`sd3`, `draft`)**: belum dicek pemilik di HP, suaranya belum didengar. Sebelum `draft` dihapus: Deploy backend dulu (`ALLOWED_EVENTS` bertambah `main_/tamat_kotak-misteri`).
- [ ] **Bengkel Listrik (`sd3`, `draft`)**: belum dicek pemilik di HP, suaranya belum didengar. Seri/paralel = pengayaan, bukan "sesuai Kurikulum Merdeka".
- [ ] **Racik Rasa (`sd3`, `draft`)**: belum dicek pemilik di HP, suaranya belum didengar.
- [ ] **Robot Gudang (`sd3`, `draft`)**: belum dicek pemilik di HP, suaranya belum didengar. KALAU/ULANGI/penghitung = pengayaan, bukan "sesuai Kurikulum Merdeka".
- [ ] **Meja Redaksi (`sd3`, `draft`)**: belum dicek pemilik di HP, suaranya belum didengar, ikonnya masih 📰 (prompt siap di `docs/prompt-ikon-game.md`). Dua sumber bertentangan & kredibilitas sumber = pengayaan, bukan "sesuai Kurikulum Merdeka".
- [ ] **Kapal Penjelajah (`sd3`, `draft`)**: belum dicek pemilik di HP, suaranya belum didengar. Ikon seni menunggu gambar pemilik (prompt di `docs/prompt-ikon-game.md`). Hanya level 1–2 yang "sesuai Kurikulum Merdeka", sisanya pengayaan.
- [ ] **Toko Diskon (`sd3`, `draft`)**: belum dicek pemilik di HP, suaranya belum didengar. Ikon seni menunggu gambar pemilik (prompt di `docs/prompt-ikon-game.md`). Diskon & untung-rugi TIDAK disebut di CP SD: tulis "penerapan soal uang", bukan "sesuai Kurikulum Merdeka".
- [ ] **Sandi Rahasia (`sd3`, `draft`)**: belum dicek pemilik di HP, suaranya belum didengar. Ikon seni menunggu gambar pemilik (prompt di `docs/prompt-ikon-game.md`). Biner & sandi seluruhnya pengayaan, bukan "sesuai Kurikulum Merdeka".
- [ ] **Irama Kembar (`sd3`, `draft`)**: belum dicek pemilik di HP, suaranya belum didengar (terutama cara "KPK" & "FPB" dibaca). Ikon seni menunggu gambar pemilik (prompt di `docs/prompt-ikon-game.md`). Pohon faktor & KPK tiga bilangan = pengayaan, bukan "sesuai Kurikulum Merdeka".
- [ ] **Gerbang Logika (`sd3`, `draft`)**: belum dicek pemilik di HP, suaranya belum didengar. Ikon seni menunggu gambar pemilik (prompt di `docs/prompt-ikon-game.md`). Hanya level 1 yang "sesuai Kurikulum Merdeka", sisanya pengayaan.
- [ ] **Kota Kubus (`sd3`, `draft`)**: belum dicek pemilik di HP (terutama kelancaran memutar gedung), suaranya belum didengar. Ikon seni menunggu gambar pemilik (prompt di `docs/prompt-ikon-game.md`). Hanya level 1–4 yang "sesuai Kurikulum Merdeka", sisanya pengayaan.
- [ ] Bengkel Gerabah belum dicek pemilik di HP; suaranya (cobek, gentong, tempayan) belum didengar.
- [ ] Angka statistik gembok & game gratis di server sungguhan belum pernah dilihat.
- [ ] Build demo itch.io belum dibuat.

## Menunggu keputusan pemilik

- Masa refund 7 hari di halaman Ketentuan masih usulan.
- 3 ide game dari referensi: `docs/rencana-referensi-3-game.md`. **Jangan mulai sebelum pemilik bilang "kerjakan".**
- **SD Kelas 5 & 6 (`sd3`)**: `docs/rencana-game-sd-kelas-5-6.md`. Keputusan bagian 6 sudah dijawab, Kotak Misteri, Bengkel Listrik, Racik Rasa, Robot Gudang, Meja Redaksi, Kapal Penjelajah, Toko Diskon, Sandi Rahasia, Irama Kembar, Gerbang Logika & Kota Kubus sudah dibuat, 5 game lain belum (tanya dulu). Mapel Koding & Logika hanya tampil di development (`draft`). Baca koreksi kurikulum di bagian 2 sebelum memilih materinya. Misi Robot sebagian isinya sudah jadi Robot Gudang.
- Ditunda: Misi Robot. Jelajah Kampung (IPAS) belum dibuat, sebagian isinya sudah jadi Kurir Kompas: tanya dulu.
- Waktu Tepat: kalender & konversi hari–minggu belum dibuat.
- `firebase-functions` versi lama; naik versi = perubahan tersendiri.
