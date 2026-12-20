import type { Request, Response } from 'express';
import { z } from 'zod';
import * as service from '../services/client.service';
import * as purchases from '../services/purchase.service';
import { actorOf } from './helpers';
import { idParam, phone } from '../validators/common';
import {
  assignSchema,
  boardSchema,
  clientCreateSchema,
  clientListSchema,
  clientUpdateSchema,
  contactSchema,
  moveStageSchema,
  noteSchema,
  purchaseInputSchema,
  purchaseListSchema,
} from '../validators/client.validator';
import { sendExcel } from '../utils/excel';
import { langOf } from '../i18n';
import { prisma } from '../utils/prisma';
import { formatDateLocal } from '../utils/dateRange';
import { translateName } from '../i18n/names';

export async function list(req: Request, res: Response) {
  res.json(await service.listClients(clientListSchema.parse(req.query), actorOf(req)));
}

export async function board(req: Request, res: Response) {
  res.json(await service.getBoard(boardSchema.parse(req.query), actorOf(req)));
}

export async function get(req: Request, res: Response) {
  res.json(await service.getClient(idParam.parse(req.params).id, actorOf(req)));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await service.createClient(clientCreateSchema.parse(req.body), actorOf(req)));
}

export async function update(req: Request, res: Response) {
  res.json(await service.updateClient(idParam.parse(req.params).id, clientUpdateSchema.parse(req.body), actorOf(req)));
}

export async function move(req: Request, res: Response) {
  res.json(await service.moveStage(idParam.parse(req.params).id, moveStageSchema.parse(req.body), actorOf(req)));
}

export async function assign(req: Request, res: Response) {
  res.json(await service.assignClient(idParam.parse(req.params).id, assignSchema.parse(req.body).ownerId, actorOf(req)));
}

export async function note(req: Request, res: Response) {
  res.status(201).json(await service.addNote(idParam.parse(req.params).id, noteSchema.parse(req.body).text, actorOf(req)));
}

export async function contact(req: Request, res: Response) {
  res.status(201).json(await service.addContact(idParam.parse(req.params).id, contactSchema.parse(req.body), actorOf(req)));
}

export async function remove(req: Request, res: Response) {
  await service.deleteClient(idParam.parse(req.params).id, actorOf(req));
  res.status(204).end();
}

export async function checkPhone(req: Request, res: Response) {
  const parsed = z.object({ phone }).safeParse(req.query);
  res.json(parsed.success ? await service.checkPhone(parsed.data.phone) : { exists: false });
}

export async function addPurchase(req: Request, res: Response) {
  res.status(201).json(await service.addPurchase(idParam.parse(req.params).id, purchaseInputSchema.parse(req.body), actorOf(req)));
}

export async function deletePurchase(req: Request, res: Response) {
  await service.deletePurchase(idParam.parse(req.params).id, actorOf(req));
  res.status(204).end();
}

export async function listPurchases(req: Request, res: Response) {
  res.json(await purchases.listPurchases(purchaseListSchema.parse(req.query), actorOf(req)));
}

const H = {
  ky: { name: 'Аты', phone: 'Телефон', phone2: 'Кошумча телефон', source: 'Булагы', stage: 'Кадам', owner: 'Сатуучу', createdBy: 'Каттаган', createdAt: 'Катталган күнү', note: 'Эскертме', product: 'Ноутбук', amount: 'Баасы (сом)', payment: 'Төлөм', date: 'Күнү', clients: 'Кардарлар', purchases: 'Сатып алгандар' },
  ru: { name: 'Имя', phone: 'Телефон', phone2: 'Доп. телефон', source: 'Источник', stage: 'Этап', owner: 'Продавец', createdBy: 'Зарегистрировал', createdAt: 'Дата регистрации', note: 'Заметка', product: 'Ноутбук', amount: 'Сумма (сом)', payment: 'Оплата', date: 'Дата', clients: 'Клиенты', purchases: 'Покупатели' },
};

export async function exportClients(req: Request, res: Response) {
  const h = H[langOf(req)];
  const tn = (name?: string | null) => translateName(langOf(req), name ?? '');
  const query = clientListSchema.parse({ ...req.query, page: 1, pageSize: 200 });
  const fields = await prisma.customField.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } });
  const rows: Record<string, unknown>[] = [];
  for (let page = 1; page <= 100; page++) {
    const r = await service.listClients({ ...query, page }, actorOf(req));
    for (const c of r.items) {
      const values = c.fields as Record<string, unknown>;
      rows.push({
        name: c.name,
        phone: c.phone,
        phone2: c.phone2 ?? '',
        source: tn(c.source?.name),
        stage: tn(c.stage.name),
        owner: c.owner?.name ?? '',
        createdBy: c.createdBy.name,
        createdAt: formatDateLocal(c.createdAt),
        note: c.note ?? '',
        ...Object.fromEntries(fields.map((f) => [`f_${f.id}`, f.type === 'MONEY' && typeof values[f.id] === 'number' ? (values[f.id] as number) / 100 : values[f.id] === true ? '✓' : f.type === 'SELECT' && typeof values[f.id] === 'string' ? tn(values[f.id] as string) : (values[f.id] ?? '')])),
      });
    }
    if (page * query.pageSize >= r.total) break;
  }
  await sendExcel(res, h.clients, h.clients, [
    { header: h.name, key: 'name', width: 26 },
    { header: h.phone, key: 'phone' },
    { header: h.phone2, key: 'phone2' },
    { header: h.source, key: 'source' },
    { header: h.stage, key: 'stage' },
    { header: h.owner, key: 'owner', width: 22 },
    { header: h.createdBy, key: 'createdBy', width: 22 },
    { header: h.createdAt, key: 'createdAt', width: 14 },
    ...fields.map((f) => ({ header: tn(f.label), key: `f_${f.id}` })),
    { header: h.note, key: 'note', width: 40 },
  ], rows);
}

export async function exportPurchases(req: Request, res: Response) {
  const h = H[langOf(req)];
  const tn = (name?: string | null) => translateName(langOf(req), name ?? '');
  const items = await purchases.exportPurchases(purchaseListSchema.parse({ ...req.query, page: 1, pageSize: 1 }), actorOf(req));
  await sendExcel(res, h.purchases, h.purchases, [
    { header: h.date, key: 'date', width: 14 },
    { header: h.name, key: 'name', width: 26 },
    { header: h.phone, key: 'phone' },
    { header: h.product, key: 'product', width: 34 },
    { header: h.amount, key: 'amount', money: true },
    { header: h.payment, key: 'payment' },
    { header: h.owner, key: 'seller', width: 22 },
    { header: h.source, key: 'source' },
  ], items.map((p) => ({
    date: formatDateLocal(p.purchasedAt),
    name: p.client.name,
    phone: p.client.phone,
    product: p.product,
    amount: p.amount,
    payment: tn(p.paymentMethod),
    seller: p.seller.name,
    source: tn(p.client.source?.name),
  })));
}
