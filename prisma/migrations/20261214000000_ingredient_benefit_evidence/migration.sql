ALTER TABLE "ingredients"
    ADD COLUMN IF NOT EXISTS "inci_name" TEXT,
    ADD COLUMN IF NOT EXISTS "aliases" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN IF NOT EXISTS "limitations" TEXT;

CREATE TABLE IF NOT EXISTS "ingredient_benefit_evidence" (
    "id" TEXT NOT NULL,
    "ingredient_id" TEXT NOT NULL,
    "benefit_id" TEXT NOT NULL,
    "source_names" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "source_urls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "evidence_level" TEXT NOT NULL DEFAULT 'unverified',
    "review_status" TEXT NOT NULL DEFAULT 'needs_review',
    "evidence_summary" TEXT,
    "limitations" TEXT,
    "source_caveat" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ingredient_benefit_evidence_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ingredient_benefit_evidence_ingredient_id_benefit_id_idx"
    ON "ingredient_benefit_evidence"("ingredient_id", "benefit_id");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ingredient_benefit_evidence_ingredient_id_benefit_id_fkey'
    ) THEN
        ALTER TABLE "ingredient_benefit_evidence"
            ADD CONSTRAINT "ingredient_benefit_evidence_ingredient_id_benefit_id_fkey"
            FOREIGN KEY ("ingredient_id", "benefit_id")
            REFERENCES "ingredient_benefits"("ingredient_id", "benefit_id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
