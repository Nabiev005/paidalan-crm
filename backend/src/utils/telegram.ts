import { env } from '../config/env';
import { AppError } from './errors';

export interface TgUpdate {
  update_id: number;
  message?: { text?: string; chat: { id: number; type: string }; from?: { first_name?: string; last_name?: string; username?: string } };
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Telegram Bot API'ге сурам. Дарегинде токен бар, ошондуктан каталарга дарек эч качан кошулбайт.
 * Telegram убактылуу жооп бербесе, үч жолуга чейин кайталайт.
 */
export async function telegram<T>(method: string, body: Record<string, unknown> = {}): Promise<T> {
  if (!env.TELEGRAM_BOT_TOKEN) throw new AppError(400, 'telegram.notConfigured');
  for (let attempt = 1; ; attempt++) {
    let status = 0;
    let wait = attempt * 1000;
    try {
      const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });
      status = res.status;
      const json = (await res.json()) as { ok: boolean; result: T; parameters?: { retry_after?: number } };
      if (json.ok) return json.result;
      if (json.parameters?.retry_after) wait = Math.min(json.parameters.retry_after, 5) * 1000;
    } catch {
      // Тармак катасы: төмөндө кайталанат
    }
    if (status === 401 || status === 404) throw new AppError(400, 'telegram.badToken');
    if (status === 403) throw new AppError(400, 'telegram.blocked');
    const temporary = status === 0 || status === 429 || status >= 500;
    if (!temporary || attempt === 3) {
      // eslint-disable-next-line no-console
      console.error(`Telegram ${method}: ${status || 'тармак катасы'}`);
      throw new AppError(502, 'telegram.unavailable');
    }
    await pause(wait);
  }
}
