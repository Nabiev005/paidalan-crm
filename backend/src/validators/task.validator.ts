import { z } from 'zod';
import { id, isoDateTime, optionalText, pagination } from './common';

export const taskCreateSchema = z.object({
  clientId: id,
  typeId: id.optional().nullable(),
  title: z.string().trim().min(2).max(200),
  dueAt: isoDateTime,
  assigneeId: id.optional(),
});

export const taskUpdateSchema = z.object({
  typeId: id.optional().nullable(),
  title: z.string().trim().min(2).max(200).optional(),
  dueAt: isoDateTime.optional(),
  assigneeId: id.optional(),
});

export const taskCompleteSchema = z.object({ result: optionalText(1000) });

export const taskListSchema = pagination.extend({
  status: z.enum(['open', 'overdue', 'today', 'upcoming', 'done', 'all']).default('open'),
  /** "me" — өзүмдүкү, "all" — баары (админ гана), же колдонуучунун id'си */
  assignee: z.string().max(64).default('me'),
  typeId: id.optional(),
  clientId: id.optional(),
});
