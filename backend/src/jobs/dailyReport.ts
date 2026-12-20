import { handleSchedule } from '@vercel/schedules';
import { sendDaily } from '../services/telegram.service';

/** Vercel Schedules чакырат (vercel.json → schedules). Ачык дареги жок, сырттан чакырууга болбойт */
export const dailyReport = handleSchedule(async ({ scheduledAt }) => {
  const { sent, failed } = await sendDaily(scheduledAt);
  // eslint-disable-next-line no-console
  console.log(`Күнүмдүк отчёт: жөнөтүлдү ${sent}, жөнөтүлгөн жок ${failed}`);
  if (failed) throw new Error(`Күнүмдүк отчёт ${failed} адамга жеткен жок`);
});
