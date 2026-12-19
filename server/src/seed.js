import 'dotenv/config';
import { initializeDatabase, pool } from './config/db.js';

try {
  await initializeDatabase();
  console.log('Database schema is ready; the administrator account was created if it was missing.');
} catch (error) {
  console.error(`Seed failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  if (pool) await pool.end();
}
