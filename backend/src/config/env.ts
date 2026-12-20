import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL талап кылынат'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET кеминде 32 белги болушу керек'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET кеминде 32 белги болушу керек'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('1d'),
  JWT_REFRESH_TTL_REMEMBER: z.string().default('30d'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  // Google менен кирүү (Google Cloud → OAuth Client ID). Бош болсо, Google баскычы чыкпайт
  GOOGLE_CLIENT_ID: z.string().trim().default(''),
  // Биринчи Google кирүүсүндө админ болуп түзүлө турган email'дер (үтүр менен)
  ADMIN_EMAILS: z.string().default(''),
  // Директорго күнүмдүк отчёт жөнөтүүчү Telegram бот (@BotFather берген токен). Бош болсо, бот өчүк
  TELEGRAM_BOT_TOKEN: z.string().trim().default(''),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Чөйрө өзгөрмөлөрү туура эмес:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment variables');
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean),
  adminEmails: parsed.data.ADMIN_EMAILS.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
  isProd: parsed.data.NODE_ENV === 'production',
};
