import { pool } from '../config/db.js';

function validateItems(items) {
  if (!Array.isArray(items) || !items.length) return 'Add at least one product to the sale.';
  if (items.some((item) => !item || !Number.isInteger(Number(item.productId))
      || Number(item.productId) < 1 || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1)) {
    return 'Each sale item needs a valid product and a quantity of at least one.';
  }
  return null;
}

function normalizeItems(items) {
  const quantities = new Map();
  for (const item of items) {
    const productId = Number(item.productId);
    quantities.set(productId, (quantities.get(productId) || 0) + Number(item.quantity));
  }
  return [...quantities].map(([productId, quantity]) => ({ productId, quantity }));
}

function validateCustomerId(customerId) {
  return customerId === null || customerId === undefined || customerId === ''
    || (Number.isInteger(Number(customerId)) && Number(customerId) > 0);
}

export async function listSales(req, res, next) {
  try {
    const [sales] = await pool.execute(`
      SELECT sale_id AS id, customer_id, user_id, customer_name, cashier_name,
             total_amount AS total, created_at AS date, item_count
      FROM v_sales_summary
      WHERE customer_name LIKE ? OR CAST(sale_id AS CHAR) LIKE ?
      ORDER BY created_at DESC LIMIT 100
    `, [`%${req.query.search || ''}%`, `%${req.query.search || ''}%`]);
    res.json(sales);
  } catch (error) {
    next(error);
  }
}

export async function getSale(req, res, next) {
  try {
    const [[sale]] = await pool.execute(
      `      SELECT sale_id AS id, customer_id, user_id, customer_name, cashier_name,
              total_amount AS total, created_at AS date
       FROM v_sales_summary WHERE sale_id = ?`,
      [req.params.id],
    );
    if (!sale) return res.status(404).json({ message: 'Sale not found.' });
    const [items] = await pool.execute(`
      SELECT p.id AS product_id, p.name, p.sku, si.quantity, si.unit_price, si.subtotal
      FROM SaleItems si JOIN Products p ON p.id = si.product_id
      WHERE si.sale_id = ?
    `, [req.params.id]);
    res.json({ ...sale, items });
  } catch (error) {
    next(error);
  }
}

export async function createSale(req, res, next) {
  try {
    const { customerId = null, items } = req.body;
    const validationError = validateItems(items);
    if (validationError) return res.status(400).json({ message: validationError });
    if (!validateCustomerId(customerId)) return res.status(400).json({ message: 'Choose a valid customer.' });
    const [resultSets] = await pool.query('CALL sp_process_sale(?, ?, ?)', [
      customerId || null,
      req.user.id,
      JSON.stringify(normalizeItems(items)),
    ]);
    const created = resultSets[0][0];
    res.status(201).json({ id: created.sale_id, total: created.total_amount, message: 'Sale completed successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function updateSale(req, res, next) {
  const { customerId = null, items } = req.body;
  const validationError = validateItems(items);
  if (validationError) return res.status(400).json({ message: validationError });
  if (!validateCustomerId(customerId)) return res.status(400).json({ message: 'Choose a valid customer.' });

  let connection;
  let transaction = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transaction = true;
    const [[sale]] = await connection.execute('SELECT id, user_id FROM Sales WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!sale) {
      await connection.rollback();
      transaction = false;
      return res.status(404).json({ message: 'Sale not found.' });
    }
    if (req.user.role !== 'admin' && Number(sale.user_id) !== Number(req.user.id)) {
      await connection.rollback();
      transaction = false;
      return res.status(403).json({ message: 'You can only edit sales you recorded.' });
    }
    if (customerId) {
      const [[customer]] = await connection.execute('SELECT id FROM Customers WHERE id = ?', [customerId]);
      if (!customer) {
        await connection.rollback();
        transaction = false;
        return res.status(400).json({ message: 'The selected customer does not exist.' });
      }
    }

    const [existingItems] = await connection.execute(
      'SELECT product_id, quantity FROM SaleItems WHERE sale_id = ? FOR UPDATE',
      [req.params.id],
    );
    const existingQuantities = new Map();
    for (const item of existingItems) {
      const productId = Number(item.product_id);
      existingQuantities.set(productId, (existingQuantities.get(productId) || 0) + Number(item.quantity));
    }
    for (const [productId, quantity] of [...existingQuantities].sort(([left], [right]) => left - right)) {
      await connection.execute('UPDATE Products SET quantity = quantity + ? WHERE id = ?', [quantity, productId]);
    }
    await connection.execute('DELETE FROM SaleItems WHERE sale_id = ?', [req.params.id]);

    const updatedItems = normalizeItems(items).sort((left, right) => left.productId - right.productId);
    for (const item of updatedItems) {
      const [[product]] = await connection.execute(
        'SELECT selling_price FROM Products WHERE id = ? FOR UPDATE',
        [item.productId],
      );
      if (!product) {
        await connection.rollback();
        transaction = false;
        return res.status(400).json({ message: 'A selected product no longer exists.' });
      }
      await connection.execute(
        'INSERT INTO SaleItems (sale_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
        [req.params.id, item.productId, item.quantity, product.selling_price],
      );
    }
    const [[{ total }]] = await connection.execute(
      'SELECT COALESCE(SUM(subtotal), 0) AS total FROM SaleItems WHERE sale_id = ?',
      [req.params.id],
    );
    await connection.execute(
      'UPDATE Sales SET customer_id = ?, total_amount = ? WHERE id = ?',
      [customerId || null, total, req.params.id],
    );
    await connection.commit();
    transaction = false;
    res.json({ id: Number(req.params.id), total, message: 'Sale updated successfully.' });
  } catch (error) {
    if (transaction) await connection.rollback();
    next(error);
  } finally {
    if (connection) connection.release();
  }
}

export async function deleteSale(req, res, next) {
  let connection;
  let transaction = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transaction = true;
    const [[sale]] = await connection.execute('SELECT id, user_id FROM Sales WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!sale) {
      await connection.rollback();
      transaction = false;
      return res.status(404).json({ message: 'Sale not found.' });
    }
    if (req.user.role !== 'admin' && Number(sale.user_id) !== Number(req.user.id)) {
      await connection.rollback();
      transaction = false;
      return res.status(403).json({ message: 'You can only delete sales you recorded.' });
    }

    const [items] = await connection.execute(
      'SELECT product_id, quantity FROM SaleItems WHERE sale_id = ? FOR UPDATE',
      [req.params.id],
    );
    const quantities = new Map();
    for (const item of items) {
      const productId = Number(item.product_id);
      quantities.set(productId, (quantities.get(productId) || 0) + Number(item.quantity));
    }
    for (const [productId, quantity] of [...quantities].sort(([left], [right]) => left - right)) {
      await connection.execute('UPDATE Products SET quantity = quantity + ? WHERE id = ?', [quantity, productId]);
    }
    await connection.execute('DELETE FROM Sales WHERE id = ?', [req.params.id]);
    await connection.commit();
    transaction = false;
    res.status(204).end();
  } catch (error) {
    if (transaction) await connection.rollback();
    next(error);
  } finally {
    if (connection) connection.release();
  }
}
