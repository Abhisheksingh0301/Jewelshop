const db = require('./database');

db.serialize(() => {

  db.run(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
  `);
  db.run(`
 CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category_id INTEGER,
    description TEXT,
    metal_type TEXT,        -- gold, silver, platinum
    purity TEXT,            -- 22K, 18K, etc.
    weight REAL,            -- in grams
    making_charges REAL,
    stone_details TEXT,
    price REAL NOT NULL,
    stock_quantity INTEGER DEFAULT 0,
    sku TEXT UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (category_id) REFERENCES categories(id)
);

 `);
  db.run(`
  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT UNIQUE,
    email TEXT,
    address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

 `);
  db.run(`
 CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER,
    total_amount REAL NOT NULL,
    discount REAL DEFAULT 0,
    final_amount REAL NOT NULL,
    payment_status TEXT DEFAULT 'pending',  -- pending, paid, failed
    payment_method TEXT,                   -- cash, card, upi
    order_date DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (customer_id) REFERENCES customers(id)
);
 `);
  db.run(`
  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    weight_in_grams REAL,           -- weight for jewelry items (in grams)
    rate_per_gram REAL,             -- rate per gram at time of sale
    price REAL NOT NULL,            -- price at time of sale

    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);
`);

  db.run(`
  CREATE TABLE IF NOT EXISTS metal_rates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    metal_type TEXT NOT NULL,       -- gold, silver, platinum, etc.
    purity TEXT NOT NULL DEFAULT 'standard',
    rate_per_gram REAL NOT NULL,    -- price per gram in rupees
    rate_date DATE NOT NULL,         -- the date this rate applies to
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(metal_type, purity, rate_date)
  );
`);

  db.all("PRAGMA table_info(metal_rates)", [], (err, columns) => {
    if (!err && columns && !columns.some(col => col.name === 'purity')) {
      db.serialize(() => {
        db.run(`ALTER TABLE metal_rates RENAME TO metal_rates_old`);
        db.run(`
          CREATE TABLE metal_rates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            metal_type TEXT NOT NULL,
            purity TEXT NOT NULL DEFAULT 'standard',
            rate_per_gram REAL NOT NULL,
            rate_date DATE NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(metal_type, purity, rate_date)
          )
        `);
        db.run(`
          INSERT INTO metal_rates (id, metal_type, purity, rate_per_gram, rate_date, created_at)
          SELECT id, metal_type, 'standard' AS purity, rate_per_gram, rate_date, created_at
          FROM metal_rates_old
        `);
        db.run(`DROP TABLE metal_rates_old`);
      });
    }
  });

  db.run(`
  CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`);
  db.run(`
      CREATE TABLE IF NOT EXISTS inventory_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        type TEXT NOT NULL,  -- 'in' or 'out'
        quantity INTEGER NOT NULL,
        reference TEXT,      -- order id or supplier reference
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (product_id) REFERENCES products(id)
    );
`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_inventory_product ON inventory_transactions(product_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_metal_rates_date ON metal_rates(rate_date)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_metal_rates_type_date ON metal_rates(metal_type, purity, rate_date)`);
});
// Drop the trigger if it exists
db.run(`DROP TRIGGER IF EXISTS update_products_updated_at`, (err) => {
  if (err) console.error('Error dropping trigger:', err);

  // Then create it
  db.run(`
    CREATE TRIGGER update_products_updated_at
    AFTER UPDATE ON products
    BEGIN
      UPDATE products SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END;
  `, (err2) => {
    if (err2) console.error('Error creating trigger:', err2);
    else console.log('Trigger created successfully');
  });
});
db.run("PRAGMA foreign_keys = ON");

// Users table for authentication
db.run(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`, (err) => {
  if (err) return;
  const bcrypt = require('bcryptjs');
  db.get('SELECT id FROM users WHERE username = ?', ['admin'], (err2, row) => {
    if (!err2 && !row) {
      const hash = bcrypt.hashSync('admin123', 10);
      db.run('INSERT INTO users (username, password) VALUES (?, ?)', ['admin', hash], () => {
        console.log('Default admin user created — username: admin  password: admin123');
      });
    }
  });
});

module.exports = db;
