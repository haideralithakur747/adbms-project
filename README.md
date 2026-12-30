# Dukaan360

Dukaan360 is a retail management application for small grocery and Kiryana stores. It uses React and Vite for the web app, Node.js/Express for the REST API, and MySQL 8 for persistent data. All dashboard and report values are queried from MySQL; the frontend does not contain demonstration records.

## Requirements

- Node.js 20 or newer and npm
- MySQL 8.0 (MySQL Workbench is optional and can be used to run or inspect the SQL)

## Database setup

Start MySQL Server and configure `server/.env` as described below. No manual Workbench import is needed: before the API listens, it connects to MySQL without selecting a database, creates `DB_NAME` if necessary, applies `server/database/schema.sql`, and creates the initial administrator if that email is not already present. MySQL Workbench remains useful for inspecting the database.

Initialization is safe to repeat: tables use `CREATE TABLE IF NOT EXISTS`, the view is replaced, and only the trigger and procedure definitions are recreated. It does not drop databases or tables or clear user data. The schema uses InnoDB foreign keys, a generated sale-item subtotal, and a check constraint for product pricing. The `sp_process_sale` procedure creates the sale and its items in one transaction. The `trg_sale_items_decrease_stock` trigger validates and deducts stock as sale items are inserted. On failure, the procedure rolls back the transaction.

## Environment configuration

Set these values in `server/.env` (copy `server/.env.example` if the file is missing). Keep this file local; it is ignored by Git:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=dukaan360
JWT_SECRET=use_a_random_secret_at_least_32_characters_long
JWT_EXPIRES_IN=8h
SEED_EMAIL=admin@dukaan360.pk
SEED_PASSWORD=choose_a_password_at_least_12_characters
```

Set your MySQL credentials, a unique random JWT secret of at least 32 characters, and a strong initial administrator password of at least 12 characters. The seed email must be valid. Do not commit credentials or send them in chat.

## Install and run

From the project root:

```bash
npm install
npm run dev
```

The combined development command starts the API at `http://localhost:5000` and the React app at `http://localhost:5173`. The API initializes MySQL before listening. Sign in with `SEED_EMAIL` and `SEED_PASSWORD`. The optional `npm run seed` command runs the same initialization and is safe to repeat; existing administrator passwords are not overwritten.

For production, build the frontend with `npm run build` and start the API with `npm start` from the project root.

Run `npm run seed:demo` to add sample records when the Products table is empty: 10 categories, 24 products, 10 customers, and 14 sales, plus a staff cashier account. Demo customer portal accounts use `Customer@123`; do not use demo credentials in production.

Run the schema-parser safety tests with `npm run test --prefix server`.

## API overview

Except for `POST /api/auth/login` and `GET /api/health`, API routes require `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/login` | Validate credentials and return a JWT |
| GET | `/api/auth/me` | Return the authenticated user |
| PUT | `/api/auth/profile` | Update the signed-in user's name, email, or password |
| GET | `/api/dashboard` | Database-backed KPIs, chart, recent sales, top products, stock alerts |
| GET/POST | `/api/products` | Search/list and create products |
| GET/PUT/DELETE | `/api/products/:id` | Read, update, and delete products |
| GET/POST | `/api/categories` | List and create categories |
| GET/PUT/DELETE | `/api/categories/:id` | Read, update, and delete categories |
| GET/POST | `/api/customers` | Search/list and create customers |
| GET/PUT/DELETE | `/api/customers/:id` | Read, update, and delete customers |
| GET | `/api/inventory` | Stock levels and CASE-based stock classifications |
| GET/POST | `/api/sales` | List transactions and create a sale |
| GET | `/api/sales/:id` | Read a transaction with its sale items |
| PUT/DELETE | `/api/sales/:id` | Edit or delete an owned sale; stock is adjusted transactionally |
| GET | `/api/reports` | CTE daily summaries, best sellers, and transaction history |

Product, category, and customer collection endpoints accept `search`, `page`, and `limit` query parameters. Products also accept `category_id` and `status` (`in_stock`, `low_stock`, or `out_of_stock`) filters. Staff and administrators can manage store data; only administrators can delete catalog/customer records. Staff can edit or delete only their own sales; administrators can manage any sale. Every signed-in role can edit its own name, email, and password from Profile. API requests use parameterized SQL; resource table and column names are selected from a fixed server-side allowlist.

## Database concepts

- **Joins:** dashboard, inventory, sales, and reporting queries join their related entities.
- **Subqueries:** dashboard KPI counts and revenue totals are computed from the normalized tables.
- **View:** `v_sales_summary` reuses joined sale/customer/cashier totals and item counts.
- **CTEs:** recursive calendar CTEs fill in dates without sales for the dashboard and 30-day report.
- **CASE:** inventory classifies products as In Stock, Low Stock, or Out of Stock.
- **Stored procedure and trigger:** `sp_process_sale` writes a transaction; `trg_sale_items_decrease_stock` enforces and deducts available stock.
- **Transaction and constraints:** sale creation, edits, and deletion commit sale items and stock adjustments together or roll them all back; foreign keys protect related records.

## API testing in Postman

1. Send `POST http://localhost:5000/api/auth/login` with JSON `{"email":"admin@dukaan360.pk","password":"<your seed password>"}`.
2. Copy the returned token to Postman’s **Bearer Token** authorization for protected requests.
3. Create a category before a product, then create a product with its `category_id`.
4. Create a sale with `{"customerId":null,"items":[{"productId":1,"quantity":2}]}`. Confirm that the sale and sale items are stored and the product quantity decreases.
5. To test transaction rollback, request more units than available and verify the API reports an error and neither a partial sale nor a stock deduction is persisted.

## Project structure

```text
client/                 React application, pages, reusable components, styles
server/database/        MySQL schema, views, procedure, trigger
server/src/config/      MySQL connection pool
server/src/controllers/ REST request handlers and SQL
server/src/middleware/  JWT authentication and error handling
server/src/routes/      API route definitions and validation
```

## 3D interface

The UI uses a dark "Midnight Glass" theme with WebGL scenes built on `three`, `@react-three/fiber` and `@react-three/drei`:

- **Sign-in page:** an interactive 3D hero (orbiting rings, crystal core, floating crates and coins) that follows the pointer.
- **Dashboard:** a rotatable 3D bar chart of the last 7 days of sales (hover a bar for its value; the 2D/3D toggle switches to the flat chart) and 3D-tilting KPI cards.
- **Whole app:** a light ambient 3D background.

3D is lazy-loaded, and is skipped automatically when WebGL is unavailable or the OS requests reduced motion. Scene code lives in `client/src/three/`, styling in `client/src/theme.css`.

### Themes, customer portal and 3D

- **Light / dark mode:** toggle in the top bar (and on the sign-in page). The choice is remembered. Light is the pastel "Soft Aura" theme; dark is "Midnight Aura".
- **Customer portal:** customers sign in on the same page and get their own account view (spending, orders, favourites). Store staff enable it by setting a *Portal password* on the customer record. After `npm run seed:demo`, try `ahmed.raza@example.com` / `Customer@123`.
- **3D:** the sign-in page shows a 3D storefront, and clicking a product name on the Products page opens a rotatable 3D model of it.
