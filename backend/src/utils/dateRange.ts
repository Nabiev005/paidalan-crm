/**
 * Мөөнөт эсептөө. Дүкөн Бишкек убактысы менен иштейт (UTC+6, жайкы убакыт жок).
 */

export const TZ_OFFSET_MINUTES = 360;
const OFFSET_MS = TZ_OFFSET_MINUTES * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type RangePreset = 'today' | 'yesterday' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

export interface DateRange {
  start: Date; // кошо алганда
  end: Date; // кошпогондо
}

/** UTC убакытты жергиликтүү "күндүн башына" тегеректейт (UTC Date катары кайтарат) */
export function startOfLocalDay(date: Date): Date {
  const local = date.getTime() + OFFSET_MS;
  const dayStartLocal = Math.floor(local / DAY_MS) * DAY_MS;
  return new Date(dayStartLocal - OFFSET_MS);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** Жергиликтүү дата "YYYY-MM-DD" ачкычы (группалоо үчүн) */
export function localDateKey(date: Date): string {
  return new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

/** Жергиликтүү ай ачкычы "YYYY-MM" */
export function localMonthKey(date: Date): string {
  return new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 7);
}

/** "2026-12-12" → ошол күндүн жергиликтүү башы (UTC Date) */
export function parseLocalDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`Invalid date: ${value}`);
  return new Date(Date.parse(`${value}T00:00:00.000Z`) - OFFSET_MS);
}

/** Жергиликтүү айдын башы */
export function startOfLocalMonth(date: Date): Date {
  const key = localMonthKey(date);
  return parseLocalDate(`${key}-01`);
}

export function addLocalMonths(date: Date, months: number): Date {
  const local = new Date(date.getTime() + OFFSET_MS);
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth() + months;
  const d = local.getUTCDate();
  // айдын акыркы күнүнөн ашпайт (31-январь + 1 ай = 28/29-февраль)
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const result = Date.UTC(y, m, Math.min(d, lastDay), local.getUTCHours(), local.getUTCMinutes(), local.getUTCSeconds());
  return new Date(result - OFFSET_MS);
}

export function resolveRange(preset: RangePreset, from?: string, to?: string, now: Date = new Date()): DateRange {
  const today = startOfLocalDay(now);
  const tomorrow = addDays(today, 1);
  switch (preset) {
    case 'today':
      return { start: today, end: tomorrow };
    case 'yesterday':
      return { start: addDays(today, -1), end: today };
    case 'week':
      return { start: addDays(today, -6), end: tomorrow };
    case 'month':
      return { start: addDays(today, -29), end: tomorrow };
    case 'quarter':
      return { start: addDays(today, -89), end: tomorrow };
    case 'year': {
      const start = startOfLocalMonth(addLocalMonths(today, -11));
      return { start, end: tomorrow };
    }
    case 'custom': {
      if (!from || !to) throw new Error('custom range requires from and to');
      const start = parseLocalDate(from);
      const end = addDays(parseLocalDate(to), 1);
      if (end <= start) throw new Error('invalid range');
      return { start, end };
    }
    default:
      return { start: today, end: tomorrow };
  }
}

/** Алдыңкы ушундай узундуктагы мөөнөт (салыштыруу үчүн) */
export function previousRange(range: DateRange): DateRange {
  const len = range.end.getTime() - range.start.getTime();
  return { start: new Date(range.start.getTime() - len), end: range.start };
}

/** Мөөнөттөгү бардык күндөрдүн ачкычтары */
export function listDayKeys(range: DateRange): string[] {
  const keys: string[] = [];
  for (let t = range.start.getTime(); t < range.end.getTime(); t += DAY_MS) {
    keys.push(localDateKey(new Date(t)));
  }
  return keys;
}

export function listMonthKeys(range: DateRange): string[] {
  const keys: string[] = [];
  let cursor = startOfLocalMonth(range.start);
  while (cursor < range.end) {
    keys.push(localMonthKey(cursor));
    cursor = addLocalMonths(cursor, 1);
  }
  return keys;
}

/** Excel жана тексттер үчүн: 12.12.2026 */
export function formatDateLocal(date: Date): string {
  const [y, m, d] = localDateKey(date).split('-');
  return `${d}.${m}.${y}`;
}
