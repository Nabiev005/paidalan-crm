-- Күнүмдүк эсеп орус тилинде кетет (клиенттин талабы)
ALTER TABLE "TelegramRecipient" ALTER COLUMN "lang" SET DEFAULT 'ru';
UPDATE "TelegramRecipient" SET "lang" = 'ru' WHERE "lang" <> 'ru';
