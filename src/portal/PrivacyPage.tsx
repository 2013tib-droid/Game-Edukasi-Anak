import LegalPage from '@/portal/LegalPage';

/**
 * Kebijakan Privasi — route `/privasi`, area ORANG TUA.
 *
 * ATURAN MENULIS HALAMAN INI: setiap kalimat di bawah harus bisa ditunjuk ke
 * kode yang benar-benar berjalan. Kalau suatu saat ada data baru yang
 * dikumpulkan (mis. nama anak, foto, mikrofon, pelacak), halaman ini WAJIB
 * ikut diubah di commit yang sama — kebijakan privasi yang ketinggalan lebih
 * buruk daripada tidak ada, karena ia jadi janji yang dilanggar.
 *
 * Daftar "apa yang dikumpulkan" di bawah dicocokkan ke:
 *   - email & kata sandi ......... src/auth/AuthContext.tsx (Firebase Auth)
 *   - masuk dengan Google ........ src/auth/AuthContext.tsx (loginWithGoogle)
 *   - id perangkat acak .......... src/auth/entitlements.ts (getDeviceId)
 *   - label perangkat ............ src/auth/entitlements.ts (describeDevice)
 *   - bintang per level .......... src/auth/progressSync.ts
 *   - kode aktivasi terpakai ..... functions/src/index.ts (redeemActivationCode)
 *   - hitungan percobaan gagal ... functions/src/index.ts (redeem_attempts)
 *   - penghitung kunjungan ....... functions/src/index.ts (catatStat)
 *   - hitungan game gratis ....... src/portal/stats.ts (countFreePlay) → catatStat
 *   - hitungan layar gembok ..... src/portal/stats.ts (countLock) → catatStat
 *   - statistik gabungan bintang . functions/scripts/statistik-game.mjs (dibaca pemilik, angka saja)
 *   - pesanan dari Mayar ......... functions/src/index.ts (mayarWebhook, koleksi orders)
 *   - pesanan dicocokkan ke akun .. functions/src/index.ts (myPaidOrders, claimPaidOrder)
 *   - nama sapaan anak (HP saja) . src/portal/childName.ts (localStorage, tak ke server)
 *   - ingatan kata Kapten Kata ... src/engine/core/wordVoyage.ts (localStorage pp_kata_v1, tak ke server)
 */
export default function PrivacyPage() {
  return (
    <LegalPage title="Kebijakan Privasi" updated="31 Desember 2026">
      <div className="legal-summary">
        <h2>Ringkasnya</h2>
        <ul>
          <li>
            <strong>Tidak ada iklan</strong> dan <strong>tidak ada pelacak pihak ketiga</strong>{' '}
            di mana pun, termasuk di halaman ini.
          </li>
          <li>
            <strong>Kami tidak mengumpulkan data apa pun tentang anak</strong> — tidak nama,
            tidak umur, tidak foto, tidak suara. Akunnya milik orang tua. Nama sapaan anak yang
            boleh Anda isi di menu Akun <strong>hanya tersimpan di HP itu</strong> dan tidak
            pernah dikirim ke server kami.
          </li>
          <li>
            Aplikasi ini <strong>tidak pernah meminta akses kamera, mikrofon, kontak, maupun
            lokasi.</strong>
          </li>
          <li>
            Yang benar-benar disimpan cuma empat hal: <strong>email</strong>,{' '}
            <strong>kata sandi (tersimpan teracak / hashed oleh Firebase)</strong>,{' '}
            <strong>id perangkat berupa angka acak</strong>, dan{' '}
            <strong>bintang hasil bermain</strong>.
          </li>
          <li>
            Kalau Anda membeli lewat Mayar.id, kami juga menerima <strong>nama &amp; email dari
            halaman pembayaran</strong> — hanya untuk mengirim kode aktivasi ke email itu.
          </li>
          <li>
            Kalau Anda memilih <strong>masuk dengan akun Google</strong>, kami tidak menyimpan
            kata sandi sama sekali — Google yang memeriksanya.
          </li>
          <li>
            Data tidak dijual, tidak disewakan, dan tidak dibagikan ke siapa pun untuk
            pemasaran.
          </li>
        </ul>
      </div>

      <h2>1. Siapa kami</h2>
      <p>
        “Petualangan Pintar” adalah kumpulan permainan edukasi untuk anak, dibuat dan dijalankan
        oleh seorang pengembang perorangan di Indonesia. Kebijakan ini berlaku untuk aplikasi web
        Petualangan Pintar dan halaman penjualannya.
      </p>
      <p>
        Pemrosesan data pribadi di sini mengikuti <strong>Undang-Undang No. 27 Tahun 2022
        tentang Pelindungan Data Pribadi (UU PDP)</strong>.
      </p>

      <h2>2. Data yang kami kumpulkan — dan tidak lebih dari ini</h2>
      <ul className="legal-data">
        <li>
          <b>Alamat email</b>
          Dipakai untuk masuk ke akun, mengirim tautan verifikasi, dan mengirim tautan setel
          ulang kata sandi. Hanya diberikan saat orang tua mendaftar.
        </li>
        <li>
          <b>Kata sandi</b>
          Disimpan dalam bentuk <strong>teracak (hashed)</strong> oleh layanan Firebase
          Authentication milik Google. Kami tidak pernah bisa melihat kata sandi Anda, dan tidak
          menyimpan salinannya sendiri.
        </li>
        <li>
          <b>Masuk dengan akun Google (pilihan, bukan keharusan)</b>
          Kalau Anda menekan “Masuk dengan Google”, pemeriksaan kata sandinya dilakukan Google —
          jadi <strong>tidak ada kata sandi yang dibuat maupun disimpan di sini</strong>. Yang
          diterima aplikasi ini dari Google hanya <strong>alamat email</strong> Anda, ditambah{' '}
          <strong>nama dan foto profil</strong> yang memang ditampilkan Google untuk akun itu.
          Nama dan foto tersebut <strong>tidak kami pakai, tidak kami tampilkan, dan tidak kami
          salin ke basis data kami</strong>; keduanya hanya ikut tersimpan di catatan akun
          Firebase Authentication. Kami <strong>tidak pernah</strong> meminta akses ke Gmail,
          Google Drive, kontak, maupun kalender Anda. Jalur ini sepenuhnya pilihan — mendaftar
          dengan email &amp; kata sandi biasa tetap tersedia.
        </li>
        <li>
          <b>Id perangkat berupa angka acak</b>
          Saat Anda membuka permainan berbayar, perangkat ini diberi <strong>nomor acak</strong>{' '}
          yang disimpan di browser Anda. Nomor itu dipakai untuk menghitung batas 3 perangkat per
          akun. Ini <strong>bukan</strong> sidik jari perangkat: kami tidak mengukur layar, font,
          canvas, atau apa pun tentang HP Anda. Kalau data browser dibersihkan, nomornya hilang
          dan perangkat itu terhitung baru — itulah sebabnya ada tombol “Lepas” pada daftar
          perangkat.
        </li>
        <li>
          <b>Nama perangkat yang umum</b>
          Bersama nomor acak itu disimpan satu label kasar seperti “Android · Chrome”, supaya
          Anda bisa mengenali perangkat mana yang ingin dilepas. Label ini tidak memuat nomor
          seri, nomor telepon, atau id iklan.
        </li>
        <li>
          <b>Bintang hasil bermain</b>
          Nomor level dan jumlah bintang (1–3) per level. Ini yang membuat kemajuan anak tidak
          hilang saat ganti HP. Isinya hanya angka — tidak ada nama anak, tidak ada catatan
          jawaban salah, tidak ada rekaman.
        </li>
        <li>
          <b>Kode aktivasi yang sudah dipakai</b>
          Saat kode ditukar, kami mencatat bahwa kode itu terpakai oleh akun Anda dan kapan.
          Ini bukti pembelian dan yang membuat satu kode tidak bisa dipakai dua kali.
        </li>
        <li>
          <b>Data pesanan dari platform penjualan</b>
          Saat Anda membayar di Mayar.id, Mayar mengirimkan kepada kami <strong>nama, alamat
          email, nomor pesanan, produk, dan nominal</strong> yang Anda isi di halaman
          pembayarannya. Kami memakainya hanya untuk <strong>mengirim kode aktivasi ke email
          itu</strong> dan untuk membantu bila kodenya tidak sampai. Kalau Anda masuk ke akun
          dengan <strong>email yang sama dan sudah terverifikasi</strong>, email itu juga dipakai
          untuk menampilkan &ldquo;Pembayaran diterima&rdquo; di akun Anda supaya kelompoknya bisa
          diaktifkan tanpa mengetik kode; saat itu kami mencatat akun mana yang mengaktifkan
          pesanan tersebut. Nomor HP dari halaman
          pembayaran tidak kami simpan. Data kartu dan dompet digital tidak pernah sampai ke
          kami.
        </li>
        <li>
          <b>Hitungan percobaan kode yang gagal</b>
          Kalau kode salah dimasukkan berulang kali, jumlah kegagalan per jam disimpan
          sementara. Gunanya menahan orang yang mencoba menebak kode orang lain.
        </li>
        <li>
          <b>Penghitung kunjungan yang tidak bisa dilacak</b>
          Kami menyimpan <strong>angka jumlah</strong> — misalnya berapa kali halaman depan
          dibuka hari ini. Yang bertambah hanya angkanya. Tidak ada cookie, tidak ada id
          pengunjung, tidak ada riwayat per orang, dan angka itu tidak bisa ditelusuri balik ke
          siapa pun. Supaya satu orang tidak terhitung berulang kali, browser Anda menyimpan{' '}
          <strong>tanggal hari ini</strong> saja sebagai penanda — sebuah tanggal, bukan nomor
          pengenal, dan penanda itu tidak pernah dikirim ke mana pun.{' '}
          Di area anak hanya ada dua penghitung, dengan aturan yang sama (tanpa id, tanpa
          cookie, sekali per browser per hari). Pertama, <strong>game gratis</strong>: berapa
          kali dibuka dan berapa kali ditamatkan. Kedua, <strong>layar terkunci</strong> pada
          game yang belum dibeli: berapa kali layar itu tampil, berapa kali orang tua melewati
          soal penjaganya, dan berapa kali tombol “Beli” diketuk. Yang dicatat hanya paketnya
          (misalnya “SD Kelas 1 &amp; 2”), bukan game yang diketuk anak. Permainan di dalam game
          berbayar tidak dihitung dengan cara ini.
        </li>
      </ul>

      <h3>Yang TIDAK kami kumpulkan</h3>
      <p>
        Nama anak, tanggal lahir, jenis kelamin, sekolah, foto, rekaman suara, daftar kontak,
        lokasi, nomor telepon, dan data iklan. Aplikasi ini juga tidak memuat SDK iklan, tidak
        memuat piksel media sosial, dan tidak memasang cookie pelacak.
      </p>

      <h2>3. Kenapa kami memerlukannya (dasar pemrosesan)</h2>
      <ul>
        <li>
          <strong>Untuk menjalankan perjanjian:</strong> email, kata sandi, id perangkat,
          data pesanan, dan catatan kode aktivasi — tanpa itu, akses yang Anda bayar tidak bisa diberikan atau
          dipulihkan.
        </li>
        <li>
          <strong>Kepentingan yang sah, terbatas:</strong> hitungan percobaan kode gagal (menahan
          penyalahgunaan) dan penghitung kunjungan berupa angka jumlah (mengetahui apakah
          halaman jualan, game gratis, dan layar terkuncinya berguna).
        </li>
        <li>
          <strong>Kenyamanan Anda:</strong> bintang hasil bermain dicadangkan supaya kemajuan
          anak tidak hilang saat ganti perangkat. Dari cadangan itu kami juga menghitung{' '}
          <strong>angka gabungan</strong> (misalnya berapa akun yang memainkan sebuah game)
          untuk memutuskan game mana yang perlu ditambah atau diperbaiki — tidak pernah dilihat
          per akun.
        </li>
      </ul>

      <h2>4. Di mana data disimpan, dan siapa yang ikut memprosesnya</h2>
      <p>
        Aplikasi ini memakai layanan <strong>Google Firebase</strong> (Authentication, Cloud
        Firestore, Cloud Functions, Hosting). Basis data dan fungsi servernya dijalankan di
        region <strong>Jakarta (asia-southeast2)</strong>. Layanan autentikasi Google berjalan di
        infrastruktur globalnya, sehingga sebagian pemrosesan email dapat terjadi di luar
        Indonesia. Google bertindak sebagai pemroses data atas nama kami.
      </p>
      <p>
        Kalau Anda memilih masuk dengan akun Google, proses masuknya terjadi di halaman milik
        Google. Google akan mengetahui bahwa akun itu dipakai untuk masuk ke aplikasi ini, dan
        pemrosesan di sisi mereka mengikuti kebijakan privasi Google sendiri. Anda bisa mencabut
        izin itu kapan saja lewat halaman keamanan akun Google Anda.
      </p>
      <p>
        Seperti semua layanan web, penyedia server mencatat permintaan teknis (termasuk alamat IP
        dan waktu) di log operasionalnya. Log itu milik penyedia, dipakai untuk keamanan dan
        penelusuran gangguan, dan tidak kami pakai untuk membuat profil siapa pun.
      </p>
      <p>
        Suara narasi Bahasa Indonesia <strong>sudah dibuat lebih dulu</strong> menjadi berkas
        audio biasa sebelum aplikasi diterbitkan. Saat anak bermain, tidak ada apa pun yang
        dikirim ke layanan suara — berkasnya hanya diunduh seperti gambar.
      </p>
      <p>
        Pembayaran dilakukan di platform penjualan (Lynk.id / Mayar.id), <strong>bukan di
        aplikasi ini</strong>. Kami tidak pernah menerima atau menyimpan nomor kartu, PIN, atau
        data dompet digital Anda. Data pembayaran diproses oleh platform tersebut menurut
        kebijakan mereka sendiri. Email berisi kode aktivasi dan email verifikasi akun dikirim
        dari akun Gmail kami (petualangsmart@gmail.com) melalui layanan email Google.
      </p>

      <h2>5. Yang disimpan di HP Anda sendiri</h2>
      <p>
        Beberapa hal disimpan di penyimpanan lokal browser dan <strong>tidak pernah dikirim ke
        mana pun</strong> kecuali disebut lain di atas: bintang hasil bermain, posisi “lanjutkan
        permainan”, nomor acak perangkat, pengumuman yang sudah dibaca, penanda tanggal
        penghitung kunjungan, pengaturan penguji, catatan kata bahasa Inggris yang sudah dikuasai
        (dipakai game Kapten Kata untuk memilih kata latihan), dan nama sapaan anak kalau Anda mengisinya
        (dipakai untuk sapaan “Halo, …!”, dan dihapus saat Anda menekan Keluar).
        Menghapus data situs di browser akan menghapus semuanya dari HP itu; bintang yang sudah
        tercadang tetap bisa kembali saat Anda masuk lagi.
      </p>

      <h2>6. Berapa lama disimpan</h2>
      <ul>
        <li>
          <strong>Data akun</strong> (email, kata sandi teracak, perangkat, bintang): selama akun
          masih ada.
        </li>
        <li>
          <strong>Hitungan percobaan kode gagal</strong>: dihapus segera setelah kode berhasil
          ditukar, dan jendela hitungannya hanya satu jam.
        </li>
        <li>
          <strong>Catatan kode aktivasi terpakai</strong>: disimpan sebagai bukti pembelian
          walaupun akunnya dihapus, supaya kode yang sama tidak bisa dipakai ulang oleh orang
          lain. Catatan ini bisa dipisahkan dari identitas Anda bila Anda meminta akun dihapus.
        </li>
        <li>
          <strong>Data pesanan</strong>: disimpan sebagai bukti pembelian, sama seperti catatan
          kode aktivasi, dan bisa dihapus identitasnya atas permintaan Anda.
        </li>
        <li>
          <strong>Penghitung kunjungan</strong>: hanya angka jumlah, tidak terikat siapa pun,
          jadi tidak ada yang bisa dihapus per orang.
        </li>
      </ul>

      <h2>7. Hak Anda</h2>
      <p>Sesuai UU PDP, Anda berhak:</p>
      <ul>
        <li>meminta salinan data pribadi Anda yang kami simpan;</li>
        <li>meminta data yang salah diperbaiki;</li>
        <li>meminta akun dan data pribadi Anda dihapus;</li>
        <li>menarik persetujuan dan berhenti memakai layanan ini;</li>
        <li>mengajukan keberatan atas cara data Anda diproses.</li>
      </ul>
      <p>
        Cukup hubungi kami lewat WhatsApp atau email di bawah. Permintaan penghapusan akun kami
        kerjakan secepatnya, paling lama <strong>30 hari</strong>. Perlu diketahui dengan jujur:{' '}
        <strong>menghapus akun juga menghapus akses yang sudah dibeli</strong>, dan kode aktivasi
        yang sudah terpakai tidak bisa dipakai lagi — jadi mintalah penghapusan hanya kalau Anda
        memang tidak ingin memakai layanan ini lagi.
      </p>

      <h2>8. Anak-anak</h2>
      <p>
        Aplikasi ini dibuat untuk dimainkan anak, tetapi <strong>akunnya milik orang
        tua/wali</strong> dan hanya orang dewasa yang boleh mendaftar. Kami tidak meminta anak
        memasukkan data apa pun — anak hanya mengetuk gambar dan mendengar suara. Area anak
        sengaja tidak punya link keluar, tidak punya pembelian di dalamnya, dan tidak punya
        penghitung apa pun selain angka jumlah untuk game gratis dan layar terkunci yang
        dijelaskan di bagian 2, tanpa pengenal apa pun.
      </p>
      <p>
        Kalau Anda merasa ada data anak yang masuk ke sistem kami secara tidak sengaja (misalnya
        nama anak diketik sebagai alamat email), hubungi kami dan kami hapus.
      </p>

      <h2>9. Keamanan</h2>
      <p>
        Kata sandi disimpan teracak oleh Firebase, sambungan selalu memakai HTTPS, dan aturan
        keamanan basis data disusun supaya <strong>satu akun hanya bisa membaca datanya
        sendiri</strong>. Kode aktivasi tidak bisa dibaca sama sekali dari HP. Meski begitu,
        tidak ada sistem yang benar-benar kebal; kalau terjadi kebocoran data pribadi, kami akan
        memberi tahu Anda dan pihak berwenang sebagaimana diwajibkan UU PDP.
      </p>

      <h2>10. Perubahan kebijakan ini</h2>
      <p>
        Kalau suatu saat ada yang berubah, tanggal “berlaku sejak” di atas ikut berubah. Kalau
        perubahannya besar — misalnya ada jenis data baru yang dikumpulkan — kami sampaikan lewat
        pengumuman di dalam aplikasi.
      </p>
    </LegalPage>
  );
}
