import { Router } from 'express';
import * as c from '../controllers/task.controller';
import { requirePermission as p } from '../middleware/requirePermission';
import { requireShift } from '../middleware/requireShift';
import { asyncHandler as h } from '../utils/asyncHandler';

const r = Router();
r.get('/', p('tasks.view'), h(c.list));
r.post('/', p('tasks.manage'), requireShift, h(c.create));
r.patch('/:id', p('tasks.manage'), requireShift, h(c.update));
r.post('/:id/complete', p('tasks.manage'), requireShift, h(c.complete));
r.post('/:id/reopen', p('tasks.manage'), requireShift, h(c.reopen));
r.delete('/:id', p('tasks.manage'), requireShift, h(c.remove));
export default r;
