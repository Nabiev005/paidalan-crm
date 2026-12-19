-- CreateEnum
CREATE TYPE "ContactOutcome" AS ENUM ('NO_ANSWER', 'THINKING', 'CALL_LATER', 'WILL_COME', 'REFUSED');

-- CreateEnum
CREATE TYPE "CashKind" AS ENUM ('INCOME', 'EXPENSE');

-- AlterEnum
ALTER TYPE "ActivityType" ADD VALUE 'CONTACT';

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "lastContactAt" TIMESTAMP(3),
ADD COLUMN     "lastOutcome" "ContactOutcome";

-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN     "shiftId" TEXT;

-- AlterTable
ALTER TABLE "Activity" ADD COLUMN     "outcome" "ContactOutcome";

-- CreateTable
CREATE TABLE "CashShift" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "openedById" TEXT NOT NULL,
    "openingCash" INTEGER NOT NULL,
    "openNote" TEXT,
    "closedAt" TIMESTAMP(3),
    "closedById" TEXT,
    "expectedCash" INTEGER,
    "countedCash" INTEGER,
    "totals" JSONB,
    "closeNote" TEXT,

    CONSTRAINT "CashShift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashMovement" (
    "id" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "kind" "CashKind" NOT NULL,
    "amount" INTEGER NOT NULL,
    "note" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CashMovement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CashShift_number_key" ON "CashShift"("number");

-- CreateIndex
CREATE INDEX "CashShift_openedAt_idx" ON "CashShift"("openedAt");

-- CreateIndex
CREATE INDEX "CashMovement_shiftId_idx" ON "CashMovement"("shiftId");

-- CreateIndex
CREATE INDEX "Client_lastOutcome_idx" ON "Client"("lastOutcome");

-- CreateIndex
CREATE INDEX "Purchase_shiftId_idx" ON "Purchase"("shiftId");

-- CreateIndex
CREATE INDEX "Activity_type_createdAt_idx" ON "Activity"("type", "createdAt");

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "CashShift"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashShift" ADD CONSTRAINT "CashShift_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashShift" ADD CONSTRAINT "CashShift_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashMovement" ADD CONSTRAINT "CashMovement_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "CashShift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashMovement" ADD CONSTRAINT "CashMovement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Бир убакта бир гана ачык нөөмөт (Prisma мындай индексти схемада көрсөтө албайт)
CREATE UNIQUE INDEX "CashShift_one_open" ON "CashShift" ((true)) WHERE "closedAt" IS NULL;
