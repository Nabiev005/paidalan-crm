import { Router } from 'express';
import * as c from '../controllers/cash.controller';
import { requirePermission as p } from '../middleware/requirePermission';
import { asyncHandler as h } from '../utils/asyncHandler';

const r = Router();
r.use(p('cash.manage'));
r.get('/current', h(c.current));
r.post('/open', h(c.open));
r.post('/close', h(c.close));
r.post('/movements', h(c.addMovement));
r.delete('/movements/:id', h(c.deleteMovement));
r.get('/active', p('reports.view'), h(c.active));
r.get('/hours', p('reports.view'), h(c.hours));
r.get('/shifts', h(c.list));
r.get('/shifts/:id', h(c.get));
export default r;
