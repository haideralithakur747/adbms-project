CREATE TABLE IF NOT EXISTS Users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'staff') NOT NULL DEFAULT 'staff',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Products (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id INT UNSIGNED NOT NULL,
  name VARCHAR(160) NOT NULL,
  sku VARCHAR(80) NOT NULL,
  purchase_price DECIMAL(12,2) UNSIGNED NOT NULL,
  selling_price DECIMAL(12,2) UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 0,
  low_stock_threshold INT UNSIGNED NOT NULL DEFAULT 10,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_sku (sku),
  KEY idx_products_category (category_id),
  CONSTRAINT fk_products_category FOREIGN KEY (category_id)
    REFERENCES Categories (id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_product_selling_price CHECK (selling_price >= purchase_price)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Customers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(160) NOT NULL,
  phone VARCHAR(40) NULL,
  email VARCHAR(190) NULL,
  address VARCHAR(500) NULL,
  password_hash VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_customers_email (email),
  KEY idx_customers_name (name),
  KEY idx_customers_phone (phone)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Sales (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id INT UNSIGNED NULL,
  user_id INT UNSIGNED NOT NULL,
  total_amount DECIMAL(14,2) UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sales_created_at (created_at),
  KEY idx_sales_customer (customer_id),
  CONSTRAINT fk_sales_customer FOREIGN KEY (customer_id)
    REFERENCES Customers (id) ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_sales_user FOREIGN KEY (user_id)
    REFERENCES Users (id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS SaleItems (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  sale_id BIGINT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  unit_price DECIMAL(12,2) UNSIGNED NOT NULL,
  subtotal DECIMAL(14,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sale_items_sale (sale_id),
  KEY idx_sale_items_product (product_id),
  CONSTRAINT chk_sale_item_quantity CHECK (quantity > 0),
  CONSTRAINT fk_sale_items_sale FOREIGN KEY (sale_id)
    REFERENCES Sales (id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_sale_items_product FOREIGN KEY (product_id)
    REFERENCES Products (id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE OR REPLACE VIEW v_sales_summary AS
SELECT s.id AS sale_id, s.user_id, s.created_at, s.total_amount,
       c.id AS customer_id, COALESCE(c.name, 'Walk-in customer') AS customer_name,
       u.name AS cashier_name, COUNT(si.id) AS item_count
FROM Sales s
LEFT JOIN Customers c ON c.id = s.customer_id
JOIN Users u ON u.id = s.user_id
LEFT JOIN SaleItems si ON si.sale_id = s.id
GROUP BY s.id, s.user_id, s.created_at, s.total_amount, c.id, c.name, u.name;

DELIMITER $$
DROP TRIGGER IF EXISTS trg_sale_items_decrease_stock$$
CREATE TRIGGER trg_sale_items_decrease_stock
BEFORE INSERT ON SaleItems
FOR EACH ROW
BEGIN
  DECLARE available_stock INT UNSIGNED;
  SELECT quantity INTO available_stock
  FROM Products WHERE id = NEW.product_id FOR UPDATE;
  IF available_stock IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product does not exist';
  END IF;
  IF available_stock < NEW.quantity THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock for this product';
  END IF;
  UPDATE Products SET quantity = quantity - NEW.quantity WHERE id = NEW.product_id;
END$$

DROP PROCEDURE IF EXISTS sp_process_sale$$
CREATE PROCEDURE sp_process_sale(
  IN p_customer_id INT UNSIGNED,
  IN p_user_id INT UNSIGNED,
  IN p_items JSON
)
BEGIN
  DECLARE item_index INT DEFAULT 0;
  DECLARE item_count INT DEFAULT 0;
  DECLARE current_product_id INT UNSIGNED;
  DECLARE current_quantity INT UNSIGNED;
  DECLARE current_price DECIMAL(12,2);
  DECLARE current_total DECIMAL(14,2);
  DECLARE new_sale_id BIGINT UNSIGNED;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF p_items IS NULL OR JSON_TYPE(p_items) <> 'ARRAY' OR JSON_LENGTH(p_items) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A sale must contain at least one item';
  END IF;

  START TRANSACTION;
  INSERT INTO Sales (customer_id, user_id, total_amount)
  VALUES (p_customer_id, p_user_id, 0);
  SET new_sale_id = LAST_INSERT_ID();
  SET item_count = JSON_LENGTH(p_items);

  WHILE item_index < item_count DO
    SET current_product_id = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_items, CONCAT('$[', item_index, '].productId'))) AS UNSIGNED);
    SET current_quantity = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_items, CONCAT('$[', item_index, '].quantity'))) AS UNSIGNED);
    IF current_product_id IS NULL OR current_quantity IS NULL OR current_quantity = 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Sale item product and quantity are required';
    END IF;
    SELECT selling_price INTO current_price FROM Products WHERE id = current_product_id FOR UPDATE;
    IF current_price IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product does not exist';
    END IF;
    INSERT INTO SaleItems (sale_id, product_id, quantity, unit_price)
    VALUES (new_sale_id, current_product_id, current_quantity, current_price);
    SET item_index = item_index + 1;
  END WHILE;

  SELECT COALESCE(SUM(subtotal), 0) INTO current_total
  FROM SaleItems WHERE sale_id = new_sale_id;
  UPDATE Sales SET total_amount = current_total WHERE id = new_sale_id;
  COMMIT;
  SELECT new_sale_id AS sale_id, current_total AS total_amount;
END$$
DELIMITER ;
