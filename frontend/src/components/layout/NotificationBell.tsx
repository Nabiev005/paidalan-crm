import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlarmClock, Bell, BellRing, ClipboardList, Clock, UserPlus, UserRoundX } from 'lucide-react';
import { notificationsApi } from '../../services';
import { useAuth } from '../../hooks/useAuth';
import { useClientCard } from '../../hooks/useClientCard';
import { useToast } from '../../hooks/useToast';
import { formatDateTime, formatTime } from '../../utils/format';
import type { NotificationItem, NotificationKind, NotificationList } from '../../utils/types';

const POLL_MS = 60_000;
const APP_TITLE = document.title;

const ICONS: Record<NotificationKind, typeof Bell> = {
  task_overdue: AlarmClock,
  task_due: Clock,
  task_assigned: ClipboardList,
  client_assigned: UserPlus,
  client_unassigned: UserRoundX,
};

const seenKey = (userId: string) => `paidalan.notifications.seen.${userId}`;

function readSeen(userId: string): number {
  const v = Number(localStorage.getItem(seenKey(userId)));
  // Биринчи жолу: акыркы 24 сааттагылар гана жаңы болуп эсептелет
  return Number.isFinite(v) && v > 0 ? v : Date.now() - 24 * 3600_000;
}

const isUnread = (i: NotificationItem, seen: number) => !!i.notifyAt && new Date(i.notifyAt).getTime() > seen;

export function NotificationBell() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const card = useClientCard();
  const toast = useToast();
  const [data, setData] = useState<NotificationList | null>(null);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => (user ? readSeen(user.id) : Date.now()));
  /** Ачылган учурда «жаңы» деп белгиленгендер (тизме ачык турганда бөлүнүп көрүнсүн) */
  const [highlightBefore, setHighlightBefore] = useState(seen);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );
  const known = useRef<Set<string> | null>(null);
  // toast/card ар бир рендерде жаңы объект болушу мүмкүн; load туруктуу калышы үчүн ref аркылуу
  const cardRef = useRef(card);
  const toastRef = useRef(toast);
  cardRef.current = card;
  toastRef.current = toast;
  const boxRef = useRef<HTMLDivElement>(null);

  const text = useCallback(
    (i: NotificationItem) => t(`notifications.${i.kind}`, { title: i.title ?? '', time: formatTime(i.at) }),
    [t],
  );

  const load = useCallback(async () => {
    try {
      const next = await notificationsApi.list();
      setData(next);
      // Жаңы келгендерди билдирүү (биринчи жүктөөдө эмес)
      const seenNow = user ? readSeen(user.id) : Date.now();
      if (known.current) {
        const fresh = next.items.filter((i) => !known.current!.has(i.id) && isUnread(i, seenNow));
        for (const i of fresh.slice(0, 3)) {
          const msg = `${text(i)} · ${i.clientName}`;
          toastRef.current.info(msg, () => cardRef.current.open(i.clientId));
          if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            const n = new Notification(t('notifications.title'), { body: msg, icon: '/favicon.png', tag: i.id });
            n.onclick = () => {
              window.focus();
              cardRef.current.open(i.clientId);
              n.close();
            };
          }
        }
      }
      known.current = new Set(next.items.map((i) => i.id));
    } catch {
      // Тармак үзүлсө, кийинки жолу кайра аракет кылабыз
    }
  }, [user, text, t]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, POLL_MS);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [load]);

  // Карточкада задача аткарылса же кардар өзгөрсө, тизмени жаңылайбыз
  useEffect(() => {
    if (card.version > 0) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.version]);

  const unread = data?.items.filter((i) => isUnread(i, seen)).length ?? 0;
  const overdue = data?.counts.overdue ?? 0;

  useEffect(() => {
    document.title = unread > 0 ? `(${unread}) ${APP_TITLE}` : APP_TITLE;
    return () => {
      document.title = APP_TITLE;
    };
  }, [unread]);

  const markSeen = useCallback(() => {
    if (!user) return;
    const now = Date.now();
    localStorage.setItem(seenKey(user.id), String(now));
    setSeen(now);
  }, [user]);

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setHighlightBefore(seen);
    setOpen(true);
    markSeen();
    load();
  };

  // Сыртты басканда же Esc менен жабылат
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const askPermission = async () => {
    if (typeof Notification === 'undefined') return;
    setPermission(await Notification.requestPermission());
  };

  if (!user || user.role === 'REGISTRAR') return null;
  const items = data?.items ?? [];

  return (
    <div className="notif" ref={boxRef}>
      <button
        className={`btn btn-ghost btn-icon notif-button ${open ? 'active' : ''}`}
        onClick={toggle}
        aria-label={t('notifications.title')}
        title={t('notifications.title')}
        aria-expanded={open}
      >
        {unread > 0 ? <BellRing size={21} /> : <Bell size={21} />}
        {unread > 0 ? <span className="notif-badge num">{unread > 99 ? '99+' : unread}</span> : overdue > 0 && <span className="notif-dot" />}
      </button>

      {open && (
        <div className="notif-panel" role="dialog" aria-label={t('notifications.title')}>
          <div className="notif-head">
            <strong>{t('notifications.title')}</strong>
            <div className="row" style={{ gap: 6 }}>
              {overdue > 0 && <span className="notif-chip danger">{t('notifications.overdueCount', { count: overdue })}</span>}
              {(data?.counts.today ?? 0) > 0 && <span className="notif-chip">{t('notifications.todayCount', { count: data!.counts.today })}</span>}
            </div>
          </div>

          <div className="notif-list">
            {items.length === 0 ? (
              <div className="notif-empty">
                <Bell size={28} />
                <strong>{t('notifications.empty')}</strong>
                <span className="small muted">{t('notifications.emptyHint')}</span>
              </div>
            ) : (
              items.map((i) => {
                const Icon = ICONS[i.kind];
                const fresh = isUnread(i, highlightBefore);
                return (
                  <button
                    key={i.id}
                    className={`notif-item kind-${i.kind} ${fresh ? 'fresh' : ''}`}
                    onClick={() => {
                      setOpen(false);
                      card.open(i.clientId);
                    }}
                  >
                    <span className="notif-icon">
                      <Icon size={16} />
                    </span>
                    <span className="notif-body">
                      <span className="notif-text">{text(i)}</span>
                      <span className="small muted ellipsis">
                        {i.clientName}
                        {i.by ? ` · ${t('notifications.by', { name: i.by })}` : ''}
                      </span>
                    </span>
                    <span className="small muted num notif-time">{i.kind === 'task_due' ? formatTime(i.at) : formatDateTime(i.at)}</span>
                  </button>
                );
              })
            )}
          </div>

          <div className="notif-foot">
            <Link to="/tasks" className="small" onClick={() => setOpen(false)}>
              {t('notifications.allTasks')}
            </Link>
            {permission === 'default' && (
              <button className="btn btn-ghost btn-sm" onClick={askPermission}>
                <BellRing size={15} /> {t('notifications.browserEnable')}
              </button>
            )}
            {permission === 'granted' && <span className="small muted">{t('notifications.browserOn')}</span>}
            {permission === 'denied' && <span className="small muted">{t('notifications.browserBlocked')}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
