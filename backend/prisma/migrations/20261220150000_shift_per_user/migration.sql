-- Смена эми ар бир кызматкердики: бир адамда бир гана ачык смена (мурда бүт дүкөнгө бирөө болчу)
DROP INDEX "CashShift_one_open";
CREATE UNIQUE INDEX "CashShift_one_open_per_user" ON "CashShift" ("openedById") WHERE "closedAt" IS NULL;
