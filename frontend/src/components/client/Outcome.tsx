import { useTranslation } from 'react-i18next';
import { CalendarCheck, CheckCircle2, CircleDashed, Clock, Hourglass, PhoneMissed, XCircle, type LucideIcon } from 'lucide-react';
import type { BaseStatus, ContactOutcome, StageKind } from '../../utils/types';
import './outcome.css';

/** Абалдардын туруктуу ирети: түстөр да ушул ирет менен берилет (outcome.css) */
export const STATUSES: BaseStatus[] = ['NONE', 'NO_ANSWER', 'CALL_LATER', 'THINKING', 'WILL_COME', 'SOLD', 'REFUSED'];

export const STATUS_ICON: Record<BaseStatus, LucideIcon> = {
  NONE: CircleDashed,
  NO_ANSWER: PhoneMissed,
  CALL_LATER: Clock,
  THINKING: Hourglass,
  WILL_COME: CalendarCheck,
  SOLD: CheckCircle2,
  REFUSED: XCircle,
};

/** backend'деги baseStatus менен бирдей эреже */
export function statusOf(kind: StageKind, last: ContactOutcome | null | undefined): BaseStatus {
  if (kind === 'WON') return 'SOLD';
  if (kind === 'LOST') return 'REFUSED';
  if (!last) return 'NONE';
  return last === 'REFUSED' ? 'CALL_LATER' : last;
}

export function OutcomeBadge({ status }: { status: BaseStatus }) {
  const { t } = useTranslation();
  const Icon = STATUS_ICON[status];
  return (
    <span className={`outcome-badge oc-${status}`}>
      <Icon size={14} />
      {t(`outcome.${status}`)}
    </span>
  );
}
