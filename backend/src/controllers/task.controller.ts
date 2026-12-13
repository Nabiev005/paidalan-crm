import type { Request, Response } from 'express';
import * as service from '../services/task.service';
import { actorOf } from './helpers';
import { idParam } from '../validators/common';
import { taskCompleteSchema, taskCreateSchema, taskListSchema, taskUpdateSchema } from '../validators/task.validator';

export async function list(req: Request, res: Response) {
  res.json(await service.listTasks(taskListSchema.parse(req.query), actorOf(req)));
}
export async function create(req: Request, res: Response) {
  res.status(201).json(await service.createTask(taskCreateSchema.parse(req.body), actorOf(req)));
}
export async function update(req: Request, res: Response) {
  res.json(await service.updateTask(idParam.parse(req.params).id, taskUpdateSchema.parse(req.body), actorOf(req)));
}
export async function complete(req: Request, res: Response) {
  res.json(await service.completeTask(idParam.parse(req.params).id, taskCompleteSchema.parse(req.body).result, actorOf(req)));
}
export async function reopen(req: Request, res: Response) {
  res.json(await service.reopenTask(idParam.parse(req.params).id, actorOf(req)));
}
export async function remove(req: Request, res: Response) {
  await service.deleteTask(idParam.parse(req.params).id, actorOf(req));
  res.status(204).end();
}
