import { Router } from 'express';
import * as c from '../controllers/settings.controller';
import * as tg from '../controllers/telegram.controller';
import { requirePermission as p } from '../middleware/requirePermission';
import { asyncHandler as h } from '../utils/asyncHandler';

const r = Router();
const admin = p('settings.manage');

// Маалымдамалар бардык кирген колдонуучуларга керек (формалар, чыпкалар)
r.get('/reference', h(c.reference));
r.put('/', admin, h(c.updateSettings));

r.post('/pipelines', admin, h(c.createPipeline));
r.patch('/pipelines/:id', admin, h(c.updatePipeline));
r.delete('/pipelines/:id', admin, h(c.deletePipeline));

r.put('/menu', admin, h(c.updateMenu));
r.delete('/menu', admin, h(c.resetMenu));
r.delete('/dashboard', admin, h(c.resetDashboard));
r.put('/dashboard', admin, h(c.updateDashboard));

r.post('/report-pages', admin, h(c.createReportPage));
r.patch('/report-pages/:id', admin, h(c.updateReportPage));
r.delete('/report-pages/:id', admin, h(c.deleteReportPage));

r.post('/stages', admin, h(c.createStage));
r.patch('/stages/:id', admin, h(c.updateStage));
r.delete('/stages/:id', admin, h(c.deleteStage));

r.post('/sources', admin, h(c.createSource));
r.patch('/sources/:id', admin, h(c.updateSource));
r.delete('/sources/:id', admin, h(c.deleteSource));

r.post('/task-types', admin, h(c.createTaskType));
r.patch('/task-types/:id', admin, h(c.updateTaskType));
r.delete('/task-types/:id', admin, h(c.deleteTaskType));

r.post('/fields', admin, h(c.createField));
r.put('/fields/:id', admin, h(c.updateField));
r.delete('/fields/:id', admin, h(c.deleteField));

r.put('/reorder/:kind', admin, h(c.reorder));

r.get('/users', p('users.manage'), h(c.users));
r.post('/users', p('users.manage'), h(c.createUser));
r.patch('/users/:id', p('users.manage'), h(c.updateUser));
r.post('/users/:id/unlock', p('users.manage'), h(c.unlockUser));
r.post('/users/:id/transfer', p('users.manage'), h(c.transferClients));

r.get('/telegram', admin, h(tg.overview));
r.post('/telegram', admin, h(tg.create));
r.post('/telegram/sync', admin, h(tg.sync));
r.post('/telegram/:id/send', admin, h(tg.send));
r.delete('/telegram/:id', admin, h(tg.remove));

r.get('/audit', p('audit.view'), h(c.auditLog));
export default r;
