import { z } from 'zod';
import { optionalText, pagination } from './common';

/** Int'ке баткан эң чоң сумма: 20 млн сом */
const cash = z.coerce.number().int().min(0).max(20_000_000_00);

export const openShiftSchema = z.object({ openingCash: cash, note: optionalText(300) });

export const movementSchema = z.object({
  kind: z.enum(['INCOME', 'EXPENSE']),
  amount: cash.refine((v) => v > 0, { message: 'v.invalid' }),
  note: z.string().trim().min(2).max(200),
});

export const closeShiftSchema = z.object({ countedCash: cash, note: optionalText(500) });

export const shiftListSchema = pagination;
