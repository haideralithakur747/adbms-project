import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { parseSqlScript } from '../src/config/schemaRunner.js';

test('keeps procedure body semicolons together when a custom delimiter is used', () => {
  const statements = parseSqlScript(`
    CREATE TABLE example (id INT);
    DELIMITER $$
    CREATE PROCEDURE sample()
    BEGIN
      SELECT 1;
      SELECT 2;
    END$$
    DELIMITER ;
    CREATE VIEW example_view AS SELECT id FROM example;
  `);

  assert.equal(statements.length, 3);
  assert.match(statements[1], /SELECT 1;\s+SELECT 2;/);
  assert.match(statements[1], /END$/);
});

test('schema is safe to apply to the configured database without dropping user data', async () => {
  const schema = await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8');
  const statements = parseSqlScript(schema);

  assert.ok(statements.some((statement) => statement.includes('CREATE TABLE IF NOT EXISTS Users')));
  assert.ok(statements.some((statement) => statement.includes("role ENUM('admin', 'staff')")));
  assert.ok(statements.some((statement) => statement.includes('CREATE PROCEDURE sp_process_sale')));
  assert.ok(statements.some((statement) => statement.includes('CREATE TRIGGER trg_sale_items_decrease_stock')));
  assert.ok(statements.some((statement) => statement.includes('CREATE OR REPLACE VIEW v_sales_summary')));
  assert.ok(statements.some((statement) => statement.includes('s.user_id')));
  assert.ok(statements.every((statement) => !/^\s*(DROP\s+(DATABASE|TABLE)|TRUNCATE)\b/i.test(statement)));
  assert.ok(statements.every((statement) => !/^\s*(CREATE DATABASE|USE)\b/i.test(statement)));
});
