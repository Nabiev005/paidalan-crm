import type { NextFunction, Request, RequestHandler, Response } from 'express';

/** async контроллерлердин каталарын errorHandler'ге өткөрөт */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };
