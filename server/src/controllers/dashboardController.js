import { pool } from '../config/db.js';

export async function getDashboard(req, res, next) {
  try {
    const [[stats]] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM Products) AS totalProducts,
        (SELECT COUNT(*) FROM Categories) AS totalCategories,
        (SELECT COUNT(*) FROM Customers) AS totalCustomers,
        (SELECT COALESCE(SUM(total_amount), 0) FROM Sales
          WHERE created_at >= CURDATE() AND created_at < CURDATE() + INTERVAL 1 DAY) AS todaySales,
        (SELECT COALESCE(SUM(total_amount), 0) FROM Sales) AS totalRevenue,
        (SELECT COUNT(*) FROM Products
          WHERE quantity <= low_stock_threshold) AS lowStockProducts
    `);
    const [salesTrend] = await pool.query(`
      WITH RECURSIVE calendar AS (
        SELECT CURDATE() - INTERVAL 6 DAY AS sale_day
        UNION ALL SELECT sale_day + INTERVAL 1 DAY FROM calendar WHERE sale_day < CURDATE()
      )
      SELECT DATE_FORMAT(calendar.sale_day, '%a') AS day,
             COALESCE(SUM(s.total_amount), 0) AS revenue
      FROM calendar
      LEFT JOIN Sales s ON DATE(s.created_at) = calendar.sale_day
      GROUP BY calendar.sale_day ORDER BY calendar.sale_day
    `);
    const [recentSales] = await pool.query(`
      SELECT sale_id AS id, customer_name AS customer, cashier_name AS cashier,
             total_amount AS total, created_at AS date
      FROM v_sales_summary ORDER BY created_at DESC LIMIT 6
    `);
    const [topProducts] = await pool.query(`
      SELECT p.id, p.name, p.sku, SUM(si.quantity) AS units_sold,
             SUM(si.subtotal) AS revenue
      FROM SaleItems si JOIN Products p ON p.id = si.product_id
      GROUP BY p.id, p.name, p.sku
      ORDER BY units_sold DESC LIMIT 5
    `);
    const [lowStock] = await pool.query(`
      SELECT p.id, p.name, p.sku, p.quantity, p.low_stock_threshold,
             c.name AS category
      FROM Products p JOIN Categories c ON c.id = p.category_id
      WHERE p.quantity <= p.low_stock_threshold
      ORDER BY p.quantity ASC LIMIT 6
    `);
    res.json({ stats, salesTrend, recentSales, topProducts, lowStock });
  } catch (error) {
    next(error);
  }
}
