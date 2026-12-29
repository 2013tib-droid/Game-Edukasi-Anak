import { useEffect, useMemo, useRef, useState } from 'react';
import { BellIcon } from '@/app/icons';
import { announcements, announcementsFor, TAG_LABEL } from '@/data/announcements';
import { useAuth } from '@/auth/AuthContext';
import { isFirebaseConfigured } from '@/auth/firebase';
import { fetchOwnedGroups } from '@/auth/entitlements';
import { PaidOrderCard, usePaidOrders } from '@/auth/PaidOrders';
import { formatDate, getUnreadIds, markAllRead } from '@/portal/notifications';
import ParentGate from '@/portal/ParentGate';
import './notifications.css';

/**
 * Bell in the app header — announcements & updates for parents.
 *
 * Opening the panel marks everything read (badge clears), but the items that
 * were new stay highlighted while the panel is open so the parent can see
 * what changed instead of hunting for it.
 *
 * Buyers-only entries ('pembeli', or one group id) are shown only to accounts
 * that OWN the group(s) — activated a code — badge included; merely signing
 * in is not enough. Activating reveals them as unread, because marking never
 * touches an entry the reader could not see.
 *
 * Paid-but-not-activated Mayar orders (matched by the account's verified
 * email, see `myPaidOrders`) sit on top with a one-tap "Aktifkan sekarang".
 * They are action items, not news: they keep counting in the badge until
 * activated, instead of being cleared by opening the panel.
 *
 * Opening the panel goes through `ParentGate` first: the bell sits on screens
 * the child holds too, and the panel carries account actions ("Aktifkan
 * sekarang") and parent news. Closing it needs no gate. The badge stays
 * visible either way; it only counts.
 */
export default function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [gate, setGate] = useState(false);
  const [unread, setUnread] = useState<string[]>([]);
  const [highlight, setHighlight] = useState<string[]>([]);
  const closeRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const { orders } = usePaidOrders();
  // Activated from the panel: the card stays to show "Mulai Main", but it no
  // longer counts in the badge.
  const [claimed, setClaimed] = useState<string[]>([]);
  const owned = useOwnedGroups(user?.uid ?? null);
  // Groups activated from this panel count right away, without a re-read.
  const ownedKey = [
    ...new Set([
      ...owned,
      ...orders.filter((o) => claimed.includes(o.orderId)).map((o) => o.group),
    ]),
  ]
    .sort()
    .join(',');
  const visible = useMemo(
    () => announcementsFor(ownedKey ? ownedKey.split(',') : []),
    [ownedKey],
  );

  // localStorage is read after mount so the first render stays identical
  // for every visitor (and never touches storage during SSR/prerender).
  // Re-runs when auth resolves, so items unlocked by signing in show up.
  useEffect(() => setUnread(getUnreadIds(visible)), [visible]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    // Tap anywhere outside closes. A fixed backdrop element cannot be used
    // here: the header's backdrop-filter makes it the containing block for
    // fixed children, so the overlay would only cover the header itself.
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    setGate(true);
  }

  function openPanel() {
    setGate(false);
    setHighlight(unread);
    markAllRead(visible);
    setUnread([]);
    setOpen(true);
    // Move focus into the panel for keyboard/screen-reader users.
    requestAnimationFrame(() => closeRef.current?.focus());
  }

  const count = unread.length + orders.filter((o) => !claimed.includes(o.orderId)).length;
  const isNew = (id: string) => highlight.includes(id);

  return (
    <div className="notif" ref={rootRef}>
      <button
        type="button"
        className={`notif__btn${count ? ' notif__btn--unread' : ''}${open ? ' notif__btn--open' : ''}`}
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          count ? `Pengumuman — ${count} kabar baru` : 'Pengumuman dan update terbaru'
        }
      >
        <BellIcon />
        {count > 0 && (
          <span className="notif__badge" aria-hidden="true">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {gate && <ParentGate onPass={openPanel} onCancel={() => setGate(false)} />}

      {open && (
        <div className="notif__panel" role="dialog" aria-label="Pengumuman dan update">
            <div className="notif__head">
              <div>
                <h2 className="notif__title">Pengumuman</h2>
                <p className="notif__sub">Kabar & update terbaru</p>
              </div>
              <button
                type="button"
                ref={closeRef}
                className="notif__close"
                onClick={() => setOpen(false)}
                aria-label="Tutup"
              >
                ✕
              </button>
            </div>

            {orders.length > 0 && (
              <ul className="paid-list notif__paid">
                {orders.map((o) => (
                  <li key={o.orderId}>
                    <PaidOrderCard
                      order={o}
                      onClaimed={() => setClaimed((ids) => [...ids, o.orderId])}
                    />
                  </li>
                ))}
              </ul>
            )}

            {visible.length === 0 && orders.length > 0 ? null : visible.length === 0 ? (
              <div className="notif__empty">
                <span aria-hidden="true">🔔</span>
                <p>Belum ada pengumuman baru.</p>
              </div>
            ) : (
              <ul className="notif__list">
                {visible.map((a) => (
                  <li
                    key={a.id}
                    className={`notif__item${isNew(a.id) ? ' notif__item--new' : ''}`}
                  >
                    <div className="notif__meta">
                      <span className={`notif__tag notif__tag--${a.tag}`}>
                        {TAG_LABEL[a.tag]}
                      </span>
                      <span className="notif__date">{formatDate(a.date)}</span>
                      {isNew(a.id) && <span className="notif__dot" aria-label="Baru" />}
                    </div>
                    <h3>{a.title}</h3>
                    {a.body.split('\n\n').map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                  </li>
                ))}
              </ul>
            )}
        </div>
      )}
    </div>
  );
}

/** True only when some announcement is buyers-only — otherwise no need to ask. */
const HAS_BUYER_NEWS = announcements.some((a) => (a.audience ?? 'semua') !== 'semua');

/**
 * The groups this account has activated — what `'pembeli'` and per-group
 * audiences are matched against.
 *
 * Read from `users/{uid}.groups` (only Cloud Functions can write it). Skipped
 * entirely while there is no buyers-only announcement, so the bell costs zero
 * network on the landing page. Not cached across pages on purpose: a parent
 * who just activated on /aktivasi must see the buyers' news on the next page.
 * Failures are swallowed — worst case the buyers' news stays hidden.
 */
function useOwnedGroups(uid: string | null): string[] {
  const [owned, setOwned] = useState<string[]>([]);
  useEffect(() => {
    setOwned([]);
    if (!HAS_BUYER_NEWS || !isFirebaseConfigured || !uid) return;
    let alive = true;
    fetchOwnedGroups(uid)
      .then((groups) => {
        if (alive) setOwned(groups);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uid]);
  return owned;
}
