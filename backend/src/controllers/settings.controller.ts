import type { Request, Response } from 'express';
import * as service from '../services/settings.service';
import { menuSchema, reportPageSchema, widgetsSchema } from '../config/layout';
import {
  auditQuerySchema,
  pipelineSchema,
  customFieldSchema,
  reorderSchema,
  settingsSchema,
  sourceSchema,
  stageSchema,
  taskTypeSchema,
  transferSchema,
  userCreateSchema,
  userUpdateSchema,
} from '../validators/settings.validator';
import { idParam } from '../validators/common';
import { actorOf } from './helpers';

const id = (req: Request) => idParam.parse(req.params).id;

export async function reference(_req: Request, res: Response) {
  res.json(await service.getReference());
}
export async function updateSettings(req: Request, res: Response) {
  res.json(await service.updateSettings(settingsSchema.parse(req.body), actorOf(req)));
}

// Этаптар
export async function createStage(req: Request, res: Response) {
  res.status(201).json(await service.createStage(stageSchema.parse(req.body), actorOf(req)));
}
export async function updateStage(req: Request, res: Response) {
  res.json(await service.updateStage(id(req), stageSchema.partial().parse(req.body), actorOf(req)));
}
export async function deleteStage(req: Request, res: Response) {
  await service.deleteStage(id(req), actorOf(req));
  res.status(204).end();
}

// Булактар
export async function createSource(req: Request, res: Response) {
  res.status(201).json(await service.createSource(sourceSchema.parse(req.body), actorOf(req)));
}
export async function updateSource(req: Request, res: Response) {
  res.json(await service.updateSource(id(req), sourceSchema.partial().parse(req.body), actorOf(req)));
}
export async function deleteSource(req: Request, res: Response) {
  await service.deleteSource(id(req), actorOf(req));
  res.status(204).end();
}

// Задача түрлөрү
export async function createTaskType(req: Request, res: Response) {
  res.status(201).json(await service.createTaskType(taskTypeSchema.parse(req.body), actorOf(req)));
}
export async function updateTaskType(req: Request, res: Response) {
  res.json(await service.updateTaskType(id(req), taskTypeSchema.partial().parse(req.body), actorOf(req)));
}
export async function deleteTaskType(req: Request, res: Response) {
  await service.deleteTaskType(id(req), actorOf(req));
  res.status(204).end();
}

// Кошумча талаалар
export async function createField(req: Request, res: Response) {
  res.status(201).json(await service.createField(customFieldSchema.parse(req.body), actorOf(req)));
}
export async function updateField(req: Request, res: Response) {
  res.json(await service.updateField(id(req), customFieldSchema.parse(req.body), actorOf(req)));
}
export async function deleteField(req: Request, res: Response) {
  await service.deleteField(id(req), actorOf(req));
  res.status(204).end();
}

const REORDER_MODELS = { pipelines: 'pipeline', stages: 'pipelineStage', sources: 'leadSource', 'task-types': 'taskType', fields: 'customField' } as const;

export async function reorder(req: Request, res: Response) {
  const model = REORDER_MODELS[req.params.kind as keyof typeof REORDER_MODELS];
  if (!model) return res.status(404).end();
  await service.reorder(model, reorderSchema.parse(req.body).ids, actorOf(req));
  res.status(204).end();
}

// Колдонуучулар
export async function users(_req: Request, res: Response) {
  res.json(await service.listUsers());
}
export async function createUser(req: Request, res: Response) {
  res.status(201).json(await service.createUser(userCreateSchema.parse(req.body), actorOf(req)));
}
export async function updateUser(req: Request, res: Response) {
  res.json(await service.updateUser(id(req), userUpdateSchema.parse(req.body), actorOf(req)));
}

export async function unlockUser(req: Request, res: Response) {
  res.json(await service.unlockUser(id(req), actorOf(req)));
}
export async function transferClients(req: Request, res: Response) {
  res.json(await service.transferClients(id(req), transferSchema.parse(req.body).toUserId, actorOf(req)));
}

export async function auditLog(req: Request, res: Response) {
  const q = auditQuerySchema.parse(req.query);
  res.json(await service.listAudit(q.page, q.pageSize, q.userId));
}

// Воронкалар
export async function createPipeline(req: Request, res: Response) {
  res.status(201).json(await service.createPipeline(pipelineSchema.parse(req.body), actorOf(req)));
}
export async function updatePipeline(req: Request, res: Response) {
  res.json(await service.updatePipeline(id(req), pipelineSchema.partial().parse(req.body), actorOf(req)));
}
export async function deletePipeline(req: Request, res: Response) {
  await service.deletePipeline(id(req), actorOf(req));
  res.status(204).end();
}

// Меню жана башкы бет
export async function updateMenu(req: Request, res: Response) {
  res.json(await service.updateMenu(menuSchema.parse(req.body), actorOf(req)));
}
export async function updateDashboard(req: Request, res: Response) {
  res.json(await service.updateDashboard(widgetsSchema.parse(req.body), actorOf(req)));
}

// Отчет беттери
export async function createReportPage(req: Request, res: Response) {
  res.status(201).json(await service.createReportPage(reportPageSchema.parse(req.body), actorOf(req)));
}
export async function updateReportPage(req: Request, res: Response) {
  res.json(await service.updateReportPage(id(req), reportPageSchema.partial().parse(req.body), actorOf(req)));
}
export async function deleteReportPage(req: Request, res: Response) {
  await service.deleteReportPage(id(req), actorOf(req));
  res.status(204).end();
}
export async function resetMenu(req: Request, res: Response) {
  await service.resetLayout('menu', actorOf(req));
  res.status(204).end();
}
export async function resetDashboard(req: Request, res: Response) {
  await service.resetLayout('dashboard', actorOf(req));
  res.status(204).end();
}
