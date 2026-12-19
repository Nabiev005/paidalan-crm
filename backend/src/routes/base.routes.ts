import { Router } from 'express';
import * as c from '../controllers/base.controller';
import { requirePermission as p } from '../middleware/requirePermission';
import { asyncHandler as h } from '../utils/asyncHandler';

const r = Router();
r.use(p('base.view'));
r.get('/', h(c.list));
r.get('/journal', h(c.journal));
r.get('/export', p('clients.export'), h(c.exportBase));
export default r;
