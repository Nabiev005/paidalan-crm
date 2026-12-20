import type { Request, Response } from 'express';
import * as service from '../services/cash.service';
import { actorOf } from './helpers';
import { idParam } from '../validators/common';
import { closeShiftSchema, movementSchema, openShiftSchema, shiftHoursSchema, shiftListSchema } from '../validators/cash.validator';

export async function current(req: Request, res: Response) {
  res.json(await service.current(actorOf(req)));
}

export async function active(_req: Request, res: Response) {
  res.json(await service.listActive());
}

export async function hours(req: Request, res: Response) {
  res.json(await service.hours(shiftHoursSchema.parse(req.query)));
}

export async function list(req: Request, res: Response) {
  res.json(await service.listShifts(shiftListSchema.parse(req.query), actorOf(req)));
}

export async function get(req: Request, res: Response) {
  res.json(await service.getShift(idParam.parse(req.params).id, actorOf(req)));
}

export async function open(req: Request, res: Response) {
  res.status(201).json(await service.openShift(openShiftSchema.parse(req.body), actorOf(req)));
}

export async function close(req: Request, res: Response) {
  res.json(await service.closeShift(closeShiftSchema.parse(req.body), actorOf(req)));
}

export async function addMovement(req: Request, res: Response) {
  res.status(201).json(await service.addMovement(movementSchema.parse(req.body), actorOf(req)));
}

export async function deleteMovement(req: Request, res: Response) {
  await service.deleteMovement(idParam.parse(req.params).id, actorOf(req));
  res.status(204).end();
}
