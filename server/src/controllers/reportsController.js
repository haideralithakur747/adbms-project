import { pool } from '../config/db.js';

export async function getReports(req, res, next) {
  try {
    const [[summary]] = await pool.query(`
      SELECT COALESCE(SUM(total_amount), 0) AS revenue,
             COUNT(*) AS transactions,
             COALESCE(AVG(total_amount), 0) AS averageSale
      FROM Sales
      WHERE created_at >= CURDATE() - INTERVAL 29 DAY
        AND created_at < CURDATE() + INTERVAL 1 DAY
    `);
    const [daily] = await pool.query(`
      WITH RECURSIVE calendar AS (
        SELECT CURDATE() - INTERVAL 29 DAY AS sale_day
        UNION ALL SELECT sale_day + INTERVAL 1 DAY FROM calendar WHERE sale_day < CURDATE()
      )
      SELECT DATE_FORMAT(calendar.sale_day, '%Y-%m-%d') AS date,
             COALESCE(SUM(s.total_amount), 0) AS revenue,
             COUNT(s.id) AS transactions
      FROM calendar LEFT JOIN Sales s ON DATE(s.created_at) = calendar.sale_day
      GROUP BY calendar.sale_day ORDER BY calendar.sale_day
    `);
    const [bestSellers] = await pool.query(`
      SELECT p.id, p.name, p.sku, SUM(si.quantity) AS units_sold,
             SUM(si.subtotal) AS revenue
      FROM SaleItems si JOIN Products p ON p.id = si.product_id
      JOIN Sales s ON s.id = si.sale_id
      WHERE s.created_at >= CURDATE() - INTERVAL 29 DAY
      GROUP BY p.id, p.name, p.sku ORDER BY units_sold DESC LIMIT 10
    `);
    const [history] = await pool.query(`
      SELECT sale_id AS id, customer_name, cashier_name, total_amount, created_at, item_count
      FROM v_sales_summary ORDER BY created_at DESC LIMIT 50
    `);
    res.json({ summary, daily, bestSellers, history });
  } catch (error) {
    next(error);
  }
}
