-- The Regular tier's two Annual Dinner passes both read "Regular" (one was cloned from the other).
-- Like the Younger Batches tier, the cheaper becomes "Single" and the dearer "With spouse", which asks
-- for the spouse's name at checkout. Runs only while both are still titled "Regular", so a pass
-- already renamed in the admin panel is left as it is. Seats, prices and notes are not touched.
WITH ranked AS (
  SELECT "id", row_number() OVER (ORDER BY "price", "id") AS "n", count(*) OVER () AS "total"
  FROM "event_passes"
  WHERE "event_name" = 'annual-dinner' AND "tier_group" = 'regular'
),
target AS (
  SELECT r."id", r."n" FROM ranked r
  WHERE r."total" = 2
    AND NOT EXISTS (
      SELECT 1 FROM "event_passes" p
      WHERE p."event_name" = 'annual-dinner' AND p."tier_group" = 'regular' AND p."title" <> 'Regular'
    )
)
UPDATE "event_passes" p SET
  "title" = CASE WHEN t."n" = 1 THEN 'Single' ELSE 'With spouse' END,
  "label" = CASE WHEN t."n" = 1 THEN 'Regular · Single' ELSE 'Regular · With spouse' END,
  "includes_spouse" = (t."n" = 2),
  "display_order" = (SELECT min("display_order") FROM "event_passes" WHERE "event_name" = 'annual-dinner' AND "tier_group" = 'regular') + t."n" - 1,
  "updated_at" = now()
FROM target t
WHERE p."id" = t."id";
