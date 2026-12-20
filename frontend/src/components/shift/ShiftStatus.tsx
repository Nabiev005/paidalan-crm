import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Lock, Unlock } from 'lucide-react';
import { useNow, useShift } from '../../hooks/useShift';
import { formatDate, minutesBetween } from '../../utils/format';
import './shift.css';

/** «3 саат 20 мүн» */
export function Duration({ minutes }: { minutes: number }) {
  const { t } = useTranslation();
  const h = Math.floor(minutes / 60);
  return <span className="num">{h ? t('cash.duration', { h, m: minutes % 60 }) : t('cash.durationMin', { m: minutes })}</span>;
}

/** Үстүңкү тилкеде: смена канчадан бери ачык */
export function ShiftChip() {
  const { t } = useTranslation();
  const { shift } = useShift();
  const now = useNow();
  if (!shift) return null;
  const minutes = minutesBetween(shift.openedAt, now);
  return (
    <Link to="/cash" className="shift-chip" title={t('cash.shift', { number: shift.number })}>
      <span className="shift-dot" />
      <span className="shift-long">
        <Duration minutes={minutes} />
      </span>
      <span className="shift-short num" aria-hidden>
        {Math.floor(minutes / 60)}:{String(minutes % 60).padStart(2, '0')}
      </span>
    </Link>
  );
}

/** Смена ачыла электе же кечээтен бери жабылбай калганда бардык беттерде турат */
export function ShiftBanner() {
  const { t } = useTranslation();
  const { shift, blocked, openDialog } = useShift();
  const now = useNow();
  const onShiftPage = useLocation().pathname === '/cash';
  if (onShiftPage) return null;
  if (blocked) {
    return (
      <div className="shift-banner" role="status">
        <Lock size={18} />
        <span className="grow">{t('cash.blocked')}</span>
        <button className="btn btn-primary btn-sm" onClick={openDialog}>
          <Unlock size={16} /> {t('cash.open')}
        </button>
      </div>
    );
  }
  if (shift && formatDate(shift.openedAt) !== formatDate(new Date(now))) {
    return (
      <div className="shift-banner" role="status">
        <AlertTriangle size={18} />
        <span className="grow">{t('cash.staleWarning')}</span>
        <Link to="/cash" className="btn btn-secondary btn-sm">
          {t('cash.goClose')}
        </Link>
      </div>
    );
  }
  return null;
}
