import 'dotenv/config';
import { Pool } from 'pg';

async function applyMigration() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  const client = await pool.connect();
  try {
    console.log('Applying skin_analyses migration...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS "skin_analyses" (
        "id" TEXT NOT NULL,
        "user_id" TEXT,
        "estimated_skin_type" TEXT NOT NULL,
        "confidence" TEXT NOT NULL DEFAULT 'Medium',
        "overall_summary" TEXT NOT NULL,
        "analysis_result" JSONB NOT NULL,
        "recommended_products" JSONB,
        "image_url" TEXT,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "skin_analyses_pkey" PRIMARY KEY ("id")
      );
    `);

    // Add constraint if not exists
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'skin_analyses_user_id_fkey'
        ) THEN
          ALTER TABLE "skin_analyses" 
          ADD CONSTRAINT "skin_analyses_user_id_fkey" 
          FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
      END $$;
    `);

    console.log('✅ Migration skin_analyses applied successfully!');
  } finally {
    client.release();
    await pool.end();
  }
}

applyMigration().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
