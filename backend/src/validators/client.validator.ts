import { z } from 'zod';
import { id, isoDate, isoDateTime, optionalText, pagination, phone, positiveMoney, rangeQuery, boolQuery } from './common';

const name = z.string().trim().min(2).max(100);

export const clientCreateSchema = z.object({
  name,
  phone,
  phone2: phone.optional().nullable(),
  sourceId: id,
  /** Кайсы воронкага каттоо (берилбесе — биринчи воронка) */
  pipelineId: id.optional(),
  stageId: id.optional(),
  ownerId: id.optional().nullable(),
  fields: z.record(z.unknown()).default({}),
  note: optionalText(2000),
});

export const clientUpdateSchema = z.object({
  name: name.optional(),
  phone: phone.optional(),
  phone2: phone.optional().nullable(),
  sourceId: id.optional(),
  fields: z.record(z.unknown()).optional(),
  note: optionalText(2000),
});

export const clientListSchema = pagination.merge(rangeQuery.partial()).extend({
  q: z.string().trim().max(100).optional(),
  pipelineId: id.optional(),
  stageId: id.optional(),
  sourceId: id.optional(),
  /** сатуучунун id'си же "none" — бекитилбегендер */
  ownerId: id.optional(),
  createdById: id.optional(),
  kind: z.enum(['NEW', 'WORK', 'PROCESS', 'WON', 'LOST']).optional(),
  sort: z.enum(['createdAt', 'updatedAt', 'name']).default('createdAt'),
});

export const boardSchema = z.object({
  pipelineId: id.optional(),
  q: z.string().trim().max(100).optional(),
  sourceId: id.optional(),
  ownerId: id.optional(),
  /** Сатылды/Баш тартты мамычаларында акыркы канча күндүкүн көрсөтүү */
  closedDays: z.coerce.number().int().min(1).max(365).default(30),
});

export const purchaseInputSchema = z.object({
  product: z.string().trim().min(2).max(200),
  amount: positiveMoney,
  paymentMethod: optionalText(50),
  note: optionalText(500),
  purchasedAt: isoDate.optional(),
});

export const moveStageSchema = z.object({
  stageId: id,
  lostReason: optionalText(300),
  purchase: purchaseInputSchema.optional(),
});

export const assignSchema = z.object({ ownerId: id.nullable() });

export const noteSchema = z.object({ text: z.string().trim().min(1).max(2000) });

export const CONTACT_OUTCOMES = ['NO_ANSWER', 'THINKING', 'CALL_LATER', 'WILL_COME', 'REFUSED'] as const;

export const contactSchema = z.object({
  outcome: z.enum(CONTACT_OUTCOMES),
  /** Кардар эмне деди */
  text: optionalText(1000),
  /** Кийинки байланышка тапшырма (милдеттүү эмес) */
  followUp: z.object({ title: z.string().trim().min(2).max(200), dueAt: isoDateTime }).optional(),
});

export const purchaseListSchema = pagination.merge(rangeQuery.partial()).extend({
  q: z.string().trim().max(100).optional(),
  sellerId: id.optional(),
  sourceId: id.optional(),
});

export const exportSchema = z.object({ all: boolQuery.optional() });
