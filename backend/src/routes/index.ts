import { Router } from 'express';
import { auth } from '../middleware/auth';
import authRoutes from './auth.routes';
import clientRoutes from './client.routes';
import purchaseRoutes from './purchase.routes';
import taskRoutes from './task.routes';
import reportRoutes from './report.routes';
import settingsRoutes from './settings.routes';
import baseRoutes from './base.routes';
import cashRoutes from './cash.routes';
import notificationRoutes from './notification.routes';

/** Бардык маршруттар /api астында */
const api = Router();

api.get('/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
api.use('/auth', authRoutes);

api.use(auth);
api.use('/clients', clientRoutes);
api.use('/purchases', purchaseRoutes);
api.use('/tasks', taskRoutes);
api.use('/reports', reportRoutes);
api.use('/base', baseRoutes);
api.use('/cash', cashRoutes);
api.use('/settings', settingsRoutes);
api.use('/notifications', notificationRoutes);

export default api;
