import { pool } from '../config/db.js';

export async function listSales(req, res, next) {
  try {
    const [sales] = await pool.execute(`
      SELECT sale_id AS id, customer_id, customer_name, cashier_name,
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
      `SELECT sale_id AS id, customer_id, customer_name, cashier_name,
              total_amount AS total, created_at AS date
       FROM v_sales_summary WHERE sale_id = ?`,
      [req.params.id],
    );
    if (!sale) return res.status(404).json({ message: 'Sale not found.' });
    const [items] = await pool.execute(`
      SELECT p.name, p.sku, si.quantity, si.unit_price, si.subtotal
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
    if (!Array.isArray(items) || !items.length) {
      return res.status(400).json({ message: 'Add at least one product to the sale.' });
    }
    for (const item of items) {
      if (!Number.isInteger(Number(item.productId)) || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1) {
        return res.status(400).json({ message: 'Each sale item needs a valid product and a quantity of at least one.' });
      }
    }
    const [resultSets] = await pool.query('CALL sp_process_sale(?, ?, ?)', [
      customerId || null,
      req.user.id,
      JSON.stringify(items.map((item) => ({
        productId: Number(item.productId),
        quantity: Number(item.quantity),
      }))),
    ]);
    const created = resultSets[0][0];
    res.status(201).json({ id: created.sale_id, total: created.total_amount, message: 'Sale completed successfully.' });
  } catch (error) {
    next(error);
  }
}
