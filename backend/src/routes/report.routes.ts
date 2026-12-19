import { Router } from 'express';
import * as c from '../controllers/report.controller';
import { requirePermission as p } from '../middleware/requirePermission';
import { asyncHandler as h } from '../utils/asyncHandler';

const r = Router();
r.get('/dashboard', p('dashboard.view'), h(c.dashboard));
r.get('/analytics', p('reports.view'), h(c.analytics));
r.get('/analytics/export', p('reports.view'), h(c.exportSellers));
r.get('/summary', p('reports.view'), h(c.summary));
export default r;
