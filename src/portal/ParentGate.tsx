import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import './parent-gate.css';

/**
 * Gerbang orang tua — Standar UX Anak di CLAUDE.md: "Area orang tua (akun,
 * pembelian) dipisah di balik gerbang orang tua (mis. soal matematika
 * sederhana)".
 *
 * Soalnya penjumlahan dua angka belasan–puluhan yang SELALU menyimpan
 * (mis. 27 + 15): mudah untuk orang dewasa, di luar jangkauan anak TK dan
 * SD kelas awal yang jadi pengguna utama. Sengaja:
 * - TIDAK dinarasikan (beda dari seluruh layar anak) — kalau dibacakan, anak
 *   cukup mendengar lalu menebak.
 * - jawaban DIKETIK, bukan dipilih dari tombol: tiga-empat pilihan bisa
 *   ditebak dengan mengetuk asal sampai benar.
 * - salah = soal BARU, tanpa pesan menghukum, supaya mengetuk asal tidak
 *   pernah "lama-lama benar".
 *
 * Gerbang ini cuma penyaring anak, bukan keamanan: yang mengikat tetap
 * kepemilikan kelompok di Firestore.
 *
 * Dipakai di tiga pintu ke area orang tua: layar gembok, tombol
 * "Orang Tua"/"Akun" di TopBar, dan lonceng pengumuman. Lolos TIDAK diingat:
 * tiap ketukan ke pintu itu bertanya lagi, karena HP yang sama berpindah
 * tangan ke anak beberapa menit kemudian.
 *
 * Digambar lewat portal ke <body>: `.topbar` memakai backdrop-filter, yang
 * menjadikannya kotak acuan anak `position: fixed` — tanpa portal, latar
 * gerbang dari TopBar/lonceng cuma menutupi bilah atasnya saja.
 */

interface Sum {
  a: number;
  b: number;
}

function newSum(prev?: Sum): Sum {
  for (;;) {
    const a = 13 + Math.floor(Math.random() * 27); // 13–39
    const b = 13 + Math.floor(Math.random() * 27);
    // Satuan harus menyimpan (7 + 5, bukan 3 + 4) supaya tak bisa dihitung
    // dengan jari satu per satu dalam sekejap.
    if ((a % 10) + (b % 10) < 10) continue;
    if (prev && prev.a === a && prev.b === b) continue;
    return { a, b };
  }
}

export default function ParentGate({
  onPass,
  onCancel,
}: {
  onPass: () => void;
  onCancel: () => void;
}) {
  const [sum, setSum] = useState<Sum>(() => newSum());
  const [answer, setAnswer] = useState('');
  const [wrong, setWrong] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [sum]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (Number(answer.trim()) === sum.a + sum.b) {
      onPass();
      return;
    }
    setWrong(true);
    setAnswer('');
    setSum((s) => newSum(s));
  }

  return createPortal(
    <div className="pgate" role="dialog" aria-modal="true" aria-labelledby="pgate-title">
      <form className="pgate__card" onSubmit={handleSubmit}>
        <h2 className="pgate__title" id="pgate-title">
          Khusus Ayah/Bunda
        </h2>
        <p className="pgate__lead">Jawab soal ini untuk melanjutkan.</p>
        <label className="pgate__sum" htmlFor="pgate-answer">
          {sum.a} + {sum.b} =
        </label>
        <input
          ref={inputRef}
          id="pgate-answer"
          className="pgate__input"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          maxLength={3}
          value={answer}
          onChange={(e) => setAnswer(e.target.value.replace(/\D/g, ''))}
          aria-describedby={wrong ? 'pgate-wrong' : undefined}
        />
        {wrong && (
          <p className="pgate__wrong" id="pgate-wrong">
            Belum tepat. Coba soal yang baru ini.
          </p>
        )}
        <div className="pgate__actions">
          <button type="button" className="btn" onClick={onCancel}>
            Batal
          </button>
          <button type="submit" className="btn btn--primary" disabled={answer === ''}>
            Lanjut
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
