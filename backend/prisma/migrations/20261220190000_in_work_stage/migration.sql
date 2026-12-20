-- Клиенттин талабы: «В работе» («Иштелүүдө») кадамы биринчи кадамдан кийин турат.
-- Кардарлардын кадамы өзгөрбөйт. Мындай кадамы бар сатуу жолуна тийбейт.
CREATE TEMP TABLE _work_stage AS
SELECT p.id AS "pipelineId", f."sortOrder" AS after
FROM "Pipeline" p
JOIN LATERAL (
  SELECT "sortOrder" FROM "PipelineStage"
  WHERE "pipelineId" = p.id AND kind = 'OPEN' AND "isActive"
  ORDER BY "sortOrder", "createdAt" LIMIT 1
) f ON true
WHERE NOT EXISTS (
  SELECT 1 FROM "PipelineStage" s
  WHERE s."pipelineId" = p.id AND s."isActive" AND trim(s.name) IN ('Иштелүүдө', 'иштелүүдө', 'В работе', 'в работе')
);

UPDATE "PipelineStage" s SET "sortOrder" = s."sortOrder" + 1
FROM _work_stage w WHERE s."pipelineId" = w."pipelineId" AND s."sortOrder" > w.after;

INSERT INTO "PipelineStage" (id, "pipelineId", name, color, kind, "sortOrder", "isActive")
SELECT 'cwork' || substr(md5(random()::text || w."pipelineId"), 1, 20), w."pipelineId", 'Иштелүүдө', '#14B8A6', 'OPEN', w.after + 1, true
FROM _work_stage w;

DROP TABLE _work_stage;
