-- Башкы админ (дүкөндүн ээси)
ALTER TABLE "User" ADD COLUMN "isOwner" BOOLEAN NOT NULL DEFAULT false;

-- Эң биринчи түзүлгөн иштеген админ башкы админ болот
UPDATE "User" SET "isOwner" = true
WHERE "id" = (
  SELECT "id" FROM "User" WHERE "role" = 'ADMIN' AND "isActive" = true ORDER BY "createdAt" ASC LIMIT 1
);
