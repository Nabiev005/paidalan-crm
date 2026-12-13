import type { Request } from 'express';
import type { Actor } from '../utils/actor';

export function actorOf(req: Request): Actor {
  return { id: req.user!.id, role: req.user!.role, ip: req.ip };
}
