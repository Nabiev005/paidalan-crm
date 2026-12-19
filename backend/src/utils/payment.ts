/**
 * Төлөм түрү базада колдонуучу тандаган тилдеги текст катары сакталат.
 * Касса үчүн накталайды таануу керек (frontend'дин payment.cash тексттери менен бирдей, payment.test.ts текшерет).
 */
const CASH_LABELS = ['накталай', 'наличные', 'наличными', 'cash'];

export function isCash(method: string | null | undefined): boolean {
  return !!method && CASH_LABELS.includes(method.trim().toLowerCase());
}

export interface ShiftTotals {
  sales: number;
  salesAmount: number;
  cashSales: number;
  nonCashSales: number;
  /** Төлөм түрү жазылбаган сатуулар: кассага кошулбайт */
  unknownSales: number;
  income: number;
  expense: number;
  expected: number;
}

/** Кассада канча накталай болушу керек: башындагы + накталай сатуу + кирим − чыгым */
export function shiftTotals(
  openingCash: number,
  purchases: { amount: number; paymentMethod: string | null }[],
  movements: { kind: 'INCOME' | 'EXPENSE'; amount: number }[],
): ShiftTotals {
  const add = (items: { amount: number }[]) => items.reduce((s, i) => s + i.amount, 0);
  const cashSales = add(purchases.filter((p) => isCash(p.paymentMethod)));
  const unknownSales = add(purchases.filter((p) => !p.paymentMethod));
  const salesAmount = add(purchases);
  const income = add(movements.filter((m) => m.kind === 'INCOME'));
  const expense = add(movements.filter((m) => m.kind === 'EXPENSE'));
  return {
    sales: purchases.length,
    salesAmount,
    cashSales,
    nonCashSales: salesAmount - cashSales - unknownSales,
    unknownSales,
    income,
    expense,
    expected: openingCash + cashSales + income - expense,
  };
}
