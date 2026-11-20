import 'dotenv/config';
import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    console.log('Connecting to database...');
    const sqlPath = path.join(process.cwd(), 'prisma/migrations/20261119000000_add_user_fields_and_chat_models/migration.sql');
    const sql = fs.readFileSync(sqlPath, 'utf-8');
    console.log('Applying migration SQL...');
    await client.query(sql);
    console.log('Migration applied successfully!');
    
    // Check tables
    const res = await client.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);
    console.log('Current tables:', res.rows.map(r => r.table_name));

    // Check user columns
    const userCols = await client.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_name = 'users';
    `);
    console.log('User columns:', userCols.rows.map(r => r.column_name));
  } catch (error) {
    console.error('Migration error:', error);
  } finally {
    client.release();
    await pool.end();
  }
}

main();

