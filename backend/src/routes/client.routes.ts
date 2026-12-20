import { Router } from 'express';
import * as c from '../controllers/client.controller';
import { requirePermission as p } from '../middleware/requirePermission';
import { requireShift } from '../middleware/requireShift';
import { asyncHandler as h } from '../utils/asyncHandler';

const r = Router();
r.get('/', p('clients.view'), h(c.list));
r.get('/board', p('pipeline.view'), h(c.board));
r.get('/export', p('clients.export'), h(c.exportClients));
r.get('/check-phone', p('clients.create'), h(c.checkPhone));
r.post('/', p('clients.create'), requireShift, h(c.create));
r.get('/:id', p('clients.view'), h(c.get));
r.patch('/:id', p('clients.edit'), requireShift, h(c.update));
r.delete('/:id', p('clients.delete'), requireShift, h(c.remove));
r.post('/:id/stage', p('pipeline.move'), requireShift, h(c.move));
// Сатуучу бекитилбеген кардарды өзүнө ала алат — текшерүү сервисте
r.post('/:id/assign', p('clients.assign', 'pipeline.move'), requireShift, h(c.assign));
r.post('/:id/notes', p('clients.edit'), requireShift, h(c.note));
// Сүйлөшүүнүн жыйынтыгы: көтөрбөдү, ойлонот, келет...
r.post('/:id/contacts', p('pipeline.move'), requireShift, h(c.contact));
r.post('/:id/purchases', p('purchases.manage'), requireShift, h(c.addPurchase));
export default r;
