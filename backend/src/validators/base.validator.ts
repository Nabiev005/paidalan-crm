import { z } from 'zod';
import { id, pagination, rangeQuery } from './common';

export const baseListSchema = pagination.extend({
  q: z.string().trim().max(100).optional(),
  status: z.enum(['NONE', 'NO_ANSWER', 'THINKING', 'CALL_LATER', 'WILL_COME', 'REFUSED', 'SOLD']).optional(),
  ownerId: id.optional(),
  sourceId: id.optional(),
});

export const journalSchema = pagination.merge(rangeQuery).extend({
  q: z.string().trim().max(100).optional(),
  kind: z.enum(['CONTACT', 'PURCHASE', 'STAGE_CHANGED', 'NOTE', 'CREATED']).optional(),
  ownerId: id.optional(),
});
