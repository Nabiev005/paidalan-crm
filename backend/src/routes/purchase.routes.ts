import { Router } from 'express';
import * as c from '../controllers/client.controller';
import { requirePermission as p } from '../middleware/requirePermission';
import { asyncHandler as h } from '../utils/asyncHandler';

const r = Router();
r.get('/', p('purchases.view'), h(c.listPurchases));
r.get('/export', p('clients.export'), h(c.exportPurchases));
r.delete('/:id', p('clients.delete'), h(c.deletePurchase));
export default r;
