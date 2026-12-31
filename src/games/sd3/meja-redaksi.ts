import type { GameConfig, GameLevel, LevelStamp } from '@/engine/core/types';
import { bareWord, type NewsChoice, type NewsFault, type NewsSource, type NewsStep, type NewsTask } from '@/engine/core/newsDesk';

/**
 * "Meja Redaksi" (SD Kelas 5 & 6, `sd3`, Bahasa Indonesia) — menafsirkan &
 * menilai bacaan sebagai editor koran sekolah (docs/rencana-game-sd-kelas-5-6.md
 * bagian 4 no. 5). Rancangan 9 slot disetujui pemilik 2026-12-31; dicocokkan
 * dengan dokumen resmi:
 * - CP Fase C (BSKAP 046/H/KR/2025): "menganalisis informasi serta nilai-nilai
 *   dalam teks", kosakata denotatif & konotatif;
 * - Inggris Year 5–6: fakta vs pendapat, simpulan berbukti;
 * - PIRLS 2021: menilai judul, kelengkapan, keberpihakan, sumber;
 * - PENGAYAAN: dua sumber bertentangan & kredibilitas sumber (CP Fase D).
 *
 * SLOT (urutan TETAP, tanpa `sessionLevels`: sulitnya bertahap)
 *   l1 judul · l2 yang belum ditulis · l3 kalimat melenceng · l4 pendapat ·
 *   l5 simpulan & bukti (3 kisah bernilai, 3 kabar) · l6 dua catatan ·
 *   l7 sumber terkuat · l8 kata yang adil (Tantangan) ·
 *   l9 MISI: naskah layak → betulkan catatan → judul
 *
 * MENULIS VARIAN BARU
 * - Isi berita tidak dibacakan, jadi boleh berangka. Petunjuk tanpa digit.
 * - Judul/simpulan yang benar jangan selalu yang terpanjang.
 * - Kalimat melenceng wajib memakai kata yang juga ada di beritanya.
 * - Pendapat tanpa penanda "menurutku"; selalu ada satu fakta yang terdengar
 *   menilai ("terbesar di kecamatan") sebagai jebakan.
 * - Baris catatan yang TIDAK bertentangan harus sungguh searti.
 */

type Level = GameLevel<'news-desk'>;
type Step = NewsStep & { say: string };

const STAMP: Record<string, LevelStamp> = {
  l1: { emoji: '📰', label: 'Judul' },
  l2: { emoji: '❓', label: 'Lengkap' },
  l3: { emoji: '✂️', label: 'Rapi' },
  l4: { emoji: '💬', label: 'Pendapat' },
  l5: { emoji: '🔎', label: 'Bukti' },
  l6: { emoji: '📝', label: 'Catatan' },
  l7: { emoji: '🎙️', label: 'Sumber' },
  l8: { emoji: '⚖️', label: 'Adil' },
  l9: { emoji: '🗞️', label: 'Terbit' },
};

function fail(msg: string): never {
  throw new Error(`Meja Redaksi: ${msg}`);
}

function cards(where: string, list: NewsChoice[]): void {
  if (list.length !== 3) fail(`${where}: ${list.length} pilihan`);
  if (list.filter((c) => !c.fault).length !== 1) fail(`${where}: harus tepat satu yang benar`);
  if (new Set(list.map((c) => c.text)).size !== 3) fail(`${where}: pilihan kembar`);
}

function verify(t: NewsTask): void {
  const at = (n: number, list: string[], where: string) => {
    if (!list[n]) fail(`${where}: baris ${n} tidak ada`);
  };
  switch (t.kind) {
    case 'title':
      return cards(t.lines[0]!, t.choices);
    case 'worthy':
      return cards('naskah', t.choices);
    case 'source':
      return cards(t.ask, t.sources);
    case 'ask': {
      if (t.choices.filter((c) => c.at === undefined).length !== 1) fail(`${t.title}: tepat satu yang belum ditulis`);
      return t.choices.forEach((c) => c.at !== undefined && at(c.at, t.lines, t.title));
    }
    case 'cut':
      return at(t.out, t.lines, t.title);
    case 'opinion':
      if (t.opinions.includes(t.trap)) fail(`${t.title}: jebakannya bukan fakta`);
      return [...t.opinions, t.trap].forEach((i) => at(i, t.lines, t.title));
    case 'infer':
      cards(t.title, t.claims);
      return t.proof.forEach((i) => at(i, t.lines, t.title));
    case 'clash':
      if (t.a.length !== t.b.length) fail(`${t.title}: catatan tak sejajar`);
      return at(t.clash, t.a, t.title);
    case 'fair': {
      cards(t.sentence, t.choices);
      if (t.sentence.split(' ').filter((w) => bareWord(w) === t.word).length !== 1) fail(`"${t.word}" harus muncul sekali`);
    }
  }
}

function level(steps: Step[], challenge?: boolean): Level {
  for (const s of steps) {
    verify(s.task);
    if (/\d/.test(s.say)) fail(`petunjuk berangka: ${s.say}`);
  }
  const [{ say, task }, ...rest] = steps as [Step, ...Step[]];
  return { id: '', narration: say, data: { steps: [{ task }, ...rest], ...(challenge ? { challenge } : {}) } };
}

function slot(id: string, ...variants: Level[]): Level[] {
  if (variants.length !== 6) fail(`${id} harus 6 varian, ada ${variants.length}`);
  return variants.map((v) => ({ ...v, id, stamp: STAMP[id] }));
}

/* ---------- pembuat langkah ---------- */

const headline = (lines: string[], right: string, narrow: string, absent: string): Step => ({
  say: 'Pilih judul yang mewakili seluruh beritanya.',
  task: { kind: 'title', lines, choices: [{ text: right }, { text: narrow, fault: 'narrow' }, { text: absent, fault: 'absent' }] },
});

const ask = (title: string, lines: string[], missing: string, answer: string, ...known: [string, number][]): Level =>
  level([
    {
      say: 'Berita ini belum lengkap. Apa yang perlu ditanyakan?',
      task: { kind: 'ask', title, lines, answer, choices: [{ text: missing }, ...known.map(([text, at]) => ({ text, at }))] },
    },
  ]);

const cut = (title: string, out: number, ...lines: string[]): Level =>
  level([{ say: 'Satu kalimat melenceng dari topik. Coret kalimat itu!', task: { kind: 'cut', title, lines, out } }]);

const opinion = (title: string, opinions: number[], trap: number, ...lines: string[]): Level =>
  level([{ say: 'Pindahkan semua pendapat ke kolom Suara Pembaca.', task: { kind: 'opinion', title, lines, opinions, trap } }]);

const infer = (say: string, title: string, proof: number[], lines: string[], right: string, ...wrong: [string, string]): Level =>
  level([
    {
      say,
      task: { kind: 'infer', title, lines, proof, claims: [{ text: right }, ...wrong.map((text) => ({ text, fault: 'noproof' as const }))] },
    },
  ]);
const TRAIT = 'Seperti apa sifat tokoh di kisah ini?';
const SUM = 'Apa yang bisa disimpulkan dari tulisan ini?';

const notes = (
  title: string,
  clash: number,
  a: string[],
  b: string[],
  proof?: { from: string; text: string; right: 'a' | 'b' },
): Step => ({
  say: 'Dua catatan ini bertentangan. Tandai satu baris di tiap catatan.',
  task: { kind: 'clash', title, a, b, clash, ...(proof ? { proof } : {}) },
});

const source = (question: string, ...sources: [string, string, NewsFault?][]): Level =>
  level([
    {
      say: 'Buka ketiganya, lalu pilih sumber yang paling kuat.',
      task: { kind: 'source', ask: question, sources: sources.map(([from, text, fault]): NewsSource => ({ from, text, ...(fault ? { fault } : {}) })) },
    },
  ]);

const fair = (fact: string, sentence: string, word: string, right: string, ...wrong: [string, NewsFault][]): Level =>
  level(
    [
      {
        say: 'Ada satu kata yang memihak. Sentuh kata itu!',
        task: { kind: 'fair', fact, sentence, word, choices: [{ text: right }, ...wrong.map(([text, fault]) => ({ text, fault }))] },
      },
    ],
    true,
  );

const worthy = (right: string, ...wrong: [string, NewsFault][]): Step => ({
  say: 'Naskah mana yang layak terbit?',
  task: { kind: 'worthy', choices: [{ text: right }, ...wrong.map(([text, fault]) => ({ text, fault }))] },
});

const config: GameConfig<'news-desk'> = {
  id: 'meja-redaksi',
  group: 'sd3',
  title: 'Meja Redaksi',
  emoji: '📰',
  template: 'news-desk',
  hints: true,
  project: { title: 'Koran Sekolah' },
  levels: [
    slot(
      'l1',
      level([
        headline(
          ['Siswa kelas 5 mengumpulkan botol bekas selama sebulan.', 'Botol itu dijual ke pengepul.', 'Uangnya dibelikan 20 bibit pohon.', 'Kini bibitnya tumbuh di halaman sekolah.'],
          'Botol Bekas Jadi Bibit Pohon',
          'Siswa Menjual Botol',
          'Sekolah Kami Terbersih Se-Kota',
        ),
      ]),
      level([
        headline(
          ['Perpustakaan sekolah kini buka sampai sore.', 'Dulu ruangan itu tutup pukul 12.00.', 'Pengunjungnya naik dua kali lipat.', 'Rak komik paling sering didatangi.'],
          'Buka Lebih Lama, Perpustakaan Ramai',
          'Rak Komik Sering Didatangi',
          'Perpustakaan Punya Gedung Baru',
        ),
      ]),
      level([
        headline(
          ['Selokan di depan sekolah tersumbat daun.', 'Air meluap ke jalan setiap hujan.', 'Sabtu lalu, siswa dan warga membersihkannya.', 'Kemarin hujan deras, jalan tetap kering.'],
          'Selokan Bersih, Jalan Bebas Banjir',
          'Daun Menyumbat Selokan',
          'Warga Membangun Jembatan Penyeberangan',
        ),
      ]),
      level([
        headline(
          ['Kantin sekolah berhenti memakai plastik.', 'Nasi kini dibungkus daun pisang.', 'Minuman dijual dengan gelas cuci ulang.', 'Sampah kantin berkurang separuh.'],
          'Kantin Lepas dari Plastik',
          'Nasi Dibungkus Daun Pisang',
          'Harga Makanan Kantin Turun',
        ),
      ]),
      level([
        headline(
          ['Tim angklung sekolah hampir bubar tahun lalu.', 'Anggotanya tinggal empat orang.', 'Mereka lalu mengajak adik kelas berlatih.', 'Kini anggotanya 30 orang.'],
          'Hampir Bubar, Tim Angklung Bangkit',
          'Adik Kelas Diajak Berlatih',
          'Tim Angklung Juara Tingkat Nasional',
        ),
      ]),
      level([
        headline(
          ['Semakin banyak siswa naik sepeda ke sekolah.', 'Tempat parkir sepeda sudah penuh.', 'Sekolah menambah parkiran di samping aula.', 'Parkiran baru memuat 50 sepeda.'],
          'Pesepeda Bertambah, Parkir Diperluas',
          'Parkiran Ada di Samping Aula',
          'Siswa Ikut Lomba Balap Sepeda',
        ),
      ]),
    ),
    slot(
      'l2',
      ask('Lomba Puisi', ['Lomba membaca puisi diadakan hari Jumat.', 'Pesertanya siswa kelas 5 dan 6.', 'Pemenangnya mendapat paket buku.'], 'Di mana lombanya?', 'Lombanya di aula sekolah.', ['Kapan lombanya?', 0], ['Siapa yang boleh ikut?', 1]),
      ask('Ayo Kerja Bakti!', ['Kerja bakti dimulai di halaman depan.', 'Semua warga sekolah diundang.', 'Bawalah sapu dan ember.'], 'Kapan kerja baktinya?', 'Kerja baktinya Sabtu, pukul 07.00.', ['Di mana mulainya?', 0], ['Apa yang harus dibawa?', 2]),
      ask('Lapangan Basket Ditutup', ['Lapangan basket ditutup mulai Senin.', 'Lapangan dibuka lagi dua minggu kemudian.', 'Selama itu, olahraga pindah ke aula.'], 'Mengapa lapangannya ditutup?', 'Lantainya retak dan sedang diperbaiki.', ['Kapan lapangannya dibuka lagi?', 1], ['Olahraganya pindah ke mana?', 2]),
      ask('Dompet Siapa Ini?', ['Sebuah dompet ditemukan di kantin.', 'Dompet itu ditemukan Rabu siang.', 'Isinya uang dan foto keluarga.'], 'Siapa yang menyimpannya?', 'Dompetnya disimpan guru piket.', ['Di mana ditemukannya?', 0], ['Apa isi dompetnya?', 2]),
      ask('Penyaring Air Kelas 6', ['Kelas 6 membuat penyaring air sederhana.', 'Alat itu dipamerkan di ruang IPAS.', 'Air keruh jadi jernih dalam 10 menit.'], 'Bagaimana cara membuatnya?', 'Botol diisi kerikil, pasir, dan arang.', ['Siapa yang membuatnya?', 0], ['Di mana alat itu dipamerkan?', 1]),
      ask('Tim Tari Siap Tampil', ['Tim tari sekolah akan tampil Minggu ini.', 'Mereka tampil di balai kota pukul 09.00.', 'Latihannya sudah berjalan dua bulan.'], 'Tarian apa yang dibawakan?', 'Mereka akan membawakan Tari Piring.', ['Di mana mereka tampil?', 1], ['Berapa lama latihannya?', 2]),
    ),
    slot(
      'l3',
      cut('Kebun Sekolah Panen Cabai', 3, 'Kebun sekolah panen cabai kemarin.', 'Cabai itu ditanam tiga bulan lalu.', 'Siswa menyiramnya setiap pagi.', 'Harga cabai di kota lain sedang naik.', 'Hasil panennya dijual di kantin.'),
      cut('Kelas 5A Juara Futsal', 1, 'Kelas 5A menang di final futsal.', 'Toko depan pasar menjual sepatu futsal.', 'Skor akhirnya 4–3.', 'Gol penentu lahir di menit terakhir.', 'Kepala sekolah menyerahkan pialanya.'),
      cut('Pameran Batik di Aula', 2, 'Siswa kelas 6 memamerkan batik buatannya.', 'Ada 30 kain yang dipajang.', 'Paman ketua kelas suka memakai batik.', 'Motifnya diambil dari daun di halaman.', 'Pameran dibuka sampai hari Kamis.'),
      cut('Perahu Botol Bekas Diuji', 4, 'Kelas 5 membuat perahu dari botol bekas.', 'Perahu itu diuji di kolam sekolah.', 'Perahunya terapung selama satu jam.', 'Bulan depan, perahu itu ikut lomba.', 'Nelayan naik perahu pada malam hari.'),
      cut('Kunjungan ke Museum', 2, 'Siswa kelas 5 mengunjungi museum kota.', 'Mereka melihat mata uang zaman dulu.', 'Uang jajan sebaiknya ditabung.', 'Pemandu menjelaskan cara membuat koin kuno.', 'Kunjungan berakhir pukul 11.00.'),
      cut('Sekolah Hemat Listrik', 1, 'Sekolah mengganti lampu lama dengan LED.', 'Petir menghasilkan listrik yang besar.', 'Kipas dimatikan saat kelas kosong.', 'Regu piket memeriksanya setiap sore.', 'Tagihan listrik pun turun bulan ini.'),
    ),
    slot(
      'l4',
      opinion('Taman Baca Dibuka', [1, 3, 5], 4, 'Taman baca dibuka Senin lalu.', 'Warna dindingnya cantik sekali.', 'Koleksinya berjumlah 240 buku.', 'Tempat itu paling nyaman di sekolah.', 'Taman baca ini terluas di kecamatan.', 'Semua anak pasti betah di sana.'),
      opinion('Lomba Lari Antarkelas', [2, 4], 1, 'Lomba lari diikuti 48 siswa.', 'Juaranya memecahkan rekor sekolah.', 'Larinya sangat mengagumkan.', 'Waktunya 14 detik untuk 80 meter.', 'Lomba lari lebih seru daripada catur.', 'Lomba berikutnya bulan Maret.'),
      opinion('Menu Baru Kantin', [0, 3], 4, 'Sup jagung kantin enak sekali.', 'Sup itu dijual sejak hari Selasa.', 'Harganya Rp5.000 semangkuk.', 'Harga itu terlalu mahal untuk siswa.', 'Sup jagung paling laku minggu ini.', 'Kemarin terjual 75 mangkuk.'),
      opinion('Pentas Drama Kelas 6', [1, 3, 5], 4, 'Pentas drama berlangsung 40 menit.', 'Ceritanya sedikit membosankan.', 'Pemainnya 12 siswa kelas 6.', 'Kostumnya lebih bagus dari tahun lalu.', 'Penonton berdiri dan bertepuk tangan.', 'Drama seharusnya diadakan tiap bulan.'),
      opinion('Jembatan Desa Selesai', [2, 4], 1, 'Jembatan itu panjangnya 60 meter.', 'Jembatan ini terpanjang di desa kami.', 'Pemandangannya indah saat sore.', 'Warga melewatinya mulai 1 Juli.', 'Catnya seharusnya berwarna biru.', 'Dulu warga menyeberang dengan perahu.'),
      opinion('Malam Hujan Meteor', [1, 3], 5, 'Hujan meteor terlihat Rabu malam.', 'Pemandangannya luar biasa indah.', 'Ada 30 meteor dalam satu jam.', 'Begadang demi meteor itu seru.', 'Siswa mengamatinya dari lapangan.', 'Jumlahnya terbanyak sejak 2020.'),
    ),
    slot(
      'l5',
      infer(TRAIT, 'Uang di Kantin', [1], ['Raka menemukan uang di bawah meja kantin.', 'Uang itu ia serahkan kepada penjaga kantin.', 'Perutnya sedang lapar.', 'Lalu ia pulang untuk makan siang.'], 'Raka anak yang jujur', 'Raka anak yang kaya', 'Raka anak yang pemalu'),
      infer(SUM, 'Pagi di Gerbang', [0], ['Siswa datang membawa tas berisi baju tidur.', 'Bus besar menunggu di depan gerbang.', 'Orang tua melambaikan tangan.', 'Guru memeriksa daftar nama.'], 'Mereka akan pergi menginap', 'Mereka akan pindah sekolah', 'Mereka akan bertanding bola'),
      infer(TRAIT, 'Roti Buatan Sinta', [2], ['Roti buatan Sinta bantat sejak pagi.', 'Dapurnya penuh tepung.', 'Ia mencoba lagi untuk keempat kalinya.', 'Adiknya menonton dari pintu.'], 'Sinta pantang menyerah', 'Sinta suka dipuji orang', 'Sinta mudah marah'),
      infer(SUM, 'Kabar dari Desa', [1, 3], ['Desa itu berada di kaki bukit.', 'Warga antre air bersih sejak subuh.', 'Sebagian besar warganya petani.', 'Truk tangki air datang dua kali sehari.'], 'Desa itu kekurangan air', 'Desa itu sering kebanjiran', 'Desa itu baru dibangun'),
      infer(TRAIT, 'Satu Payung', [3], ['Hujan turun saat bel pulang berbunyi.', 'Bima punya satu payung.', 'Sepatunya basah terkena genangan.', 'Ia mengantar adik kelas satu per satu.'], 'Bima peduli pada orang lain', 'Bima takut pada hujan', 'Bima ingin menjadi ketua kelas'),
      infer(SUM, 'Toko Buku Melati', [1, 3], ['Toko Buku Melati berdiri sejak 1990.', 'Raknya kosong dan tidak diisi lagi.', 'Letaknya di samping kantor pos.', 'Di pintunya tertulis: "Selamat tinggal."'], 'Toko itu akan tutup', 'Toko itu baru dibuka', 'Toko itu menjual mainan'),
    ),
    slot(
      'l6',
      level([notes('Lomba Kebersihan', 2, ['Juaranya kelas 5B.', 'Hadiahnya sebuah jam dinding.', 'Penilaiannya hari Senin.'], ['Kelas 5B menjadi pemenang.', 'Pemenang mendapat jam dinding.', 'Juri menilai pada hari Rabu.'])]),
      level([notes('Pohon Tumbang', 2, ['Pohon tumbang pukul 07.00 pagi.', 'Tidak ada yang terluka.', 'Jalan ditutup selama dua jam.'], ['Pohon roboh jam tujuh pagi.', 'Semua orang selamat.', 'Jalan ditutup sampai malam.'])]),
      level([notes('Kunjungan Penulis', 0, ['Penulis itu datang bersama anaknya.', 'Ia menandatangani 50 buku.', 'Acaranya di perpustakaan.'], ['Penulis itu datang sendirian.', 'Lima puluh buku ia tanda tangani.', 'Tempat acaranya perpustakaan.'])]),
      level([notes('Panen Lele', 1, ['Kolam lele dipanen hari Minggu.', 'Hasilnya 40 kilogram.', 'Lele dibagikan kepada warga.'], ['Panennya berlangsung hari Minggu.', 'Lele yang terkumpul 14 kilogram.', 'Warga mendapat lele gratis.'])]),
      level([notes('Kemah Pramuka', 0, ['Api unggun batal karena hujan.', 'Pesertanya 60 anak.', 'Mereka berkemah dua malam.'], ['Api unggun menyala sampai larut.', 'Enam puluh anak ikut serta.', 'Kemahnya selama dua malam.'])]),
      level([notes('Kereta Terlambat', 1, ['Kereta terlambat satu jam.', 'Penyebabnya hujan lebat.', 'Penumpang menunggu di peron.'], ['Kereta tiba 60 menit lebih lambat.', 'Penyebabnya mesin rusak.', 'Penumpang menanti di peron.'])]),
    ),
    slot(
      'l7',
      source('Pukul berapa lomba dimulai?', ['Surat panitia', 'Ditulis kemarin: "Lomba dimulai pukul 08.00."'], ['Siswa kelas 4', '"Pasti pukul 09.00! Kata temanku begitu."', 'hearsay'], ['Poster di dinding', 'Lomba tahun lalu: pukul 07.30.', 'old']),
      source('Mengapa pohon itu tumbang?', ['Petugas taman', '"Saya sudah memeriksa akarnya. Akarnya busuk."'], ['Penjual es', '"Mungkin ditabrak truk. Saya tidak melihatnya."', 'guess'], ['Tetangga', '"Kata orang di pasar, pohonnya disambar petir."', 'hearsay']),
      source('Berapa orang yang menonton pentas?', ['Penjaga pintu', '"Saya menghitung karcisnya, ada 215 lembar."'], ['Penonton', '"Penuh sekali! Kira-kira ada seribu orang."', 'guess'], ['Penjaga parkir', '"Kata adik saya, cuma 50 orang."', 'hearsay']),
      source('Siapa yang mencetak gol terakhir?', ['Rekaman video', 'Terlihat jelas: pemain nomor 7 yang menendang.'], ['Siswa kelas 3', '"Pasti nomor 10! Kakakku yang bilang."', 'hearsay'], ['Penonton', '"Dari jauh, sepertinya nomor 1 yang menendang."', 'guess']),
      source('Kapan jembatan lama itu dibangun?', ['Batu peresmian', 'Terukir di jembatan: "Diresmikan tahun 1978."'], ['Pedagang', '"Kelihatannya tua. Mungkin tahun 1900."', 'guess'], ['Anak tetangga', '"Kata pamanku, tahun 2001."', 'hearsay']),
      source('Apakah hari Senin besok libur?', ['Surat kepala sekolah', 'Ditandatangani hari ini: "Senin tetap masuk."'], ['Pesan berantai', '"Senin libur! Sebarkan!" Tanpa nama pengirim.', 'anon'], ['Kalender tahun lalu', 'Hari Senin itu berwarna merah.', 'old']),
    ),
    slot(
      'l8',
      fair('Skor akhirnya 3–2 untuk kelas 5A.', 'Kelas 5B dihajar kelas 5A.', 'dihajar', 'kalah dari', ['dipermalukan', 'mock'], ['dicurangi', 'accuse']),
      fair('Ketua kelas berbicara 5 menit di panggung.', 'Ketua kelas mengoceh selama lima menit.', 'mengoceh', 'berpidato', ['berceloteh', 'mock'], ['memukau dunia', 'praise']),
      fair('Hujan turun 20 menit. Satu tenda basah.', 'Hujan menghancurkan satu tenda.', 'menghancurkan', 'membasahi', ['melumatkan', 'exaggerate'], ['mempercantik', 'hide']),
      fair('Dua siswa mengejar bola, lalu keduanya jatuh.', 'Siswa kelas 6 menyerang siswa kelas 5.', 'menyerang', 'bertabrakan dengan', ['sengaja menjatuhkan', 'accuse'], ['bercanda dengan', 'hide']),
      fair('Surat warga: "Mohon taman ini jangan digusur."', 'Warga merengek agar taman tetap ada.', 'merengek', 'meminta', ['mengemis', 'mock'], ['mengamuk', 'exaggerate']),
      fair('Tim kami peringkat 2 dari 10 peserta.', 'Tim kami merajai lomba cerdas cermat.', 'merajai', 'meraih juara dua', ['menaklukkan', 'praise'], ['memalukan di', 'mock']),
    ),
    slot(
      'l9',
      level([
        worthy('Bazar buku di aula mengumpulkan Rp600.000.', ['Bazar buku itu acara terbaik sepanjang masa!', 'opinion'], ['Katanya aula sekolah akan dijual. Entah kata siapa.', 'anon']),
        notes('Bazar Buku', 1, ['Bazar berlangsung dua hari.', 'Buku yang terjual 120.', 'Uangnya untuk perpustakaan.'], ['Bazarnya selama dua hari.', 'Ada 210 buku terjual.', 'Hasilnya dipakai perpustakaan.'], { from: 'Nota penjualan', text: 'Jumlah: 120 buku', right: 'a' }),
        headline(['Bazar buku berlangsung dua hari di aula.', 'Sebanyak 120 buku bekas terjual.', 'Hasilnya Rp600.000.', 'Uang itu dipakai membeli rak perpustakaan.'], 'Bazar Buku Bekas untuk Rak Baru', 'Bazar Digelar di Aula', 'Perpustakaan Dapat Buku Gratis'),
      ]),
      level([
        worthy('Siswa menanam 40 pohon di tepi sungai.', ['Menanam pohon lebih asyik daripada belajar.', 'opinion'], ['Tahun lalu, sungai dikeruk selama sebulan.', 'old']),
        notes('Tanam Pohon', 2, ['Kegiatannya hari Sabtu.', 'Warga ikut membantu.', 'Yang ditanam bibit mahoni.'], ['Acaranya berlangsung Sabtu.', 'Siswa dibantu warga.', 'Yang ditanam bibit trembesi.'], { from: 'Label bibit', text: 'Trembesi, 40 batang', right: 'b' }),
        headline(['Tepi sungai sering longsor saat hujan.', 'Siswa dan warga menanam 40 trembesi di sana.', 'Akar pohon akan menahan tanahnya.', 'Bibitnya disiram bergiliran.'], 'Empat Puluh Pohon Penahan Longsor', 'Bibit Disiram Bergiliran', 'Sungai Kini Penuh Ikan'),
      ]),
      level([
        worthy('Kelas 6 memainkan musik dari barang bekas.', ['Musik kelas 6 paling merdu di dunia!', 'opinion'], ['Kabarnya ada artis datang. Entah kata siapa.', 'anon']),
        notes('Konser Kelas 6', 2, ['Pemainnya 15 siswa.', 'Gendangnya dari galon bekas.', 'Mereka memainkan 3 lagu.'], ['Lima belas siswa bermain musik.', 'Galon bekas dijadikan gendang.', 'Ada 5 lagu yang dimainkan.'], { from: 'Susunan acara', text: 'Lagu 1, lagu 2, lagu 3', right: 'a' }),
        headline(['Kelas 6 tampil di panggung sekolah.', 'Gendang mereka dari galon bekas.', 'Marakasnya dari botol berisi beras.', 'Semua alatnya dibuat sendiri.'], 'Barang Bekas Jadi Alat Musik', 'Botol Diisi Beras', 'Kelas 6 Membeli Gendang Baru'),
      ]),
      level([
        worthy('Gerhana bulan terlihat dari lapangan sekolah.', ['Gerhana lebih indah daripada pelangi.', 'opinion'], ['Gerhana tahun 2018 dilihat banyak warga.', 'old']),
        notes('Malam Gerhana', 0, ['Gerhana mulai pukul 19.00.', 'Siswa ditemani orang tua.', 'Ada dua teropong di lapangan.'], ['Gerhana mulai pukul 21.00.', 'Orang tua menemani siswa.', 'Lapangan diberi dua teropong.'], { from: 'Jadwal BMKG', text: 'Mulai 19.00, selesai 22.30', right: 'a' }),
        headline(['Siswa dan orang tua berkumpul di lapangan.', 'Mereka mengamati gerhana bulan.', 'Dua teropong dipakai bergantian.', 'Guru menjelaskan urutan gerhananya.'], 'Mengamati Gerhana Bersama Keluarga', 'Ada Dua Teropong di Lapangan', 'Gerhana Tertutup Awan Sepanjang Malam'),
      ]),
      level([
        worthy('Delapan kelompok ikut lomba masak sehat.', ['Bayam itu makanan paling lezat.', 'opinion'], ['Konon jurinya koki istana. Entah kata siapa.', 'anon']),
        notes('Lomba Masak', 2, ['Pesertanya delapan kelompok.', 'Waktu memasaknya 45 menit.', 'Juaranya membuat sup jagung.'], ['Ada delapan kelompok peserta.', 'Mereka memasak selama 45 menit.', 'Pemenangnya membuat pepes tahu.'], { from: 'Piagam juara', text: 'Juara 1: Pepes Tahu', right: 'b' }),
        headline(['Delapan kelompok lomba memasak di sekolah.', 'Semua menunya dikukus atau direbus.', 'Tidak ada yang memakai minyak goreng.', 'Pepes tahu menjadi juaranya.'], 'Lomba Masak Tanpa Minyak Goreng', 'Pesertanya Delapan Kelompok', 'Harga Minyak Goreng Naik Lagi'),
      ]),
      level([
        worthy('Zebra cross baru dicat di depan gerbang.', ['Menyeberang jalan itu menyebalkan.', 'opinion'], ['Dua tahun lalu, gerbang sekolah dicat hijau.', 'old']),
        notes('Zebra Cross Baru', 0, ['Pengecatan selesai hari Kamis.', 'Catnya berwarna putih.', 'Siswa dijaga saat menyeberang.'], ['Zebra cross selesai hari Selasa.', 'Warna catnya putih.', 'Ada petugas yang menjaga siswa.'], { from: 'Buku kerja tukang', text: 'Selasa: cat sudah kering', right: 'b' }),
        headline(['Dulu siswa sulit menyeberang di gerbang.', 'Kini ada zebra cross dan petugas penjaga.', 'Kendaraan berhenti saat siswa lewat.', 'Siswa tidak perlu berlari lagi.'], 'Menyeberang Kini Lebih Aman', 'Kendaraan Berhenti Sebentar', 'Jalan Depan Sekolah Ditutup'),
      ]),
    ),
  ],
};

export default config;
