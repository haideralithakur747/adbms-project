
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseSqlScript } from './schemaRunner.js';

export let pool;
let initialization;

function getConfiguration() {
  const { DB_HOST, DB_USER, DB_NAME, SEED_EMAIL, SEED_PASSWORD } = process.env;
  if (!DB_HOST || !DB_USER || !DB_NAME) {
    throw new Error('Set DB_HOST, DB_USER, and DB_NAME in server/.env.');
  }
  if (!/^[A-Za-z0-9_]{1,64}$/.test(DB_NAME)) {
    throw new Error('DB_NAME must be 1–64 letters, numbers, or underscores.');
  }
  if (!SEED_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(SEED_EMAIL)) {
    throw new Error('Set a valid SEED_EMAIL in server/.env.');
  }
  if (!SEED_PASSWORD || SEED_PASSWORD.length < 12) {
    throw new Error('Set SEED_PASSWORD to a password of at least 12 characters in server/.env.');
  }

  const port = Number(process.env.DB_PORT || 3306);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be a valid port number.');
  }

  return {
    host: DB_HOST,
    port,
    user: DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: DB_NAME,
    seedEmail: SEED_EMAIL.trim().toLowerCase(),
    seedPassword: SEED_PASSWORD,
  };
}

function createPool(configuration) {
  return mysql.createPool({
    host: configuration.host,
    port: configuration.port,
    user: configuration.user,
    password: configuration.password,
    database: configuration.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    decimalNumbers: true,
    dateStrings: true,
    allowPublicKeyRetrieval: true,
  });
}

async function ensureAdministrator(databasePool, email, password) {
  const [existing] = await databasePool.execute(
    'SELECT id FROM Users WHERE email = ? LIMIT 1',
    [email],
  );
  if (existing.length) {
    await databasePool.execute('UPDATE Users SET role = ? WHERE id = ?', ['admin', existing[0].id]);
    return false;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await databasePool.execute(
    `INSERT INTO Users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')
     ON DUPLICATE KEY UPDATE id = id`,
    ['Store Admin', email, passwordHash],
  );
  return true;
}

async function migrateUserRoles(databasePool, databaseName) {
  const [columns] = await databasePool.execute(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'Users' AND COLUMN_NAME = 'role'`,
    [databaseName],
  );
  if (!columns.length) {
    await databasePool.query("ALTER TABLE Users ADD COLUMN role ENUM('admin', 'staff') NOT NULL DEFAULT 'staff' AFTER password_hash");
  }
}

// Upgrades an existing database in place: customers can optionally have a portal login.
async function migrateCustomerLogins(databasePool, databaseName) {
  const [columns] = await databasePool.execute(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'Customers' AND COLUMN_NAME = 'password_hash'`,
    [databaseName],
  );
  if (!columns.length) {
    await databasePool.query('ALTER TABLE Customers ADD COLUMN password_hash VARCHAR(255) NULL AFTER address');
  }
  const [indexes] = await databasePool.execute(
    `SELECT INDEX_NAME FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'Customers' AND INDEX_NAME = 'uq_customers_email'`,
    [databaseName],
  );
  if (!indexes.length) {
    await databasePool.query('ALTER TABLE Customers ADD UNIQUE KEY uq_customers_email (email)');
  }
}

async function initialize() {
  const configuration = getConfiguration();
  let bootstrapConnection;
  try {
    bootstrapConnection = await mysql.createConnection({
      host: configuration.host,
      port: configuration.port,
      user: configuration.user,
      password: configuration.password,
      allowPublicKeyRetrieval: true,
    });
    await bootstrapConnection.query(
      `CREATE DATABASE IF NOT EXISTS \`${configuration.database}\`
       CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
    );
  } catch (error) {
    throw new Error(`Could not connect to MySQL or create database "${configuration.database}": ${error.message}`, { cause: error });
  } finally {
    if (bootstrapConnection) await bootstrapConnection.end();
  }

  pool = createPool(configuration);
  try {
    const schemaPath = fileURLToPath(new URL('../../database/schema.sql', import.meta.url));
    const schema = await readFile(schemaPath, 'utf8');
    const statements = parseSqlScript(schema);
    for (let index = 0; index < statements.length; index += 1) {
      try {
        await pool.query(statements[index]);
      } catch (error) {
        throw new Error(`Schema initialization failed at statement ${index + 1}: ${error.message}`, { cause: error });
      }
    }

    await migrateUserRoles(pool, configuration.database);
    await migrateCustomerLogins(pool, configuration.database);
    const administratorCreated = await ensureAdministrator(
      pool,
      configuration.seedEmail,
      configuration.seedPassword,
    );
    await pool.query('SELECT 1');
    console.log(`MySQL database "${configuration.database}" is ready; administrator ${administratorCreated ? 'created' : 'already exists'}.`);
    return pool;
  } catch (error) {
    await pool.end();
    pool = undefined;
    throw error;
  }
}

export function initializeDatabase() {
  if (!initialization) {
    initialization = initialize().catch((error) => {
      initialization = undefined;
      throw error;
    });
  }
  return initialization;
}
