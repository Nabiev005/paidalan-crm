import type { Request, Response } from 'express';
import * as service from '../services/report.service';
import { actorOf } from './helpers';
import { z } from 'zod';
import { id, rangeQuery } from '../validators/common';
import { resolveRange } from '../utils/dateRange';
import { AppError } from '../utils/errors';
import { sendExcel } from '../utils/excel';
import { langOf } from '../i18n';

function parseRange(req: Request) {
  const q = rangeQuery.parse(req.query);
  try {
    return { preset: q.preset, range: resolveRange(q.preset, q.from, q.to) };
  } catch {
    throw new AppError(400, 'v.date');
  }
}

const filtersQuery = z.object({ pipelineId: id.optional(), sourceId: id.optional(), ownerId: id.optional() });

export async function dashboard(req: Request, res: Response) {
  const { preset, range } = parseRange(req);
  res.json(await service.dashboard(preset, range, actorOf(req), filtersQuery.parse(req.query)));
}

export async function analytics(req: Request, res: Response) {
  const { preset, range } = parseRange(req);
  res.json(await service.analytics(preset, range, filtersQuery.parse(req.query)));
}

export async function summary(req: Request, res: Response) {
  const { preset, range } = parseRange(req);
  res.json(await service.summary(preset, range));
}

const H = {
  ky: { sheet: 'Сатуучулар', name: 'Сатуучу', newClients: 'Жаңы кардарлар', won: 'Сатылды', lost: 'Баш тартты', conversion: 'Сатып алуу үлүшү, %', sales: 'Сатуулар', revenue: 'Түшүү (сом)', avg: 'Орточо сатуу (сом)', open: 'Иштеп жаткан', done: 'Аткарылган тапшырмалар', overdue: 'Мөөнөтү өткөн тапшырмалар' },
  ru: { sheet: 'Продавцы', name: 'Продавец', newClients: 'Новые клиенты', won: 'Продано', lost: 'Отказ', conversion: 'Конверсия, %', sales: 'Продажи', revenue: 'Выручка (сом)', avg: 'Средний чек (сом)', open: 'В работе', done: 'Выполненные задачи', overdue: 'Просроченные задачи' },
};

export async function exportSellers(req: Request, res: Response) {
  const { preset, range } = parseRange(req);
  const h = H[langOf(req)];
  const data = await service.analytics(preset, range);
  await sendExcel(res, h.sheet, h.sheet, [
    { header: h.name, key: 'name', width: 24 },
    { header: h.newClients, key: 'newClients' },
    { header: h.won, key: 'won' },
    { header: h.lost, key: 'lost' },
    { header: h.conversion, key: 'conversion' },
    { header: h.sales, key: 'sales' },
    { header: h.revenue, key: 'revenue', money: true },
    { header: h.avg, key: 'averageCheck', money: true },
    { header: h.open, key: 'openClients' },
    { header: h.done, key: 'tasksDone' },
    { header: h.overdue, key: 'tasksOverdue' },
  ], data.sellers);
}
