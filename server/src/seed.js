import 'dotenv/config';
import bcrypt from 'bcryptjs';
import pool from './config/db.js';

const email = (process.env.SEED_EMAIL || '').trim().toLowerCase();
const password = process.env.SEED_PASSWORD || '';
if (!email || password.length < 12) {
  throw new Error('Set SEED_EMAIL and a SEED_PASSWORD of at least 12 characters in server/.env.');
}
const hash = await bcrypt.hash(password, 12);
await pool.execute(
  `INSERT INTO Users (name, email, password_hash) VALUES (?, ?, ?)
   ON DUPLICATE KEY UPDATE name = VALUES(name), password_hash = VALUES(password_hash)`,
  ['Store Admin', email, hash],
);
console.log(`Admin account ready for ${email}`);
await pool.end();
