ALTER TABLE "skin_progress_logs"
    ADD COLUMN "entry_date" DATE,
    ADD COLUMN "felt_concerns" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "felt_condition" TEXT,
    ADD COLUMN "self_trend" TEXT,
    ADD COLUMN "ai_evaluation" TEXT,
    ADD COLUMN "next_routine" JSONB;

UPDATE "skin_progress_logs"
SET "entry_date" = ("checked_at" AT TIME ZONE 'Asia/Jakarta')::date;

WITH ranked AS (
    SELECT "id", ROW_NUMBER() OVER (PARTITION BY "progress_id", "entry_date" ORDER BY "checked_at", "id") AS row_num
    FROM "skin_progress_logs"
)
UPDATE "skin_progress_logs" AS logs SET "entry_date" = NULL
FROM ranked WHERE logs."id" = ranked."id" AND ranked.row_num > 1;

ALTER TABLE "skin_progress_findings" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'present';

CREATE TABLE "skin_progress_products" (
    "id" TEXT NOT NULL,
    "log_id" TEXT NOT NULL,
    "product_id" TEXT,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "category" TEXT,
    "time_of_day" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "is_custom" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "skin_progress_products_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "skin_progress_logs_progress_id_entry_date_key" ON "skin_progress_logs"("progress_id", "entry_date");
CREATE UNIQUE INDEX "skin_progress_products_log_id_time_of_day_position_key" ON "skin_progress_products"("log_id", "time_of_day", "position");
CREATE INDEX "skin_progress_products_log_id_time_of_day_idx" ON "skin_progress_products"("log_id", "time_of_day");

ALTER TABLE "skin_progress_products" ADD CONSTRAINT "skin_progress_products_log_id_fkey" FOREIGN KEY ("log_id") REFERENCES "skin_progress_logs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "skin_progress_products" ADD CONSTRAINT "skin_progress_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
