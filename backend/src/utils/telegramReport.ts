import type { ContactOutcome, StageKind } from '@prisma/client';
import { t, type Lang, type MessageKey } from '../i18n';
import { translateName } from '../i18n/names';
import { formatDateLocal } from './dateRange';
import { formatMoney } from './money';

export interface ManagerDay {
  name: string;
  sales: number;
  amount: number;
  /** Бүгүн ачылган сменалардагы убакыт. null: бүгүн смена ачкан эмес */
  minutes: number | null;
  open: boolean;
  /** Мурунку күндөн жабылбай калган смена качан ачылган */
  openSince: Date | null;
}

export interface DailyReport {
  company: string;
  date: Date;
  newClients: number;
  sales: number;
  amount: number;
  cash: number;
  nonCash: number;
  unknown: number;
  lost: number;
  /** Бүгүнкү баш тартуулардын себептери. null: себеби жазылган эмес */
  lostReasons: { reason: string | null; count: number }[];
  states: { NEW: number; WORK: number; PROCESS: number };
  /** Ар бир сатуу жолунун кадамдары: ачыктарында азыркы кардарлар, жабыктарында бүгүн өткөндөр */
  pipelines: { name: string; stages: { name: string; kind: StageKind; count: number }[] }[];
  /** Бүгүн жазылган сүйлөшүүлөр, жыйынтыгы боюнча */
  contacts: Record<ContactOutcome, number>;
  managers: ManagerDay[];
}

const OUTCOMES: ContactOutcome[] = ['NO_ANSWER', 'CALL_LATER', 'THINKING', 'WILL_COME', 'REFUSED'];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Директорго жөнөтүлүүчү билдирүү (Telegram HTML) */
export function formatDailyReport(lang: Lang, r: DailyReport): string {
  const l = (key: MessageKey) => t(lang, key);
  const name = (s: string) => esc(translateName(lang, s));
  const manager = (m: ManagerDay) => {
    const parts = [m.sales ? `${l('tg.sales')} ${m.sales} (${formatMoney(m.amount)})` : `${l('tg.sales')} 0`];
    if (m.minutes !== null) parts.push(`${l('tg.worked')} ${Math.floor(m.minutes / 60)} ${l('tg.h')} ${m.minutes % 60} ${l('tg.min')}`);
    if (m.openSince) parts.push(`⚠️ ${l('tg.openSince')} ${formatDateLocal(m.openSince)}`);
    else if (m.open) parts.push(`⚠️ ${l('tg.open')}`);
    else if (m.minutes === null) parts.push(l('tg.noShift'));
    return `• ${esc(m.name)}: ${parts.join(', ')}`;
  };
  return [
    `<b>${esc(r.company)}, ${formatDateLocal(r.date)}</b>`,
    '',
    `${l('tg.newClients')}: ${r.newClients}`,
    `${l('tg.sold')}: <b>${r.sales}</b> (${formatMoney(r.amount)})`,
    `${l('tg.cash')}: ${formatMoney(r.cash)}`,
    `${l('tg.nonCash')}: ${formatMoney(r.nonCash)}`,
    ...(r.unknown ? [`${l('tg.unknown')}: ${formatMoney(r.unknown)}`] : []),
    `${l('tg.lost')}: ${r.lost}`,
    ...r.lostReasons.map((x) => `  – ${x.reason ? name(x.reason) : l('tg.noReason')}: ${x.count}`),
    '',
    `<b>${l('tg.now')}</b>`,
    `${l('tg.new')}: ${r.states.NEW}`,
    `${l('tg.work')}: ${r.states.WORK}`,
    `${l('tg.process')}: ${r.states.PROCESS}`,
    ...r.pipelines.flatMap((p) => [
      '',
      `<b>${l('tg.stages')}${r.pipelines.length > 1 ? `: ${name(p.name)}` : ''}</b>`,
      ...p.stages.map((s) => `${name(s.name)}${s.kind === 'OPEN' ? '' : ` (${l('tg.today')})`}: ${s.count}`),
    ]),
    '',
    `<b>${l('tg.contacts')}</b>`,
    ...OUTCOMES.map((o) => `${l(`tg.outcome.${o}`)}: ${r.contacts[o]}`),
    ...(r.managers.length ? ['', `<b>${l('tg.managers')}</b>`, ...r.managers.map(manager)] : []),
  ].join('\n');
}
