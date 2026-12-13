import { Router } from 'express';
import * as c from '../controllers/auth.controller';
import { auth } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimit';
import { asyncHandler as h } from '../utils/asyncHandler';

const r = Router();
r.post('/login', authLimiter, h(c.login));
r.post('/google', authLimiter, h(c.google));
r.get('/config', h(c.config));
r.get('/demo-accounts', h(c.demoAccounts));
r.post('/refresh', h(c.refresh));
r.get('/me', auth, h(c.me));
r.post('/logout', auth, h(c.logout));
r.post('/change-password', authLimiter, auth, h(c.changePassword));
export default r;
