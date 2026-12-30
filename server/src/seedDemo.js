import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { initializeDatabase, pool } from './config/db.js';

// Demo login for a regular staff member (the admin comes from SEED_EMAIL / SEED_PASSWORD).
const STAFF = { name: 'Ali Cashier', email: 'cashier@dukaan360.pk', password: 'Cashier@12345' };

const CUSTOMER_PASSWORD = 'Customer@123';

const CATEGORIES = [
  ['Grocery', 'Rice, flour, oil and daily staples'],
  ['Tea & Beverages', 'Tea, juices and soft drinks'],
  ['Snacks', 'Biscuits, chips and sweets'],
  ['Dairy', 'Milk, yogurt and eggs'],
  ['Personal Care', 'Soap, shampoo and toothpaste'],
  ['Household', 'Cleaning and home supplies'],
  ['Bakery', 'Fresh bread and baked goods'],
  ['Frozen Foods', 'Frozen meals and desserts'],
  ['Spices', 'Everyday cooking spices and seasonings'],
  ['Baby Care', 'Essentials for infant care'],
];

// [category, name, sku, purchase, selling, stock, low-stock threshold]
const PRODUCTS = [
  ['Grocery', 'Basmati Rice 5kg', 'GRC-001', 1650, 1850, 40, 10],
  ['Grocery', 'Cooking Oil 1L', 'GRC-002', 480, 540, 8, 10],
  ['Grocery', 'Sugar 1kg', 'GRC-003', 130, 150, 60, 15],
  ['Grocery', 'Atta Flour 10kg', 'GRC-004', 1150, 1280, 30, 8],
  ['Grocery', 'Red Lentils (Masoor) 1kg', 'GRC-005', 260, 300, 25, 10],
  ['Tea & Beverages', 'Tapal Danedar 190g', 'TEA-001', 230, 265, 6, 10],
  ['Tea & Beverages', 'Lipton Yellow Label 190g', 'TEA-002', 250, 285, 35, 10],
  ['Tea & Beverages', 'Pepsi 1.5L', 'BEV-001', 150, 180, 48, 12],
  ['Tea & Beverages', 'Nestle Pure Water 1.5L', 'BEV-002', 60, 80, 70, 20],
  ['Snacks', 'Lays Masala 80g', 'SNK-001', 75, 100, 55, 15],
  ['Snacks', 'Peek Freans Gluco Biscuits', 'SNK-002', 40, 55, 80, 20],
  ['Snacks', 'Super Biscuit Family Pack', 'SNK-003', 90, 120, 4, 10],
  ['Dairy', 'Olpers Milk 1L', 'DRY-001', 230, 260, 45, 12],
  ['Dairy', 'Eggs (Dozen)', 'DRY-002', 280, 330, 20, 8],
  ['Dairy', 'Nestle Yogurt 400g', 'DRY-003', 130, 160, 18, 8],
  ['Personal Care', 'Lux Soap 3-Pack', 'PCR-001', 210, 250, 32, 10],
  ['Personal Care', 'Sunsilk Shampoo 200ml', 'PCR-002', 340, 400, 22, 8],
  ['Personal Care', 'Colgate Toothpaste 100g', 'PCR-003', 190, 230, 3, 10],
  ['Household', 'Surf Excel 1kg', 'HSE-001', 520, 600, 26, 8],
  ['Household', 'Harpic Toilet Cleaner', 'HSE-002', 280, 330, 15, 6],
  ['Bakery', 'White Bread Loaf', 'BAK-001', 90, 120, 18, 5],
  ['Frozen Foods', 'Frozen Paratha (Family Pack)', 'FRZ-001', 420, 500, 12, 4],
  ['Spices', 'Red Chilli Powder 200g', 'SPC-001', 110, 145, 24, 8],
  ['Baby Care', 'Baby Wipes 80 Count', 'BAB-001', 260, 320, 16, 5],
];

const CUSTOMERS = [
  ['Ahmed Raza', '0300-1234567', 'ahmed.raza@example.com', 'House 12, Block B, Gulberg, Lahore'],
  ['Fatima Khan', '0321-7654321', 'fatima.khan@example.com', 'Street 4, F-8, Islamabad'],
  ['Bilal Hussain', '0333-5550101', null, 'Shop 7, Saddar, Karachi'],
  ['Sana Malik', '0345-2223344', 'sana.malik@example.com', 'Flat 3, Model Town, Lahore'],
  ['Usman Tariq', '0301-9988776', null, 'Mohalla Rehmanpura, Faisalabad'],
  ['Ayesha Siddiqui', '0312-4455667', 'ayesha.s@example.com', 'House 88, Hayatabad, Peshawar'],
  ['Hassan Ali', '0302-4567890', 'hassan.ali@example.com', 'Street 9, Johar Town, Lahore'],
  ['Maryam Noor', '0334-1230987', 'maryam.noor@example.com', 'Flat 5, Clifton, Karachi'],
  ['Omar Farooq', '0315-9876543', 'omar.farooq@example.com', 'House 21, G-11, Islamabad'],
  ['Zainab Iqbal', '0340-1112233', 'zainab.iqbal@example.com', 'Canal Road, Faisalabad'],
];

// Sales per day, oldest first (day offset from today). Items are [sku, qty]; customer index or null (walk-in).
const SALES = [
  { daysAgo: 6, customer: 0, items: [['GRC-001', 2], ['GRC-003', 3], ['DRY-001', 4]] },
  { daysAgo: 6, customer: null, items: [['SNK-001', 5], ['BEV-001', 3]] },
  { daysAgo: 5, customer: 1, items: [['GRC-004', 2], ['GRC-005', 2], ['TEA-002', 1]] },
  { daysAgo: 5, customer: null, items: [['BEV-002', 6], ['SNK-002', 8]] },
  { daysAgo: 4, customer: 2, items: [['PCR-001', 2], ['PCR-002', 1], ['HSE-001', 1]] },
  { daysAgo: 4, customer: 3, items: [['DRY-002', 3], ['DRY-003', 4], ['GRC-001', 1]] },
  { daysAgo: 3, customer: null, items: [['GRC-003', 4], ['TEA-001', 2], ['SNK-001', 3]] },
  { daysAgo: 3, customer: 4, items: [['GRC-004', 3], ['GRC-001', 3], ['HSE-002', 2]] },
  { daysAgo: 2, customer: 5, items: [['HSE-001', 3], ['PCR-001', 4], ['BEV-001', 6]] },
  { daysAgo: 2, customer: 0, items: [['DRY-001', 6], ['DRY-002', 2], ['SNK-002', 10]] },
  { daysAgo: 1, customer: 1, items: [['GRC-001', 4], ['GRC-004', 3], ['GRC-005', 3], ['TEA-002', 2]] },
  { daysAgo: 1, customer: null, items: [['SNK-001', 6], ['BEV-002', 8]] },
  { daysAgo: 0, customer: 3, items: [['GRC-001', 3], ['GRC-003', 6], ['DRY-001', 5], ['PCR-002', 2]] },
  { daysAgo: 0, customer: null, items: [['BEV-001', 5], ['SNK-001', 4], ['HSE-001', 1]] },
];

try {
  await initializeDatabase();

  const [[{ n: productCount }]] = await pool.query('SELECT COUNT(*) AS n FROM Products');
  if (productCount > 0) {
    console.log('Products already exist, so no demo data was added. Clear the tables first to re-seed.');
  } else {
    // Staff user
    const [existingStaff] = await pool.execute('SELECT id FROM Users WHERE email = ?', [STAFF.email]);
    if (!existingStaff.length) {
      await pool.execute('INSERT INTO Users (name, email, password_hash) VALUES (?, ?, ?)', [
        STAFF.name, STAFF.email, await bcrypt.hash(STAFF.password, 12),
      ]);
    }
    const [[staff]] = await pool.execute('SELECT id FROM Users WHERE email = ?', [STAFF.email]);

    // Categories
    const categoryIds = {};
    for (const [name, description] of CATEGORIES) {
      const [r] = await pool.execute('INSERT INTO Categories (name, description) VALUES (?, ?)', [name, description]);
      categoryIds[name] = r.insertId;
    }

    // Products
    const productIds = {};
    for (const [category, name, sku, purchase, selling, quantity, threshold] of PRODUCTS) {
      const [r] = await pool.execute(
        `INSERT INTO Products (category_id, name, sku, purchase_price, selling_price, quantity, low_stock_threshold)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [categoryIds[category], name, sku, purchase, selling, quantity, threshold],
      );
      productIds[sku] = r.insertId;
    }

    // Customers
    const customerIds = [];
    for (const [name, phone, email, address] of CUSTOMERS) {
      const [r] = await pool.execute(
        'INSERT INTO Customers (name, phone, email, address) VALUES (?, ?, ?, ?)',
        [name, phone, email, address],
      );
      customerIds.push(r.insertId);
    }

    // Sales go through the stored procedure so the stock trigger runs, then are back-dated.
    let hour = 9;
    for (const sale of SALES) {
      const items = sale.items.map(([sku, quantity]) => ({ productId: productIds[sku], quantity }));
      const customerId = sale.customer === null ? null : customerIds[sale.customer];
      const [result] = await pool.query('CALL sp_process_sale(?, ?, ?)', [customerId, staff.id, JSON.stringify(items)]);
      const saleId = result[0][0].sale_id;
      hour = hour >= 19 ? 10 : hour + 2;
      const when = `DATE_ADD(DATE_SUB(CURDATE(), INTERVAL ${Number(sale.daysAgo)} DAY), INTERVAL ${hour} HOUR)`;
      await pool.query(`UPDATE Sales SET created_at = ${when} WHERE id = ?`, [saleId]);
      await pool.query(`UPDATE SaleItems SET created_at = ${when} WHERE sale_id = ?`, [saleId]);
    }

    console.log(`Demo data added: ${CATEGORIES.length} categories, ${PRODUCTS.length} products, ${CUSTOMERS.length} customers, ${SALES.length} sales.`);
    console.log(`Staff login: ${STAFF.email} / ${STAFF.password}`);
  }

  // Give the demo customers a portal login (only those that don't have one yet).
  const [needLogin] = await pool.execute(
    'SELECT id FROM Customers WHERE email IS NOT NULL AND password_hash IS NULL AND email LIKE ?', ['%@example.com'],
  );
  if (needLogin.length) {
    const hash = await bcrypt.hash(CUSTOMER_PASSWORD, 12);
    for (const { id } of needLogin) await pool.execute('UPDATE Customers SET password_hash = ? WHERE id = ?', [hash, id]);
    console.log(`Customer portal logins enabled for ${needLogin.length} demo customers. Example: ahmed.raza@example.com / ${CUSTOMER_PASSWORD}`);
  }
} catch (error) {
  console.error(`Demo seed failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  if (pool) await pool.end();
}
