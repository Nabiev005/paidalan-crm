/**
 * Акча тыйын менен бүтүн сан катары сакталат: 1 сом = 100 тыйын.
 * Бул файл акча менен иштөөнүн жалгыз жери.
 */

export const TYIYN_PER_SOM = 100;

/** Сомду (сан же сап) тыйынга айлантат: 31900 → 3190000 */
export function toTyiyn(som: number | string): number {
  const n = typeof som === 'string' ? Number(som.replace(/\s/g, '').replace(',', '.')) : som;
  if (!Number.isFinite(n)) throw new Error(`Invalid money value: ${som}`);
  return Math.round(n * TYIYN_PER_SOM);
}

/** Тыйынды сомго айлантат: 3190000 → 31900 */
export function toSom(tyiyn: number): number {
  return tyiyn / TYIYN_PER_SOM;
}

/** 3190000 → "31 900 сом"; 3190050 → "31 900,50 сом" */
export function formatMoney(tyiyn: number, currency = 'сом'): string {
  const negative = tyiyn < 0;
  const abs = Math.abs(Math.round(tyiyn));
  const som = Math.floor(abs / TYIYN_PER_SOM);
  const rest = abs % TYIYN_PER_SOM;
  const grouped = String(som).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const frac = rest ? `,${String(rest).padStart(2, '0')}` : '';
  return `${negative ? '-' : ''}${grouped}${frac} ${currency}`.trim();
}

/** Сумманын пайызы, тыйынга чейин тегеректелет */
export function percentOf(tyiyn: number, percent: number): number {
  return Math.round((tyiyn * percent) / 100);
}

/** Пайызды төмөн карай тегеректеп эсептейт (бонус үчүн — кардарга ашыкча берилбейт) */
export function percentOfFloor(tyiyn: number, percent: number): number {
  return Math.floor((tyiyn * percent) / 100);
}

export function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

/**
 * Сумманы n бөлүккө бөлөт, калдык акыркы бөлүккө кошулат.
 * 10000 / 3 → [3333, 3333, 3334]
 */
export function splitEvenly(total: number, parts: number): number[] {
  if (parts <= 0) throw new Error('parts must be positive');
  const base = Math.floor(total / parts);
  const result = Array.from({ length: parts }, () => base);
  result[parts - 1] += total - base * parts;
  return result;
}

/**
 * Сумманы салмактарга пропорционалдуу бөлөт (тыйынга чейин так).
 * Мисалы заказдын арзандатуусун товарларга бөлүштүрүү үчүн.
 */
export function allocateProportionally(total: number, weights: number[]): number[] {
  const weightSum = sum(weights);
  if (weightSum === 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / weightSum);
  const floored = raw.map(Math.floor);
  let remainder = total - sum(floored);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (remainder <= 0) break;
    floored[i] += 1;
    remainder -= 1;
  }
  return floored;
}
