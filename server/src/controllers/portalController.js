import { pool } from '../config/db.js';

// Everything here is scoped to the signed-in customer (req.user.id), never to a client-supplied id.
export async function getOverview(req, res, next) {
  try {
    const customerId = req.user.id;
    const [[profile]] = await pool.execute(
      'SELECT id, name, email, phone, address, created_at AS member_since FROM Customers WHERE id = ?', [customerId],
    );
    if (!profile) return res.status(404).json({ message: 'Customer account not found.' });

    const [[totals]] = await pool.execute(
      `SELECT COUNT(*) AS orders, COALESCE(SUM(total_amount), 0) AS total_spent, MAX(created_at) AS last_order
       FROM Sales WHERE customer_id = ?`, [customerId],
    );
    const [[items]] = await pool.execute(
      `SELECT COALESCE(SUM(si.quantity), 0) AS items_bought
       FROM SaleItems si JOIN Sales s ON s.id = si.sale_id WHERE s.customer_id = ?`, [customerId],
    );
    const [orders] = await pool.execute(
      `SELECT s.id, s.created_at AS date, s.total_amount AS total,
              (SELECT COALESCE(SUM(quantity), 0) FROM SaleItems WHERE sale_id = s.id) AS item_count
       FROM Sales s WHERE s.customer_id = ? ORDER BY s.created_at DESC, s.id DESC LIMIT 50`, [customerId],
    );
    const [favourites] = await pool.execute(
      `SELECT p.id, p.name, c.name AS category, SUM(si.quantity) AS units, SUM(si.subtotal) AS spent
       FROM SaleItems si
       JOIN Sales s ON s.id = si.sale_id
       JOIN Products p ON p.id = si.product_id
       JOIN Categories c ON c.id = p.category_id
       WHERE s.customer_id = ?
       GROUP BY p.id, p.name, c.name ORDER BY units DESC, spent DESC LIMIT 5`, [customerId],
    );
    res.json({
      profile,
      stats: {
        orders: Number(totals.orders),
        totalSpent: Number(totals.total_spent),
        itemsBought: Number(items.items_bought),
        lastOrder: totals.last_order,
        averageOrder: totals.orders ? Number(totals.total_spent) / Number(totals.orders) : 0,
      },
      orders,
      favourites,
    });
  } catch (error) {
    next(error);
  }
}

export async function getOrder(req, res, next) {
  try {
    const [[order]] = await pool.execute(
      `SELECT id, created_at AS date, total_amount AS total FROM Sales WHERE id = ? AND customer_id = ?`,
      [req.params.id, req.user.id],
    );
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    const [items] = await pool.execute(
      `SELECT p.name, p.sku, si.quantity, si.unit_price, si.subtotal
       FROM SaleItems si JOIN Products p ON p.id = si.product_id WHERE si.sale_id = ?`, [order.id],
    );
    res.json({ ...order, items });
  } catch (error) {
    next(error);
  }
}
