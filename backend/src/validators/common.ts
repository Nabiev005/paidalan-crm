import { z } from 'zod';

/** Тыйын менен сумма (бүтүн, терс эмес) */
export const money = z.coerce.number().int().min(0).max(100_000_000_00);
export const positiveMoney = z.coerce.number().int().min(1).max(100_000_000_00);

export const id = z.string().min(1).max(64);

/** +996XXXXXXXXX же 0XXXXXXXXX форматтары, сакталганда +996 форматына келтирилет */
export const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .refine((v) => /^(\+996\d{9}|0\d{9}|996\d{9})$/.test(v), { message: 'v.phone' })
  .transform((v) => (v.startsWith('+') ? v : v.startsWith('996') ? `+${v}` : `+996${v.slice(1)}`));

export const optionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'v.date' });

export const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

export const rangeQuery = z.object({
  preset: z.enum(['today', 'yesterday', 'week', 'month', 'quarter', 'year', 'custom']).default('month'),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

export const idParam = z.object({ id });

export const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, { message: 'v.invalid' });

/** ISO дата-убакыт (мисалы 2026-12-12T14:30:00.000Z) */
export const isoDateTime = z.string().datetime({ offset: true, message: 'v.date' });

export const boolQuery = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');
