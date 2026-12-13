import type { MessageKey } from '../i18n';

/** Колдонуучуга көрсөтүлүүчү ката. code — i18n ачкычы. */
export class AppError extends Error {
  constructor(
    public status: number,
    public code: MessageKey,
    public params: Record<string, string | number> = {},
  ) {
    super(code);
  }
}

export const notFound = () => new AppError(404, 'common.notFound');
export const forbidden = () => new AppError(403, 'auth.forbidden');
export const badRequest = (code: MessageKey, params?: Record<string, string | number>) =>
  new AppError(400, code, params);
export const conflict = (code: MessageKey, params?: Record<string, string | number>) =>
  new AppError(409, code, params);
