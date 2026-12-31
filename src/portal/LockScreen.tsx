import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import groupsData from '@/data/groups.json';
import { buyUrl, type SaleGroup } from '@/data/purchase';
import { whatsappUrl } from '@/data/contact';
import { isFreeGame } from '@/data/access';
import { gamesForGroup, playCount, type GameMeta } from '@/games/registry';
import GameIcon from '@/engine/ui/GameIcon';
import { speak, stopSpeaking } from '@/engine/audio/sound';
import ParentGate from '@/portal/ParentGate';
import { countLock } from '@/portal/stats';
import './lock-screen.css';

/**
 * Kalimat layar gembok yang dibacakan untuk anak. WAJIB sama persis dengan
 * baris di `ENGINE_LINES` (`scripts/extract-narration.mjs`) — kalau berbeda,
 * rekaman Azure tak ketemu dan HP memakai suara bawaannya. Tulisan di layar
 * memakai kalimat yang SAMA (Standar UX Anak: teks = pendamping suara), jadi
 * "Ayah atau Bunda", bukan "Ayah/Bunda" yang dibaca TTS sebagai garis miring.
 */
export const LOCK_LINE =
  'Game ini bagian dari versi lengkap. Minta bantuan Ayah atau Bunda untuk membukanya, ya!';

/**
 * Ikon layar terkunci: naga maskot menawarkan kunci di samping gemboknya
 * (`public/assets/ui/terkunci.webp`). Emoji 🔒 tetap jadi cadangan lewat
 * `onError` — kontrak yang sama dengan `PartyPic`/`MascotPic`/`ErrorBoundary`,
 * jadi layar ini tak pernah kehilangan ikonnya. Lihat
 * docs/prompt-gambar-gembok.md.
 *
 * Gembok kecil di kartu portal (`GroupPage`, 22px) SENGAJA tetap emoji: di
 * ukuran itu ilustrasi jadi noda, dan di sana gemboknya cuma penanda.
 */
function LockPic() {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="game-big-emoji" aria-hidden>
        🔒
      </div>
    );
  }
  return (
    <img
      className="game-big-lock"
      src={`${import.meta.env.BASE_URL}assets/ui/terkunci.webp`}
      alt=""
      aria-hidden
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}

function isSaleGroup(id: string): id is SaleGroup {
  return id === 'tk' || id === 'sd1' || id === 'sd2';
}

/**
 * Tiga contoh isi paket: game yang sedang diketuk anak dulu (itu yang baru
 * saja menarik minatnya), lalu dua game berbayar lain di kelompok yang sama
 * yang sudah punya ikon seni. Game gratis sengaja dilewati — orang tua sudah
 * bisa mencobanya tanpa membayar, jadi bukan itu yang sedang dijual.
 */
function samples(meta: GameMeta): GameMeta[] {
  const others = gamesForGroup(meta.group).filter(
    (g) => g.id !== meta.id && g.pic && !isFreeGame(g.id),
  );
  return [meta, ...others.slice(0, 2)];
}

/**
 * Layar gembok game (`/game/:id` yang belum dibeli) — dua lapis:
 *
 * 1. **Lapis anak** (yang tampil pertama): gambar gembok, judul game, satu
 *    kalimat yang DIBACAKAN, tombol Kembali, dan satu tombol "Untuk
 *    Ayah/Bunda". Tanpa harga, tanpa link keluar.
 * 2. **Lapis orang tua**, hanya sesudah lolos `ParentGate`: contoh isi paket,
 *    harga, tombol Beli ke checkout Mayar, "Sudah punya kode?" ke
 *    `/aktivasi`, dan WhatsApp.
 *
 * Dulu layar ini cuma "Masuk Akun Orang Tua" — orang tua yang BELUM membeli
 * diarahkan masuk akun tanpa pernah melihat harga (temuan evaluasi
 * 2026-12-29, `docs/rencana-trial.md` poin 3). Link beli boleh ada di sini
 * karena lapis kedua itu area orang tua di balik gerbang, sesuai Standar UX
 * Anak di CLAUDE.md.
 */
export default function LockScreen({
  meta,
  back,
}: {
  meta: GameMeta;
  back: ReactNode;
}) {
  const [stage, setStage] = useState<'anak' | 'gerbang' | 'orang-tua'>('anak');

  useEffect(() => {
    speak(LOCK_LINE);
    return () => stopSpeaking();
  }, [meta.id]);

  useEffect(() => {
    if (isSaleGroup(meta.group)) countLock('lihat', meta.group);
  }, [meta.group]);

  if (stage === 'orang-tua') {
    return <ParentPanel meta={meta} onClose={() => setStage('anak')} />;
  }

  return (
    <div className="game-center">
      <button
        type="button"
        className="lock-replay"
        onClick={() => speak(LOCK_LINE)}
        aria-label="Dengarkan lagi"
      >
        <LockPic />
      </button>
      <h1>{meta.title}</h1>
      <p style={{ fontSize: 20, maxWidth: 420 }}>{LOCK_LINE}</p>
      <button
        type="button"
        className="btn btn--primary"
        onClick={() => {
          stopSpeaking();
          setStage('gerbang');
        }}
      >
        👨‍👩‍👧 Untuk Ayah/Bunda
      </button>
      {back}
      {stage === 'gerbang' && (
        <ParentGate
          onPass={() => {
            if (isSaleGroup(meta.group)) countLock('ortu', meta.group);
            setStage('orang-tua');
          }}
          onCancel={() => setStage('anak')}
        />
      )}
    </div>
  );
}

function ParentPanel({ meta, onClose }: { meta: GameMeta; onClose: () => void }) {
  const group = groupsData.groups.find((g) => g.id === meta.group);
  const groupTitle = group?.title ?? '';
  const price = group && 'priceLabel' in group ? group.priceLabel : null;
  const saleGroup = isSaleGroup(meta.group) ? meta.group : null;
  const url = saleGroup ? buyUrl(saleGroup) : null;
  const wa = whatsappUrl();
  const count = playCount(gamesForGroup(meta.group));
  const tiles = samples(meta);

  return (
    <div className="lock-shop">
      <h1 className="lock-shop__title">Buka semua game {groupTitle}</h1>
      <p className="lock-shop__sub">
        {count} game · sekali bayar, main selamanya · 1 akun untuk sampai 3 perangkat
      </p>

      <ul className="lock-shop__tiles" aria-label="Contoh game di paket ini">
        {tiles.map((g) => (
          <li key={g.id} className="lock-shop__tile">
            <GameIcon
              pic={g.pic}
              emoji={g.emoji}
              className="lock-shop__pic"
              fallbackClassName="lock-shop__emoji"
            />
            <span className="lock-shop__name">{g.title}</span>
          </li>
        ))}
      </ul>

      {price && (
        <div className="lock-shop__price">
          <span className="lock-shop__price-label">Harga paket</span>
          <span className="lock-shop__price-now">{price}</span>
        </div>
      )}

      {url && saleGroup && (
        <a
          className="btn btn--primary lock-shop__buy"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => countLock('beli', saleGroup)}
        >
          Beli Sekarang
        </a>
      )}
      {url && (
        <p className="lock-shop__note">
          Bayar di Mayar.id (QRIS atau e-wallet). Kode aktivasi dikirim ke email Anda.
        </p>
      )}

      <Link to="/aktivasi" className="btn lock-shop__code">
        🔑 Sudah punya kode? Masukkan di sini
      </Link>

      {wa && (
        <a className="lock-shop__wa" href={wa} target="_blank" rel="noopener noreferrer">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12.04 2C6.6 2 2.2 6.4 2.2 11.84c0 1.9.53 3.68 1.45 5.2L2 22l5.1-1.6a9.8 9.8 0 0 0 4.94 1.32c5.44 0 9.84-4.4 9.84-9.84S17.48 2 12.04 2zm5.7 13.9c-.24.68-1.4 1.3-1.94 1.34-.5.05-.98.22-3.3-.7-2.78-1.1-4.54-3.94-4.68-4.12-.13-.18-1.12-1.5-1.12-2.85s.7-2.02.96-2.3c.25-.27.55-.34.73-.34h.52c.17 0 .4-.06.62.48.24.57.8 1.98.87 2.12.07.14.12.3.02.48-.1.18-.15.3-.3.46l-.43.5c-.14.14-.29.3-.12.58.17.29.75 1.23 1.6 2 1.11.98 2.04 1.29 2.33 1.43.29.15.46.12.63-.07.17-.2.72-.84.91-1.13.19-.29.38-.24.64-.14.26.09 1.67.79 1.96.93.29.15.48.22.55.34.07.12.07.68-.17 1.35z" />
          </svg>
          Tanya dulu lewat WhatsApp
        </a>
      )}

      <button type="button" className="lock-shop__close" onClick={onClose}>
        Kembali ke layar anak
      </button>
    </div>
  );
}
