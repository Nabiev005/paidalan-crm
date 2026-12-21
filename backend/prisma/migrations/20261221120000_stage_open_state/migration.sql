-- Ачык кадамдын түрү: Необработан / В работе / Процесс (админ өзү тандайт)
CREATE TYPE "OpenState" AS ENUM ('NEW', 'WORK', 'PROCESS');
ALTER TABLE "PipelineStage" ADD COLUMN "openState" "OpenState" NOT NULL DEFAULT 'PROCESS';

-- Учурдагы кадамдарга азыркы эреже боюнча түр коюлат: «Необработан» / «В работе» деп аталган кадам,
-- (функциясыз так салыштыруу: базанын коддолушуна көз каранды эмес) андай кадам жок болсо, ирети боюнча биринчи жана экинчи ачык кадам
WITH s AS (
  SELECT "id", "pipelineId", trim("name") AS n,
         row_number() OVER (PARTITION BY "pipelineId" ORDER BY "sortOrder", "createdAt") AS rn
  FROM "PipelineStage" WHERE "kind" = 'OPEN' AND "isActive"
), new_named AS (
  SELECT DISTINCT ON ("pipelineId") "pipelineId", "id" FROM s WHERE n IN ('Необработан', 'НЕОБРАБОТАН', 'необработан', 'Карала элек', 'КАРАЛА ЭЛЕК', 'карала элек') ORDER BY "pipelineId", rn
), work_named AS (
  SELECT DISTINCT ON (s."pipelineId") s."pipelineId", s."id" FROM s LEFT JOIN new_named nn ON nn."pipelineId" = s."pipelineId"
  WHERE s.n IN ('В работе', 'В РАБОТЕ', 'в работе', 'Иштелүүдө', 'ИШТЕЛҮҮДӨ', 'иштелүүдө') AND s."id" IS DISTINCT FROM nn."id" ORDER BY s."pipelineId", s.rn
), new_pick AS (
  SELECT DISTINCT ON (s."pipelineId") s."pipelineId", coalesce(nn."id", s."id") AS "id" FROM s
  LEFT JOIN new_named nn ON nn."pipelineId" = s."pipelineId" LEFT JOIN work_named wn ON wn."pipelineId" = s."pipelineId"
  WHERE s."id" IS DISTINCT FROM wn."id" ORDER BY s."pipelineId", s.rn
), work_pick AS (
  SELECT DISTINCT ON (s."pipelineId") s."pipelineId", coalesce(wn."id", s."id") AS "id" FROM s
  LEFT JOIN work_named wn ON wn."pipelineId" = s."pipelineId" LEFT JOIN new_pick np ON np."pipelineId" = s."pipelineId"
  WHERE s."id" IS DISTINCT FROM np."id" ORDER BY s."pipelineId", s.rn
)
UPDATE "PipelineStage" p SET "openState" = CASE WHEN p."id" IN (SELECT "id" FROM new_pick) THEN 'NEW'::"OpenState" ELSE 'WORK'::"OpenState" END
WHERE p."id" IN (SELECT "id" FROM new_pick UNION SELECT "id" FROM work_pick);
