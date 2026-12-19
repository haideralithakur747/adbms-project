import 'dotenv/config';
import app from './app.js';
import { initializeDatabase, pool } from './config/db.js';

const port = Number(process.env.PORT || 5000);

try {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set to a random value of at least 32 characters.');
  }
  await initializeDatabase();
  app.listen(port, () => console.log(`Dukaan360 API listening on http://localhost:${port}`));
} catch (error) {
  console.error(`Dukaan360 startup failed: ${error.message}`);
  if (pool) await pool.end();
  process.exitCode = 1;
}
