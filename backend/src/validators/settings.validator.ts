import { z } from 'zod';
import { hexColor, id, optionalText } from './common';

const ROLES = ['ADMIN', 'SELLER', 'REGISTRAR'] as const;

export const settingsSchema = z.object({
  companyName: z.string().trim().min(2).max(100),
  phone: optionalText(50),
  address: optionalText(300),
  autoAssign: z.boolean(),
});

export const pipelineSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: hexColor,
  isActive: z.boolean().optional(),
});

export const stageSchema = z.object({
  pipelineId: id.optional(),
  name: z.string().trim().min(1).max(60),
  color: hexColor,
  kind: z.enum(['OPEN', 'WON', 'LOST']),
  openState: z.enum(['NEW', 'WORK', 'PROCESS']).optional(),
  isActive: z.boolean().optional(),
});

export const sourceSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: hexColor,
  isActive: z.boolean().optional(),
});

export const TASK_ICONS = ['phone', 'message', 'meeting', 'mail', 'other'] as const;

export const taskTypeSchema = z.object({
  name: z.string().trim().min(1).max(60),
  icon: z.enum(TASK_ICONS),
  isActive: z.boolean().optional(),
});

export const customFieldSchema = z
  .object({
    label: z.string().trim().min(1).max(60),
    type: z.enum(['TEXT', 'TEXTAREA', 'NUMBER', 'MONEY', 'SELECT', 'DATE', 'CHECKBOX']),
    options: z.array(z.string().trim().min(1).max(60)).max(50).default([]),
    required: z.boolean().default(false),
    showInList: z.boolean().default(false),
    isActive: z.boolean().optional(),
  })
  .refine((v) => v.type !== 'SELECT' || v.options.length > 0, { message: 'v.required', path: ['options'] })
  .transform((v) => ({ ...v, options: v.type === 'SELECT' ? [...new Set(v.options)] : [] }));

export const reorderSchema = z.object({ ids: z.array(id).min(1).max(200) });

/** Google аккаунтунун email'и (кичине тамга менен сакталат) */
const email = z.string().trim().toLowerCase().max(200).email({ message: 'v.email' });

export const userCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(50)
    .regex(/^[a-z0-9._]+$/, { message: 'v.username' }),
  // Google менен кирсе, сырсөз милдеттүү эмес (email'ди гана берсе болот)
  password: z.string().min(8).max(100).optional(),
  email: email.optional(),
  role: z.enum(ROLES),
  phone: optionalText(30),
}).refine((v) => !!v.password || !!v.email, { message: 'v.passwordOrEmail', path: ['password'] });

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(ROLES).optional(),
  phone: optionalText(30),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(100).optional(),
  email: email.nullable().optional(),
});

export const transferSchema = z.object({ toUserId: id });

export const auditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
  userId: id.optional(),
});

/** Telegram'дан отчёт ала турган адам */
export const telegramRecipientSchema = z.object({
  name: z.string().trim().min(2).max(60),
  lang: z.enum(['ky', 'ru']).default('ru'),
});
