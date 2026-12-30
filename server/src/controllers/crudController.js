import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';

const definitions = {
  products: {
    table: 'Products',
    select: `SELECT p.*, c.name AS category_name FROM Products p
      JOIN Categories c ON c.id = p.category_id`,
    search: 'p.name LIKE ? OR p.sku LIKE ? OR c.name LIKE ?',
    columns: ['name', 'sku', 'category_id', 'purchase_price', 'selling_price', 'quantity', 'low_stock_threshold'],
    required: ['name', 'sku', 'category_id', 'purchase_price', 'selling_price', 'quantity'],
  },
  categories: {
    table: 'Categories',
    select: `SELECT c.*, COUNT(p.id) AS product_count FROM Categories c
      LEFT JOIN Products p ON p.category_id = c.id GROUP BY c.id`,
    search: 'c.name LIKE ? OR c.description LIKE ?',
    columns: ['name', 'description'],
    required: ['name'],
  },
  customers: {
    table: 'Customers',
    select: `SELECT id, name, phone, email, address, created_at, updated_at,
      (password_hash IS NOT NULL) AS has_portal FROM Customers`,
    search: 'name LIKE ? OR phone LIKE ? OR email LIKE ?',
    columns: ['name', 'phone', 'email', 'address'],
    required: ['name'],
  },
};
const countFrom = {
  products: 'Products p JOIN Categories c ON c.id = p.category_id',
  categories: 'Categories c',
  customers: 'Customers',
};
const numericFields = {
  products: { purchase_price: 'price', selling_price: 'price', category_id: 'id', quantity: 'quantity', low_stock_threshold: 'quantity' },
};

const getDefinition = (resource) => definitions[resource];

function validateRecord(resource, body, partial = false) {
  const definition = getDefinition(resource);
  for (const field of definition.required) {
    if ((!partial || body[field] !== undefined) && (body[field] === null || (typeof body[field] === 'string' && !body[field].trim()))) {
      return `${field.replaceAll('_', ' ')} is required.`;
    }
    if (!partial && body[field] === undefined) return `${field.replaceAll('_', ' ')} is required.`;
  }
  for (const [field, type] of Object.entries(numericFields[resource] || {})) {
    if (body[field] === undefined) continue;
    if (body[field] === null || body[field] === '') return `${field.replaceAll('_', ' ')} must be a valid number.`;
    const value = Number(body[field]);
    if (!Number.isFinite(value) || value < 0 || (type !== 'price' && !Number.isInteger(value))) {
      return `${field.replaceAll('_', ' ')} must be a valid ${type === 'price' ? 'non-negative amount' : 'non-negative whole number'}.`;
    }
    if (type === 'id' && value === 0) return `${field.replaceAll('_', ' ')} must be greater than zero.`;
  }
  if (resource === 'customers' && body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
    return 'Enter a valid email address.';
  }
  if (resource === 'customers' && body.password) {
    if (typeof body.password !== 'string' || body.password.length < 8) return 'Portal password must be at least 8 characters.';
    if (!partial && !body.email) return 'An email address is required to give a customer a portal login.';
  }
  if (resource === 'products' && body.purchase_price !== undefined && body.selling_price !== undefined
      && Number(body.selling_price) < Number(body.purchase_price)) {
    return 'Selling price must be at least the purchase price.';
  }
  return null;
}

export async function listRecords(req, res, next) {
  try {
    const definition = getDefinition(req.params.resource);
    if (!definition) return res.status(404).json({ message: 'Resource not found.' });
    const search = (req.query.search || '').trim();
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
    const searchColumns = definition.search.split(' OR ').length;
    const conditions = [];
    const values = [];
    if (search) {
      conditions.push(`(${definition.search})`);
      values.push(...Array(searchColumns).fill(`%${search}%`));
    }
    if (req.params.resource === 'products') {
      if (req.query.category_id !== undefined) {
        const categoryId = Number(req.query.category_id);
        if (!Number.isInteger(categoryId) || categoryId < 1) {
          return res.status(400).json({ message: 'Choose a valid category filter.' });
        }
        conditions.push('p.category_id = ?');
        values.push(categoryId);
      }
      const stockConditions = {
        in_stock: 'p.quantity > p.low_stock_threshold',
        low_stock: 'p.quantity > 0 AND p.quantity <= p.low_stock_threshold',
        out_of_stock: 'p.quantity = 0',
      };
      if (req.query.status !== undefined) {
        if (!Object.hasOwn(stockConditions, req.query.status)) {
          return res.status(400).json({ message: 'Choose a valid stock status filter.' });
        }
        conditions.push(stockConditions[req.query.status]);
      }
    }
    const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM ${countFrom[req.params.resource]}${where}`,
      values,
    );
    let order = req.params.resource === 'products'
      ? ' ORDER BY p.created_at DESC'
      : req.params.resource === 'categories' ? ' ORDER BY c.name' : ' ORDER BY created_at DESC';
    const [items] = await pool.execute(
      `${definition.select}${where}${order} LIMIT ? OFFSET ?`,
      [...values, limit, (page - 1) * limit],
    );
    res.json({ items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    next(error);
  }
}

export async function getRecord(req, res, next) {
  try {
    const definition = getDefinition(req.params.resource);
    if (!definition) return res.status(404).json({ message: 'Resource not found.' });
    const resource = req.params.resource;
    const query = resource === 'categories'
      ? `SELECT c.*, COUNT(p.id) AS product_count FROM Categories c
         LEFT JOIN Products p ON p.category_id = c.id
         WHERE c.id = ? GROUP BY c.id LIMIT 1`
      : `${definition.select} WHERE ${resource === 'products' ? 'p.id' : 'id'} = ? LIMIT 1`;
    const [rows] = await pool.execute(query, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Record not found.' });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
}

export async function createRecord(req, res, next) {
  try {
    const definition = getDefinition(req.params.resource);
    if (!definition) return res.status(404).json({ message: 'Resource not found.' });
    const validationError = validateRecord(req.params.resource, req.body);
    if (validationError) return res.status(400).json({ message: validationError });
    const columns = definition.columns.filter((column) => req.body[column] !== undefined
      && !(numericFields[req.params.resource]?.[column] && req.body[column] === ''));
    const values = columns.map((column) => req.body[column] === '' ? null : req.body[column]);
    if (req.params.resource === 'customers' && req.body.password) {
      columns.push('password_hash');
      values.push(await bcrypt.hash(req.body.password, 12));
    }
    const [result] = await pool.execute(
      `INSERT INTO ${definition.table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
      values,
    );
    res.status(201).json({ id: result.insertId, message: 'Record created successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function updateRecord(req, res, next) {
  try {
    const definition = getDefinition(req.params.resource);
    if (!definition) return res.status(404).json({ message: 'Resource not found.' });
    const columns = definition.columns.filter((column) => req.body[column] !== undefined
      && !(numericFields[req.params.resource]?.[column] && req.body[column] === ''));
    const setPassword = req.params.resource === 'customers' && !!req.body.password;
    if (!columns.length && !setPassword) return res.status(400).json({ message: 'Provide at least one field to update.' });
    const validationError = validateRecord(req.params.resource, req.body, true);
    if (validationError) return res.status(400).json({ message: validationError });
    if (req.params.resource === 'products' && (req.body.purchase_price !== undefined || req.body.selling_price !== undefined)) {
      const [[current]] = await pool.execute(
        'SELECT purchase_price, selling_price FROM Products WHERE id = ?',
        [req.params.id],
      );
      if (!current) return res.status(404).json({ message: 'Record not found.' });
      const purchasePrice = Number(req.body.purchase_price ?? current.purchase_price);
      const sellingPrice = Number(req.body.selling_price ?? current.selling_price);
      if (sellingPrice < purchasePrice) {
        return res.status(400).json({ message: 'Selling price must be at least the purchase price.' });
      }
    }
    const values = columns.map((column) => req.body[column] === '' ? null : req.body[column]);
    if (setPassword) {
      columns.push('password_hash');
      values.push(await bcrypt.hash(req.body.password, 12));
    }
    const [result] = await pool.execute(
      `UPDATE ${definition.table} SET ${columns.map((column) => `${column} = ?`).join(', ')} WHERE id = ?`,
      [...values, req.params.id],
    );
    if (!result.affectedRows) {
      const [[record]] = await pool.execute(`SELECT id FROM ${definition.table} WHERE id = ?`, [req.params.id]);
      if (!record) return res.status(404).json({ message: 'Record not found.' });
    }
    res.json({ message: 'Record updated successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteRecord(req, res, next) {
  try {
    const definition = getDefinition(req.params.resource);
    if (!definition) return res.status(404).json({ message: 'Resource not found.' });
    const [result] = await pool.execute(`DELETE FROM ${definition.table} WHERE id = ?`, [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Record not found.' });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
}

export async function listInventory(req, res, next) {
  try {
    const search = `%${(req.query.search || '').trim()}%`;
    const [items] = await pool.execute(`
      SELECT p.id, p.name, p.sku, p.quantity, p.low_stock_threshold,
             p.selling_price, c.name AS category_name,
             CASE WHEN p.quantity = 0 THEN 'Out of Stock'
                  WHEN p.quantity <= p.low_stock_threshold THEN 'Low Stock'
                  ELSE 'In Stock' END AS status
      FROM Products p JOIN Categories c ON c.id = p.category_id
      WHERE p.name LIKE ? OR p.sku LIKE ? OR c.name LIKE ?
      ORDER BY p.quantity ASC, p.name ASC
    `, [search, search, search]);
    res.json(items);
  } catch (error) {
    next(error);
  }
}
