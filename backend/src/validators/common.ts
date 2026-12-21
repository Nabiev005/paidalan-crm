import { z } from 'zod';

/** Тыйын менен сумма (бүтүн, терс эмес) */
export const money = z.coerce.number().int().min(0).max(100_000_000_00);
export const positiveMoney = z.coerce.number().int().min(1).max(100_000_000_00);

export const id = z.string().min(1).max(64);

/** Кыргызстандын (+996, 0…), Россиянын жана Казакстандын (+7, 8…) номерлери. Сакталганда +996… же +7… болот */
export function normalizePhone(raw: string): string | null {
  const v = raw.trim().replace(/[\s()-]/g, '');
  if (/^\+996\d{9}$/.test(v)) return v;
  if (/^996\d{9}$/.test(v)) return `+${v}`;
  if (/^0\d{9}$/.test(v)) return `+996${v.slice(1)}`;
  if (/^\+7\d{10}$/.test(v)) return v;
  if (/^[78]\d{10}$/.test(v)) return `+7${v.slice(1)}`;
  return null;
}

export const phone = z
  .string()
  .refine((v) => normalizePhone(v) !== null, { message: 'v.phone' })
  .transform((v) => normalizePhone(v)!);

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
