var express = require('express');
var router = express.Router();
const db = require("../db/database");
const {
  validateCategory,
  validateProduct,
  validateCustomer,
  validateSupplier,
  validateInventoryTransaction
} = require('../middleware/validators');

/* GET home page. */
router.get('/', function(req, res, next) {
  db.get(`
    SELECT
      (SELECT COUNT(*) FROM products) AS productCount,
      (SELECT COUNT(*) FROM customers) AS customerCount,
      (SELECT COUNT(*) FROM orders) AS orderCount,
      (SELECT COUNT(*) FROM suppliers) AS supplierCount,
      (SELECT COUNT(*) FROM products WHERE stock_quantity <= 5) AS lowStockCount,
      (SELECT COUNT(*) FROM orders WHERE payment_status = 'pending') AS pendingOrders
  `, [], (err, stats) => {
    if (err) {
      console.error('Dashboard stats query failed:', err);
      if (req.app.get('env') === 'development') {
        return res.status(500).send(`Database error: ${err.message}`);
      }
      return res.status(500).send('Database error');
    }
    res.render('index', {
      title: 'Inventory System',
      productCount: stats.productCount || 0,
      customerCount: stats.customerCount || 0,
      orderCount: stats.orderCount || 0,
      supplierCount: stats.supplierCount || 0,
      lowStockCount: stats.lowStockCount || 0,
      pendingOrders: stats.pendingOrders || 0
    });
  });
});
// Update order payment status
router.post('/orders/:id/update-status', (req, res) => {
  const { payment_status } = req.body;
  
  if (!['pending', 'paid', 'failed'].includes(payment_status)) {
    return res.status(400).send('Invalid payment status');
  }

  db.run(
    'UPDATE orders SET payment_status = ? WHERE id = ?',
    [payment_status, req.params.id],
    function(err) {
      if (err) {
        console.error('Error updating order status:', err);
        return res.status(500).send('Database error');
      }
      res.redirect(`/orders/${req.params.id}/view`);
    }
  );
});
/* -------------------- Categories -------------------- */

// List all categories
router.get('/categories', (req, res) => {
  db.all("SELECT * FROM categories", [], (err, rows) => {
    if (err) return res.status(500).send("Database error");
    res.render('categories', { title: 'Categories', categories: rows });
  });
});

// Show form to create category
router.get('/categories/new', (req, res) => {
  res.render('category_form', { title: 'Add Category', category: {} });
});

// Create category
router.post('/categories', validateCategory, (req, res) => {
  if (req.validationError) {
    return res.status(400).render('category_form', { title: 'Add Category', category: req.body, error: req.validationError });
  }
  const { name, description } = req.body;
  db.run(
    "INSERT INTO categories (name, description) VALUES (?, ?)",
    [name, description],
    function (err) {
      if (err) return res.status(500).send("Database error");
      res.redirect('/categories');
    }
  );
});

// Show edit form
router.get('/categories/edit/:id', (req, res) => {
  db.get("SELECT * FROM categories WHERE id=?", [req.params.id], (err, row) => {
    if (err) return res.status(500).send("Database error");
    res.render('category_form', { title: 'Edit Category', category: row });
  });
});

// Update category
router.post('/categories/edit/:id', validateCategory, (req, res) => {
  if (req.validationError) {
    return res.status(400).render('category_form', { title: 'Edit Category', category: { ...req.body, id: req.params.id }, error: req.validationError });
  }
  const { name, description } = req.body;
  db.run(
    "UPDATE categories SET name=?, description=? WHERE id=?",
    [name, description, req.params.id],
    function (err) {
      if (err) return res.status(500).send("Database error");
      res.redirect('/categories');
    }
  );
});

// Delete category (POST from confirmation modal)
router.post('/categories/delete/:id', (req, res) => {
  db.run("DELETE FROM categories WHERE id=?", [req.params.id], function (err) {
    if (err) return res.status(500).send("Database error");
    res.redirect('/categories');
  });
});

/* -------------------- Products -------------------- */

// List all products
router.get('/products', (req, res) => {
  db.all(`
    SELECT p.*, c.name as category_name 
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
  `, [], (err, rows) => {
    if (err) {
      console.error('Products query failed:', err);
      // expose SQL error details in development, generic in production
      if (req.app.get('env') === 'development') {
        return res.status(500).send(`Database error: ${err.message}`);
      }
      return res.status(500).send('Database error');
    }
    res.render('products', { title: 'Products', products: rows });
  });
});

// Show form to add product
router.get('/products/new', (req, res) => {
  db.all("SELECT * FROM categories", [], (err, categories) => {
    if (err) return res.status(500).send("Database error");
    res.render('product_form', { title: 'Add Product', product: {}, categories });
  });
});

// Create product
router.post('/products', validateProduct, (req, res) => {
  if (req.validationError) {
    return db.all("SELECT * FROM categories", [], (err, categories) => {
      res.status(400).render('product_form', { title: 'Add Product', product: req.body, categories: categories || [], error: req.validationError });
    });
  }
  const {
    name,
    category_id,
    description,
    metal_type,
    purity,
    weight,
    stock_quantity,
    sku
  } = req.body;

  const categoryId = category_id || null;
  const parsedWeight = Number(weight) || 0;
  const finalStock = Number(stock_quantity) || 0;

  db.run(
    `INSERT INTO products 
      (name, category_id, description, metal_type, purity, weight,
       making_charges, price, stock_quantity, sku)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      categoryId,
      description || null,
      metal_type || null,
      purity || null,
      parsedWeight,
      0,  // making_charges set to 0 (not used for weight-based pricing)
      0,  // price set to 0 (calculated from weight × daily rate)
      finalStock,
      sku || null
    ],
    function (err) {
      if (err) {
        console.error('Create product failed:', err);
        if (req.app.get('env') === 'development') {
          return res.status(500).send(`Database error: ${err.message}`);
        }
        return res.status(500).send('Database error');
      }
      res.redirect('/products');
    }
  );
});

// Show edit form (new RESTful URL)
router.get('/products/:id/edit', (req, res) => {
  db.get("SELECT * FROM products WHERE id=?", [req.params.id], (err, product) => {
    if (err) return res.status(500).send("Database error");
    db.all("SELECT * FROM categories", [], (err, categories) => {
      if (err) return res.status(500).send("Database error");
      res.render('product_form', { title: 'Edit Product', product, categories });
    });
  });
});

// Backward compatible edit route
router.get('/products/edit/:id', (req, res) => {
  res.redirect(`/products/${req.params.id}/edit`);
});

// Update product (new RESTful URL)
router.post('/products/:id/edit', validateProduct, (req, res) => {
  if (req.validationError) {
    return db.all("SELECT * FROM categories", [], (err, categories) => {
      res.status(400).render('product_form', { title: 'Edit Product', product: { ...req.body, id: req.params.id }, categories: categories || [], error: req.validationError });
    });
  }
  const {
    name,
    category_id,
    description,
    metal_type,
    purity,
    weight,
    stock_quantity,
    sku
  } = req.body;

  const categoryId = category_id || null;
  const parsedWeight = Number(weight) || 0;
  const finalStock = Number(stock_quantity) || 0;

  db.run(`
    UPDATE products SET name=?, category_id=?, description=?, metal_type=?, purity=?,
      weight=?, making_charges=?, price=?, stock_quantity=?, sku=?
    WHERE id=?
  `, [
      name,
      categoryId,
      description || null,
      metal_type || null,
      purity || null,
      parsedWeight,
      0,  // making_charges set to 0 (not used for weight-based pricing)
      0,  // price set to 0 (calculated from weight × daily rate)
      finalStock,
      sku || null,
      req.params.id
    ], function(err) {
      if (err) {
        console.error('Update product failed:', err);
        if (req.app.get('env') === 'development') {
          return res.status(500).send(`Database error: ${err.message}`);
        }
        return res.status(500).send('Database error');
      }
      res.redirect('/products');
    });
});

// Delete product (POST from confirmation modal)
router.post('/products/delete/:id', (req, res) => {
  db.run("DELETE FROM products WHERE id=?", [req.params.id], function(err) {
    if(err) return res.status(500).send("Database error");
    res.redirect('/products');
  });
});

/* -------------------- Customers -------------------- */

// List customers
router.get('/customers', (req, res) => {
  db.all("SELECT * FROM customers", [], (err, rows) => {
    if(err) return res.status(500).send("Database error");
    res.render('customers', { title: 'Customers', customers: rows });
  });
});

// Show add customer form
router.get('/customers/new', (req, res) => {
  res.render('customer_form', { title: 'Add Customer', customer: {} });
});

// Create customer
router.post('/customers', validateCustomer, (req, res) => {
  if (req.validationError) {
    return res.status(400).render('customer_form', { title: 'Add Customer', customer: req.body, error: req.validationError });
  }
  const { name, phone, email, address } = req.body;
  db.run(
    "INSERT INTO customers (name, phone, email, address) VALUES (?, ?, ?, ?)",
    [name, phone, email, address],
    function (err) {
      if(err) return res.status(500).send("Database error");
      res.redirect('/customers');
    }
  );
});
// Delete customer (POST from confirmation modal)
router.post('/customers/delete/:id', (req, res) => {
  db.run("DELETE FROM customers WHERE id=?", [req.params.id], function(err) {
    if(err) return res.status(500).send("Database error");
    res.redirect('/customers');
  });
});

// Show edit form for customer
router.get('/customers/:id/edit', (req, res) => {
  console.log('DEBUG: entered /customers/:id/edit', req.params.id);
  db.get("SELECT * FROM customers WHERE id=?", [req.params.id], (err, customer) => {
    if (err) {
      console.error('Customer edit query error', err);
      return res.status(500).send("Database error");
    }
    if (!customer) {
      console.warn('Customer not found for id', req.params.id);
      return res.status(404).send("Customer not found");
    }
    res.render('customer_form', { title: 'Edit Customer', customer });
  });
});

// Backward compatibility
router.get('/customers/edit/:id', (req, res) => {
  res.redirect(`/customers/${req.params.id}/edit`);
});

// Update customer
router.post('/customers/:id', validateCustomer, (req, res) => {
  if (req.validationError) {
    return res.status(400).render('customer_form', { title: 'Edit Customer', customer: { ...req.body, id: req.params.id }, error: req.validationError });
  }
  const { name, phone, email, address } = req.body;
  db.run(
    "UPDATE customers SET name=?, phone=?, email=?, address=? WHERE id=?",
    [name, phone, email, address, req.params.id],
    function (err) {
      if (err) return res.status(500).send("Database error");
      res.redirect('/customers');
    }
  );
});

/* -------------------- Orders -------------------- */

router.get('/orders', (req, res) => {
  db.all(`
    SELECT o.*, c.name AS customer_name
    FROM orders o
    LEFT JOIN customers c ON o.customer_id = c.id
  `, [], (err, orders) => {
    if(err) return res.status(500).send("Database error");
    res.render('orders', { title: 'Orders', orders });
  });
});

// View specific order
router.get('/orders/:id/view', (req, res) => {
  db.get(`
    SELECT o.*, c.name AS customer_name, c.phone AS customer_phone, c.email AS customer_email, c.address AS customer_address
    FROM orders o
    LEFT JOIN customers c ON o.customer_id = c.id
    WHERE o.id = ?
  `, [req.params.id], (err, order) => {
    if (err) {
      console.error('Order query error:', err);
      return res.status(500).send("Database error");
    }
    if (!order) {
      console.warn('Order not found for id', req.params.id);
      return res.status(404).send("Order not found");
    }

    // Get order items
    db.all(`
      SELECT oi.*, p.name AS product_name, p.sku
      FROM order_items oi
      LEFT JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = ?
    `, [req.params.id], (err2, items) => {
      if (err2) {
        console.error('Order items query error:', err2);
        return res.status(500).send("Database error");
      }

      // If stored total is 0 but items exist, recalculate and update
      let calculatedTotal = 0;
      items.forEach(item => {
        calculatedTotal += Number(item.quantity || 0) * Number(item.price || 0);
      });

      // Auto-fix orders with incorrect totals
      if (Number(order.total_amount || 0) === 0 && calculatedTotal > 0) {
        const newFinalAmount = calculatedTotal - Number(order.discount || 0);
        db.run(
          'UPDATE orders SET total_amount = ?, final_amount = ? WHERE id = ?',
          [calculatedTotal, newFinalAmount, req.params.id],
          (err3) => {
            if (!err3) {
              order.total_amount = calculatedTotal;
              order.final_amount = newFinalAmount;
            }
            res.render('order_view', { title: 'Order Details', order, items });
          }
        );
      } else {
        res.render('order_view', { title: 'Order Details', order, items });
      }
    });
  });
});

// Show order form
router.get('/orders/new', (req, res) => {
  db.all("SELECT * FROM customers", [], (err, customers) => {
    if(err) return res.status(500).send("Database error");
    db.all("SELECT * FROM products", [], (err, products) => {
      if(err) return res.status(500).send("Database error");
      res.render('order_form', { title: 'Add Order', customers, products });
    });
  });
});

// Create order
router.post('/orders', (req, res) => {
  const { customer_id, items: itemsRaw, discount, payment_method } = req.body;
  let items = [];

  // Validate required fields
  if (!customer_id) {
    return res.status(400).send('Please select a customer');
  }

  if (!payment_method) {
    return res.status(400).send('Please select a payment method');
  }

  try {
    items = Array.isArray(itemsRaw) ? itemsRaw : JSON.parse(itemsRaw || '[]');
  } catch (err) {
    console.error('Orders create parse items failed', err);
    return res.status(400).send('Invalid order items');
  }

  if (!items.length) {
    return res.status(400).send('Please add at least one order item');
  }

  const today = new Date().toISOString().split('T')[0];
  let total = 0;
  let processedItems = [];

  // Fetch product details and metal rates
  const processItems = (index) => {
    if (index >= items.length) {
      // All items processed, create order
      const finalAmount = total - (Number(discount) || 0);
      
      db.run(
        `INSERT INTO orders 
         (customer_id, total_amount, discount, final_amount, payment_method)
         VALUES (?, ?, ?, ?, ?)`,
        [customer_id, total, discount, finalAmount, payment_method],
        function (err) {
          if(err) return res.status(500).send("Database error");

          const orderId = this.lastID;
          const stmt = db.prepare(`
            INSERT INTO order_items (order_id, product_id, quantity, weight_in_grams, rate_per_gram, price)
            VALUES (?, ?, ?, ?, ?, ?)
          `);
            console.log("orderID", orderId);
          processedItems.forEach(item => {
            stmt.run(
              orderId,
              item.productId,
              item.quantity || 1,
              item.weightInGrams,
              item.ratePerGram,
              item.price
            );
            
            // Update stock
            db.run(
              "UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?",
              [item.quantity || 1, item.productId]
            );
          });

          stmt.finalize();
          res.redirect('/orders');
        }
      );
      return;
    }

    const item = items[index];
    const productId = Number(item.product_id || item.productId || 0);
    const weightInGrams = Number(item.weight_in_grams || item.weightInGrams || 0);

    // Fetch product to get metal type
db.get("SELECT metal_type, purity FROM products WHERE id = ?", [productId], (err, product) => {
      if (err || !product) {
        return res.status(500).send("Database error or product not found");
      }

      const productPurity = product.purity || 'standard';

      // Fetch rate per gram for this metal, purity and date
      db.get(
        `SELECT rate_per_gram FROM metal_rates 
         WHERE metal_type = ? AND purity = ? AND rate_date = ?`,
        [product.metal_type, productPurity, today],
        (err2, rateRow) => {
          if (err2) {
            return res.status(500).send("Database error");
          }

          if (!rateRow) {
            return res.status(400).send(
              `No rate defined for ${product.metal_type} ${productPurity} on ${today}. Please set the rate in Metal Rates section.`
            );
          }

          const ratePerGram = rateRow.rate_per_gram;
          const itemPrice = weightInGrams * ratePerGram;
          
          processedItems.push({
            productId,
            weightInGrams,
            ratePerGram,
            price: itemPrice,
            quantity: 1
          });

          total += itemPrice;
          processItems(index + 1);
        }
      );
    });
  };

  processItems(0);
});

/* -------------------- Inventory -------------------- */
router.post('/orders/delete/:id', (req, res) => {
  const id = req.params.id;

  // Fetch items so we can restore stock
  db.all('SELECT * FROM order_items WHERE order_id = ?', [id], function(err, items) {
    if (err) return res.status(500).send('Database error');

    db.serialize(() => {
      // Restore stock for every item in the order
      (items || []).forEach(item => {
        db.run(
          'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
          [item.quantity || 1, item.product_id]
        );
      });

      // Delete child rows before the parent
      db.run('DELETE FROM order_items WHERE order_id = ?', [id]);
      db.run('DELETE FROM inventory_transactions WHERE reference = ?', [`Order#${id}`]);

      // Now safe to delete the order
      db.run('DELETE FROM orders WHERE id = ?', [id], function(err2) {
        if (err2) return res.status(500).send('Database error');
        res.redirect('/orders');
      });
    });
  });
});

/* -------------------- Inventory -------------------- */

router.get('/inventory/in', (req, res) => {
  db.all("SELECT * FROM products", [], (err, products) => {
    if (err) return res.status(500).send("Database error");

    db.all(`
      SELECT i.id, i.type, i.quantity, i.reference, i.created_at, p.name as product_name
      FROM inventory_transactions i
      LEFT JOIN products p ON i.product_id = p.id
      ORDER BY i.created_at DESC
      LIMIT 20
    `, [], (err2, inventory) => {
      if (err2) return res.status(500).send("Database error");
      res.render('inventory_in', { title: 'Add Stock', products, inventory });
    });
  });
});
router.post('/inventory/in', validateInventoryTransaction, (req, res) => {
  if (req.validationError) {
    return db.all("SELECT * FROM products", [], (err, products) => {
      res.status(400).render('inventory_in', { title: 'Add Stock', products: products || [], inventory: [], error: req.validationError });
    });
  }
  const { product_id, quantity, reference } = req.body;

  db.run(`
    INSERT INTO inventory_transactions (product_id, type, quantity, reference)
    VALUES (?, 'in', ?, ?)
  `, [product_id, quantity, reference]);

  db.run(`
    UPDATE products SET stock_quantity = stock_quantity + ?
    WHERE id = ?
  `, [quantity, product_id]);

  res.redirect('/inventory/in');
});

/* -------------------- Suppliers -------------------- */

router.get('/suppliers', (req, res) => {
  db.all("SELECT * FROM suppliers", [], (err, rows) => {
    if(err) return res.status(500).send("Database error");
    res.render('suppliers', { title: 'Suppliers', suppliers: rows });
  });
});

router.get('/suppliers/new', (req, res) => {
  res.render('supplier_form', { title: 'Add Supplier', supplier: {} });
});

router.post('/suppliers', validateSupplier, (req, res) => {
  if (req.validationError) {
    return res.status(400).render('supplier_form', { title: 'Add Supplier', supplier: req.body, error: req.validationError });
  }
  const { name, phone, email, address } = req.body;

  db.run(
    "INSERT INTO suppliers (name, phone, email, address) VALUES (?, ?, ?, ?)",
    [name, phone, email, address],
    function (err) {
      if(err) return res.status(500).send("Database error");
      res.redirect('/suppliers');
    }
  );
});

// Delete supplier (POST from confirmation modal)
router.post('/suppliers/delete/:id', (req, res) => {
  db.run("DELETE FROM suppliers WHERE id=?", [req.params.id], function(err) {
    if(err) return res.status(500).send("Database error");
    res.redirect('/suppliers');
  });
});

/* -------------------- Metal Rates (for Jewelry Shop) -------------------- */

// List all metal rates with today's rates highlighted
router.get('/metal-rates', (req, res) => {
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  
  db.all(`
    SELECT 
      mr.*, 
      CASE WHEN mr.rate_date = ? THEN 1 ELSE 0 END as is_today
    FROM metal_rates mr
    ORDER BY mr.rate_date DESC, mr.metal_type ASC, mr.purity ASC
  `, [today], (err, rates) => {
    if (err) {
      console.error('Metal rates query failed:', err);
      return res.status(500).send("Database error");
    }
    
    // Group by date for display
    const ratesByDate = {};
    rates.forEach(rate => {
      if (!ratesByDate[rate.rate_date]) {
        ratesByDate[rate.rate_date] = [];
      }
      ratesByDate[rate.rate_date].push(rate);
    });
    
    res.render('metal_rates', { 
      title: 'Metal Rates Per Gram',
      ratesByDate,
      today,
      allRates: rates 
    });
  });
});

// Show form to add/update metal rate
router.get('/metal-rates/new', (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  res.render('metal_rate_form', { 
    title: 'Add Metal Rate',
    rate: { rate_date: today },
    isEdit: false
  });
});

// Show edit form for metal rate
router.get('/metal-rates/edit/:id', (req, res) => {
  db.get("SELECT * FROM metal_rates WHERE id=?", [req.params.id], (err, rate) => {
    if (err) return res.status(500).send("Database error");
    if (!rate) return res.status(404).send("Rate not found");
    res.render('metal_rate_form', { 
      title: 'Edit Metal Rate',
      rate,
      isEdit: true
    });
  });
});

// Create metal rate
router.post('/metal-rates', (req, res) => {
  const { metal_type, purity, rate_per_gram, rate_date } = req.body;
  
  if (!metal_type || !purity || !rate_per_gram || !rate_date) {
    return res.status(400).send("Missing required fields");
  }

  db.run(
    `INSERT INTO metal_rates (metal_type, purity, rate_per_gram, rate_date)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(metal_type, purity, rate_date) DO UPDATE SET 
      rate_per_gram = excluded.rate_per_gram`,
    [metal_type, purity, Number(rate_per_gram), rate_date],
    function (err) {
      if (err) {
        console.error('Create metal rate failed:', err);
        return res.status(500).send("Database error");
      }
      res.redirect('/metal-rates');
    }
  );
});

// Update metal rate
router.post('/metal-rates/edit/:id', (req, res) => {
  const { metal_type, purity, rate_per_gram, rate_date } = req.body;
  
  db.run(
    `UPDATE metal_rates 
     SET metal_type = ?, purity = ?, rate_per_gram = ?, rate_date = ? 
     WHERE id = ?`,
    [metal_type, purity, Number(rate_per_gram), rate_date, req.params.id],
    function (err) {
      if (err) return res.status(500).send("Database error");
      res.redirect('/metal-rates');
    }
  );
});

// Delete metal rate
router.post('/metal-rates/delete/:id', (req, res) => {
  db.run("DELETE FROM metal_rates WHERE id=?", [req.params.id], function(err) {
    if(err) return res.status(500).send("Database error");
    res.redirect('/metal-rates');
  });
});

// API: Get rate for a specific metal, purity and date
router.get('/api/metal-rate/:metal_type/:purity/:date', (req, res) => {
  const { metal_type, purity, date } = req.params;
  
  db.get(
    `SELECT rate_per_gram FROM metal_rates 
     WHERE metal_type = ? AND purity = ? AND rate_date = ?`,
    [metal_type, purity, date],
    (err, row) => {
      if (err) return res.status(500).json({ error: "Database error" });
      if (!row) return res.status(404).json({ error: "Rate not found" });
      res.json({ rate_per_gram: row.rate_per_gram });
    }
  );
});

// API: Get all metals with today's rates
router.get('/api/todays-rates', (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  
  db.all(
    `SELECT metal_type, purity, rate_per_gram FROM metal_rates WHERE rate_date = ?`,
    [today],
    (err, rows) => {
      if (err) return res.status(500).json({ error: "Database error" });
      
      const rates = rows.map(row => ({
        metal_type: row.metal_type,
        purity: row.purity,
        rate_per_gram: row.rate_per_gram
      }));
      res.json(rates);
    }
  );
});

module.exports = router;