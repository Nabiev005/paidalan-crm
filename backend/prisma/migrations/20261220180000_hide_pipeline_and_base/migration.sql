-- Клиенттин талабы: менюдан «Ноутбук сатуу» (негизги сатуу жолу) жана «База» азырынча алынат.
-- Маалымат өчпөйт. Админ аларды Жөндөөлөр → Меню бөлүмүнөн көз белгиси менен кайра көрсөтө алат.
WITH target AS (
  SELECT key, ord FROM (
    SELECT 'pipeline:' || p.id AS key, 1 AS ord
    FROM (SELECT id FROM "Pipeline" WHERE "isActive" ORDER BY (name = 'Ноутбук сатуу') DESC, "sortOrder", "createdAt" LIMIT 1) p
    UNION ALL
    SELECT 'base', 2
  ) t
),
current AS (
  SELECT id, CASE WHEN jsonb_typeof(menu) = 'array' THEN menu ELSE '[]'::jsonb END AS menu FROM "Setting"
)
UPDATE "Setting" s
SET menu =
  -- Админ мурда сактаган меню: иретин жана аттарын сактап, экөөнү гана жашырабыз
  COALESCE((
    SELECT jsonb_agg(CASE WHEN i.item->>'key' IN (SELECT key FROM target) THEN i.item || '{"hidden": true}'::jsonb ELSE i.item END ORDER BY i.n)
    FROM jsonb_array_elements(c.menu) WITH ORDINALITY AS i(item, n)
  ), '[]'::jsonb)
  ||
  -- Менюда али жок болсо, жашырылган абалда кошобуз
  COALESCE((
    SELECT jsonb_agg(jsonb_build_object('key', t.key, 'label', NULL, 'hidden', true, 'roles', jsonb_build_array('ADMIN', 'SELLER')) ORDER BY t.ord)
    FROM target t
    WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(c.menu) e WHERE e->>'key' = t.key)
  ), '[]'::jsonb)
FROM current c
WHERE c.id = s.id;
