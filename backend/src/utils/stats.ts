/** Отчеттор үчүн жөнөкөй эсептөөлөр (базага көз карандысыз, тесттелет) */

/** Конверсия пайызы, бир ондук белгиге чейин. Бөлүүчү 0 болсо — 0. */
export function conversion(won: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((won / total) * 1000) / 10;
}

/** Мурунку мезгилге салыштырмалуу өзгөрүү пайызы; мурун 0 болсо — null (салыштырууга болбойт) */
export function changePercent(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/** Ачкыч боюнча топтоп, ар бир чакага сан жана сумма чогултат */
export function bucketize<T>(
  keys: string[],
  items: T[],
  keyOf: (item: T) => string,
  valueOf: (item: T) => number = () => 1,
): Record<string, number> {
  const result: Record<string, number> = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const item of items) {
    const k = keyOf(item);
    if (k in result) result[k] += valueOf(item);
  }
  return result;
}

/**
 * Автоматтык бөлүштүрүү: эң аз ачык кардары бар сатуучуну тандайт.
 * Тең болсо — тизмедеги биринчиси (туруктуу натыйжа).
 */
export function pickLeastLoaded(sellerIds: string[], openCounts: Record<string, number>): string | null {
  let best: string | null = null;
  let bestCount = Infinity;
  for (const id of sellerIds) {
    const c = openCounts[id] ?? 0;
    if (c < bestCount) {
      best = id;
      bestCount = c;
    }
  }
  return best;
}
