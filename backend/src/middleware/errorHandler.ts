import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodIssue } from 'zod';
import { Prisma } from '@prisma/client';
import { AppError } from '../utils/errors';
import { isMessageKey, langOf, t, type Lang } from '../i18n';
import { translateName } from '../i18n/names';

/** Zod катасын колдонуучунун тилине которот */
function zodIssueMessage(lang: Lang, issue: ZodIssue): string {
  if (isMessageKey(issue.message)) return t(lang, issue.message);
  switch (issue.code) {
    case 'invalid_type':
      return issue.received === 'undefined' || issue.received === 'null' ? t(lang, 'v.required') : t(lang, 'v.invalidType');
    case 'too_small':
      return issue.type === 'string'
        ? Number(issue.minimum) <= 1
          ? t(lang, 'v.required')
          : t(lang, 'v.tooShort', { min: Number(issue.minimum) })
        : t(lang, 'v.tooSmall', { min: Number(issue.minimum) });
    case 'too_big':
      return issue.type === 'string' ? t(lang, 'v.tooLong', { max: Number(issue.maximum) }) : t(lang, 'v.tooBig', { max: Number(issue.maximum) });
    case 'invalid_enum_value':
      return t(lang, 'v.invalidEnum');
    default:
      return t(lang, 'v.invalid');
  }
}

/** Катанын ичиндеги кадамдын же талаанын аты да колдонуучунун тилинде чыгат */
function nameParams(lang: Lang, params: AppError['params']) {
  return Object.fromEntries(Object.entries(params ?? {}).map(([k, v]) => [k, (k === 'stage' || k === 'field') && typeof v === 'string' ? translateName(lang, v) : v]));
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ error: { code: 'common.notFound', message: t(langOf(req), 'common.notFound') } });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  const lang = langOf(req);

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'common.validation',
        message: t(lang, 'common.validation'),
        fields: err.issues.map((i) => ({ path: i.path.join('.'), message: zodIssueMessage(lang, i) })),
      },
    });
  }

  // express.json() туура эмес JSON алса (мисалы, бузук текст же strict режимде жөнөкөй маани)
  if (typeof err === 'object' && err !== null && (err as { type?: string }).type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'common.validation', message: t(lang, 'common.validation') } });
  }

  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: t(lang, err.code, nameParams(lang, err.params)) } });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const field = Array.isArray(err.meta?.target) ? (err.meta!.target as string[]).join(', ') : String(err.meta?.target ?? '');
      return res.status(409).json({ error: { code: 'common.duplicate', message: t(lang, 'common.duplicate', { field }) } });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ error: { code: 'common.notFound', message: t(lang, 'common.notFound') } });
    }
    if (err.code === 'P2003') {
      return res.status(409).json({ error: { code: 'common.inUse', message: t(lang, 'common.inUse') } });
    }
  }

  // eslint-disable-next-line no-console
  console.error(err);
  return res.status(500).json({ error: { code: 'common.internal', message: t(lang, 'common.internal') } });
}
