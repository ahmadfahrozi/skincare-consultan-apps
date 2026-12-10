CREATE TABLE "skin_progress" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "skin_progress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "skin_progress_logs" (
    "id" TEXT NOT NULL,
    "progress_id" TEXT NOT NULL,
    "analysis_id" TEXT,
    "is_baseline" BOOLEAN NOT NULL DEFAULT false,
    "checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estimated_skin_type" TEXT NOT NULL,
    "confidence" TEXT NOT NULL,
    "overall_summary" TEXT NOT NULL,
    "routine_used" TEXT,
    "new_products" TEXT,
    "reaction" TEXT,
    "additional_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "skin_progress_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "skin_progress_findings" (
    "id" TEXT NOT NULL,
    "log_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "observation" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "confidence" TEXT NOT NULL,
    CONSTRAINT "skin_progress_findings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "skin_progress_photos" (
    "id" TEXT NOT NULL,
    "log_id" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "skin_progress_photos_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "skin_progress_logs_analysis_id_key" ON "skin_progress_logs"("analysis_id");
CREATE INDEX "skin_progress_user_id_status_idx" ON "skin_progress"("user_id", "status");
CREATE INDEX "skin_progress_user_id_started_at_idx" ON "skin_progress"("user_id", "started_at");
CREATE INDEX "skin_progress_logs_progress_id_checked_at_idx" ON "skin_progress_logs"("progress_id", "checked_at");
CREATE UNIQUE INDEX "skin_progress_findings_log_id_key_key" ON "skin_progress_findings"("log_id", "key");
CREATE UNIQUE INDEX "skin_progress_photos_log_id_key" ON "skin_progress_photos"("log_id");

ALTER TABLE "skin_progress" ADD CONSTRAINT "skin_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "skin_progress_logs" ADD CONSTRAINT "skin_progress_logs_progress_id_fkey" FOREIGN KEY ("progress_id") REFERENCES "skin_progress"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "skin_progress_logs" ADD CONSTRAINT "skin_progress_logs_analysis_id_fkey" FOREIGN KEY ("analysis_id") REFERENCES "skin_analyses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "skin_progress_findings" ADD CONSTRAINT "skin_progress_findings_log_id_fkey" FOREIGN KEY ("log_id") REFERENCES "skin_progress_logs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "skin_progress_photos" ADD CONSTRAINT "skin_progress_photos_log_id_fkey" FOREIGN KEY ("log_id") REFERENCES "skin_progress_logs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
