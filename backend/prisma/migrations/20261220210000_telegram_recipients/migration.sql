-- Telegram'дан күнүмдүк эсеп ала турган адамдар
CREATE TABLE "TelegramRecipient" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lang" TEXT NOT NULL DEFAULT 'ky',
    "linkCode" TEXT,
    "chatId" TEXT,
    "telegramName" TEXT,
    "linkedAt" TIMESTAMP(3),
    "lastReportDay" TEXT,
    "lastSentAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "TelegramRecipient_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TelegramRecipient_linkCode_key" ON "TelegramRecipient"("linkCode");
