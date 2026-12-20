import type { Request, Response } from 'express';
import * as service from '../services/telegram.service';
import { telegramRecipientSchema } from '../validators/settings.validator';
import { idParam } from '../validators/common';
import { actorOf } from './helpers';

export async function overview(_req: Request, res: Response) {
  res.json(await service.overview());
}
export async function create(req: Request, res: Response) {
  res.status(201).json(await service.createRecipient(telegramRecipientSchema.parse(req.body), actorOf(req)));
}
export async function sync(_req: Request, res: Response) {
  res.json({ linked: await service.syncLinks() });
}
export async function send(req: Request, res: Response) {
  await service.sendNow(idParam.parse(req.params).id, actorOf(req));
  res.status(204).end();
}
export async function remove(req: Request, res: Response) {
  await service.deleteRecipient(idParam.parse(req.params).id, actorOf(req));
  res.status(204).end();
}
