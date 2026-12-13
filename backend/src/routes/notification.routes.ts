import { Router } from 'express';
import { listNotifications } from '../services/notification.service';
import { actorOf } from '../controllers/helpers';
import { asyncHandler as h } from '../utils/asyncHandler';

const r = Router();

// Ар бир колдонуучу өз эскертүүлөрүн гана алат
r.get(
  '/',
  h(async (req, res) => {
    res.json(await listNotifications(actorOf(req)));
  }),
);

export default r;
