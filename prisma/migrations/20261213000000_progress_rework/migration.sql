-- Non-destructive rework for the Skin Progress monitoring flow.
-- IF NOT EXISTS keeps this migration safe for databases that were
-- previously synced with `prisma db push` (no migration history).

ALTER TABLE "skin_progress_logs"
    ADD COLUMN IF NOT EXISTS "photo_quality" JSONB,
    ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'update',
    ADD COLUMN IF NOT EXISTS "product_evaluation" TEXT;

ALTER TABLE "skin_progress_findings"
    ADD COLUMN IF NOT EXISTS "change_explanation" TEXT;

-- Existing logs keep working as regular update entries.
UPDATE "skin_progress_logs"
SET "source" = 'baseline'
WHERE "is_baseline" = true AND "source" = 'update';
