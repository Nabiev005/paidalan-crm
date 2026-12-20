import type { Request, Response } from 'express';
import * as service from '../services/base.service';
import { actorOf } from './helpers';
import { baseListSchema, journalSchema } from '../validators/base.validator';
import { AppError } from '../utils/errors';
import { formatDateLocal } from '../utils/dateRange';
import { sendExcel } from '../utils/excel';
import { langOf } from '../i18n';
import { translateName } from '../i18n/names';

export async function list(req: Request, res: Response) {
  res.json(await service.listBase(baseListSchema.parse(req.query), actorOf(req)));
}

export async function journal(req: Request, res: Response) {
  const query = journalSchema.parse(req.query);
  if (query.preset === 'custom' && (!query.from || !query.to || query.from > query.to)) throw new AppError(400, 'v.date');
  res.json(await service.journal(query, actorOf(req)));
}

const H = {
  ky: {
    sheet: 'База', name: 'Аты', phone: 'Телефон', status: 'Абалы', said: 'Кардар эмне деди', contacts: 'Канча жолу байланышылды', last: 'Акыркы байланыш', product: 'Эмне алды', total: 'Жалпы (сом)', owner: 'Сатуучу', source: 'Булагы', created: 'Катталган күнү',
    statuses: { NONE: 'Жазыла элек', NO_ANSWER: 'Көтөрбөдү', THINKING: 'Ойлонот', CALL_LATER: 'Кийин чалуу керек', WILL_COME: 'Келем деди', REFUSED: 'Албай койду', SOLD: 'Сатылды' },
  },
  ru: {
    sheet: 'База', name: 'Имя', phone: 'Телефон', status: 'Статус', said: 'Что сказал клиент', contacts: 'Сколько раз связались', last: 'Последний контакт', product: 'Что купил', total: 'Всего (сом)', owner: 'Продавец', source: 'Источник', created: 'Дата регистрации',
    statuses: { NONE: 'Ещё не записано', NO_ANSWER: 'Не ответил', THINKING: 'Думает', CALL_LATER: 'Перезвонить позже', WILL_COME: 'Обещал прийти', REFUSED: 'Не купил', SOLD: 'Продано' },
  },
} as const;

export async function exportBase(req: Request, res: Response) {
  const h = H[langOf(req)];
  const tn = (name?: string | null) => translateName(langOf(req), name ?? '');
  const rows = await service.exportRows(baseListSchema.parse({ ...req.query, page: 1, pageSize: 1 }), actorOf(req));
  await sendExcel(res, h.sheet, h.sheet, [
    { header: h.name, key: 'name', width: 26 },
    { header: h.phone, key: 'phone' },
    { header: h.status, key: 'status' },
    { header: h.said, key: 'said', width: 48 },
    { header: h.contacts, key: 'contacts', width: 16 },
    { header: h.last, key: 'last', width: 16 },
    { header: h.product, key: 'product', width: 34 },
    { header: h.total, key: 'total', money: true },
    { header: h.owner, key: 'owner', width: 22 },
    { header: h.source, key: 'source' },
    { header: h.created, key: 'created', width: 16 },
  ], rows.map((c) => ({
    name: c.name,
    phone: c.phone,
    status: h.statuses[c.status],
    said: (c.status === 'REFUSED' && c.lostReason ? tn(c.lostReason) : null) ?? (c.lastContact ? c.lastContact.text : c.note) ?? '',
    contacts: c.contactCount,
    last: c.lastContact ? formatDateLocal(c.lastContact.createdAt) : '',
    product: c.lastPurchase?.product ?? '',
    total: c.purchaseTotal || '',
    owner: c.owner?.name ?? '',
    source: tn(c.source?.name),
    created: formatDateLocal(c.createdAt),
  })));
}
