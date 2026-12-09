import pool from '../config/db.js';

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
    select: 'SELECT * FROM Customers',
    search: 'name LIKE ? OR phone LIKE ? OR email LIKE ?',
    columns: ['name', 'phone', 'email', 'address'],
    required: ['name'],
  },
};

const getDefinition = (resource) => definitions[resource];

export async function listRecords(req, res, next) {
  try {
    const definition = getDefinition(req.params.resource);
    if (!definition) return res.status(404).json({ message: 'Resource not found.' });
    const search = (req.query.search || '').trim();
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
    const searchColumns = definition.search.split(' OR ').length;
    const where = search ? ` WHERE ${definition.search}` : '';
    const values = search ? Array(searchColumns).fill(`%${search}%`) : [];
    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM ${definition.table} ${where}`,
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
    const [rows] = await pool.execute(`${definition.select} WHERE ${req.params.resource === 'products' ? 'p.id' : req.params.resource === 'categories' ? 'c.id' : 'id'} = ? LIMIT 1`, [req.params.id]);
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
    const missing = definition.required.find((field) => req.body[field] === undefined || req.body[field] === '');
    if (missing) return res.status(400).json({ message: `${missing.replaceAll('_', ' ')} is required.` });
    const columns = definition.columns.filter((column) => req.body[column] !== undefined);
    const values = columns.map((column) => req.body[column] === '' ? null : req.body[column]);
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
    const columns = definition.columns.filter((column) => req.body[column] !== undefined);
    if (!columns.length) return res.status(400).json({ message: 'Provide at least one field to update.' });
    const values = columns.map((column) => req.body[column] === '' ? null : req.body[column]);
    const [result] = await pool.execute(
      `UPDATE ${definition.table} SET ${columns.map((column) => `${column} = ?`).join(', ')} WHERE id = ?`,
      [...values, req.params.id],
    );
    if (!result.affectedRows) return res.status(404).json({ message: 'Record not found.' });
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
