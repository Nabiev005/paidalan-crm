import rateLimit from 'express-rate-limit';
import { langOf, t } from '../i18n';

function handler(windowMs: number, limit: number, skipSuccessfulRequests = false) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({ error: { code: 'common.tooManyRequests', message: t(langOf(req), 'common.tooManyRequests') } });
    },
  });
}

/** Жалпы API: мүнөтүнө 300 сурам */
export const apiLimiter = handler(60 * 1000, 300);

/**
 * Кирүү жана сырсөз алмаштыруу үчүн катуураак: 15 мүнөттө 30 ийгиликсиз аракет.
 * Ийгиликтүү кирүүлөр эсептелбейт, ошондуктан ролдорду алмаштырып кирүү бөгөттөлбөйт.
 * /auth/me жана /auth/refresh жалпы лимит менен гана чектелет.
 */
export const authLimiter = handler(15 * 60 * 1000, 30, true);
