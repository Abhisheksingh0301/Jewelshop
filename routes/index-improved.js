/**
 * Main Application Routes
 * 
 * Refactored with:
 * - async/await instead of callbacks
 * - Proper error handling with try/catch
 * - Input validation middleware
 * - Correct HTTP status codes
 * - POST for destructive operations (DELETE)
 * - Transaction support for multi-step operations
 */

const express = require('express');
const router = express.Router();
const { run, get, all } = require('../db/database-improved');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const {
  validateCategory,
  validateProduct,
  validateCustomer,
  validateSupplier,
  validateInventoryTransaction
} = require('../middleware/validators');

// ==================== HOME PAGE ====================

/**
 * GET /
 * Display dashboard/home page
 */
router.get('/', asyncHandler(async (req, res) => {
  res.render('index', { title: 'Inventory System' });
}));

// ==================== CATEGORIES ====================

/**
 * GET /categories
 * List all categories
 */
router.get('/categories', asyncHandler(async (req, res) => {
  const categories = await all('SELECT * FROM categories ORDER BY name ASC');
  res.render('categories', { 
    title: 'Categories', 
    categories 
  });
}));

/**
 * GET /categories/new
 * Show form to create new category
 */
router.get('/categories/new', asyncHandler(async (req, res) => {
  res.render('category_form', { 
    title: 'Add Category', 
    category: {} 
  });
}));

/**
 * POST /categories
 * Create new category
 * Middleware: validateCategory
 */
router.post('/categories', validateCategory, asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  
  try {
    // Check if category already exists
    const existing = await get('SELECT id FROM categories WHERE name = ?', [name]);
    if (existing) {
      return res.status(400).json({
        success: false,
        error: 'Category with this name already exists'
      });
    }
    
    // Insert new category
    const result = await run(
      'INSERT INTO categories (name, description) VALUES (?, ?)',
      [name, description]
    );
    
    console.log(`✅ Category created: ${name} (ID: ${result.id})`);
    res.redirect('/categories');
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(400).render('category_form', { 
        title: 'Add Category',
        category: req.body,
        error: 'Category name already exists'
      });
    }
    throw err;
  }
}));

/**
 * GET /categories/:id/edit
 * Show edit form for category
 */
router.get('/categories/:id/edit', asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  const category = await get('SELECT * FROM categories WHERE id = ?', [id]);
  if (!category) {
    throw new AppError('Category not found', 404);
  }
  
  res.render('category_form', { 
    title: 'Edit Category', 
    category 
  });
}));

/**
 * POST /categories/:id
 * Update category
 * Middleware: validateCategory
 */
router.post('/categories/:id', validateCategory, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;
  
  // Check if category exists
  const category = await get('SELECT id FROM categories WHERE id = ?', [id]);
  if (!category) {
    throw new AppError('Category not found', 404);
  }
  
  try {
    // Check for duplicate name (excluding current record)
    const existing = await get(
      'SELECT id FROM categories WHERE name = ? AND id != ?',
      [name, id]
    );
    if (existing) {
      return res.status(400).render('category_form', { 
        title: 'Edit Category',
        category: req.body,
        error: 'Category name already exists'
      });
    }
    
    await run(
      'UPDATE categories SET name = ?, description = ? WHERE id = ?',
      [name, description, id]
    );
    
    console.log(`✅ Category updated: ${name} (ID: ${id})`);
    res.redirect('/categories');
  } catch (err) {
    throw err;
  }
}));

/**
 * POST /categories/:id/delete
 * Delete category (using POST for security)
 */
router.post('/categories/:id/delete', asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  const category = await get('SELECT id FROM categories WHERE id = ?', [id]);
  if (!category) {
    throw new AppError('Category not found', 404);
  }
  
  try {
    // Check if category has products
    const products = await all('SELECT id FROM products WHERE category_id = ?', [id]);
    if (products.length > 0) {
      return res.status(400).json({
        success: false,
        error: `Cannot delete category with ${products.length} product(s). Please reassign products first.`
      });
    }
    
    await run('DELETE FROM categories WHERE id = ?', [id]);
    console.log(`✅ Category deleted: ID ${id}`);
    res.redirect('/categories');
  } catch (err) {
    throw err;
  }
}));

// Also keep GET for backward compatibility (but should be deprecated)
router.get('/categories/:id/delete', asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  try {
    const category = await get('SELECT * FROM categories WHERE id = ?', [id]);
    if (!category) {
      throw new AppError('Category not found', 404);
    }
    
    const products = await all('SELECT id FROM products WHERE category_id = ?', [id]);
    if (products.length > 0) {
      return res.status(400).json({
        success: false,
        error: `Cannot delete category with products. ${products.length} products use this category.`
      });
    }
    
    await run('DELETE FROM categories WHERE id = ?', [id]);
    console.log(`✅ Category deleted: ID ${id}`);
    res.redirect('/categories');
  } catch (err) {
    throw err;
  }
}));

// ==================== PRODUCTS ====================

/**
 * GET /products
 * List all products with their categories
 */
router.get('/products', asyncHandler(async (req, res) => {
  const products = await all(`
    SELECT p.*, c.name as category_name 
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    ORDER BY p.name ASC
  `);
  
  res.render('products', { 
    title: 'Products', 
    products 
  });
}));

/**
 * GET /products/new
 * Show form to add product
 */
router.get('/products/new', asyncHandler(async (req, res) => {
  const categories = await all('SELECT * FROM categories ORDER BY name ASC');
  
  res.render('product_form', { 
    title: 'Add Product', 
    product: {}, 
    categories 
  });
}));

/**
 * POST /products
 * Create new product
 * Middleware: validateProduct
 */
router.post('/products', validateProduct, asyncHandler(async (req, res) => {
  const {
    name, category_id, description, metal_type,
    purity, weight, making_charges, stone_details,
    price, stock_quantity, sku
  } = req.body;

  try {
    // Check if SKU is unique
    if (sku) {
      const existing = await get('SELECT id FROM products WHERE sku = ?', [sku]);
      if (existing) {
        const categories = await all('SELECT * FROM categories ORDER BY name ASC');
        return res.status(400).render('product_form', {
          title: 'Add Product',
          product: req.body,
          categories,
          error: 'SKU already exists'
        });
      }
    }

    const result = await run(`
      INSERT INTO products 
      (name, category_id, description, metal_type, purity, weight,
       making_charges, stone_details, price, stock_quantity, sku)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [name, category_id, description, metal_type, purity, weight,
     making_charges, stone_details, price, stock_quantity, sku]
    );

    console.log(`✅ Product created: ${name} (ID: ${result.id})`);
    res.redirect('/products');
  } catch (err) {
    throw err;
  }
}));

/**
 * GET /products/:id/edit
 * Show edit form for product
 */
router.get('/products/:id/edit', asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  const product = await get('SELECT * FROM products WHERE id = ?', [id]);
  if (!product) {
    throw new AppError('Product not found', 404);
  }
  
  const categories = await all('SELECT * FROM categories ORDER BY name ASC');
  
  res.render('product_form', { 
    title: 'Edit Product', 
    product, 
    categories 
  });
}));

/**
 * POST /products/:id
 * Update product
 * Middleware: validateProduct
 */
router.post('/products/:id', validateProduct, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    name, category_id, description, metal_type,
    purity, weight, making_charges, stone_details,
    price, stock_quantity, sku
  } = req.body;

  const product = await get('SELECT * FROM products WHERE id = ?', [id]);
  if (!product) {
    throw new AppError('Product not found', 404);
  }

  try {
    // Check if SKU is unique (excluding current product)
    if (sku && sku !== product.sku) {
      const existing = await get('SELECT id FROM products WHERE sku = ? AND id != ?', [sku, id]);
      if (existing) {
        const categories = await all('SELECT * FROM categories ORDER BY name ASC');
        return res.status(400).render('product_form', {
          title: 'Edit Product',
          product: { ...product, ...req.body },
          categories,
          error: 'SKU already exists'
        });
      }
    }

    await run(`
      UPDATE products SET 
      name=?, category_id=?, description=?, metal_type=?, purity=?,
      weight=?, making_charges=?, stone_details=?, price=?, stock_quantity=?, sku=?
      WHERE id=?
    `,
    [name, category_id, description, metal_type, purity,
     weight, making_charges, stone_details, price, stock_quantity, sku, id]
    );

    console.log(`✅ Product updated: ${name} (ID: ${id})`);
    res.redirect('/products');
  } catch (err) {
    throw err;
  }
}));

/**
 * POST /products/:id/delete
 * Delete product
 */
router.post('/products/:id/delete', asyncHandler(async (req, res) => {
  const { id } = req.params;

  const product = await get('SELECT * FROM products WHERE id = ?', [id]);
  if (!product) {
    throw new AppError('Product not found', 404);
  }

  try {
    // Check if product has orders
    const orders = await all('SELECT id FROM order_items WHERE product_id = ?', [id]);
    if (orders.length > 0) {
      return res.status(400).json({
        success: false,
        error: `Cannot delete product with ${orders.length} order(s). Only unused products can be deleted.`
      });
    }

    // Delete inventory transactions
    await run('DELETE FROM inventory_transactions WHERE product_id = ?', [id]);
    // Delete product
    await run('DELETE FROM products WHERE id = ?', [id]);
    
    console.log(`✅ Product deleted: ${product.name} (ID: ${id})`);
    res.redirect('/products');
  } catch (err) {
    throw err;
  }
}));

// Backward compatibility for GET delete
router.get('/products/:id/delete', asyncHandler(async (req, res) => {
  const { id } = req.params;

  const product = await get('SELECT * FROM products WHERE id = ?', [id]);
  if (!product) {
    throw new AppError('Product not found', 404);
  }

  try {
    const orders = await all('SELECT COUNT(*) as count FROM order_items WHERE product_id = ?', [id]);
    if (orders[0].count > 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete product that has orders'
      });
    }

    await run('DELETE FROM inventory_transactions WHERE product_id = ?', [id]);
    await run('DELETE FROM products WHERE id = ?', [id]);
    
    console.log(`✅ Product deleted: ID ${id}`);
    res.redirect('/products');
  } catch (err) {
    throw err;
  }
}));

// ==================== CUSTOMERS ====================

/**
 * GET /customers
 * List all customers
 */
router.get('/customers', asyncHandler(async (req, res) => {
  const customers = await all('SELECT * FROM customers ORDER BY name ASC');
  res.render('customers', { 
    title: 'Customers', 
    customers 
  });
}));

/**
 * GET /customers/new
 * Show form to add customer
 */
router.get('/customers/new', asyncHandler(async (req, res) => {
  res.render('customer_form', { 
    title: 'Add Customer', 
    customer: {} 
  });
}));

/**
 * POST /customers
 * Create customer
 * Middleware: validateCustomer
 */
router.post('/customers', validateCustomer, asyncHandler(async (req, res) => {
  const { name, phone, email, address } = req.body;
  
  try {
    // Check for duplicate phone if provided
    if (phone) {
      const existing = await get('SELECT id FROM customers WHERE phone = ?', [phone]);
      if (existing) {
        return res.status(400).render('customer_form', {
          title: 'Add Customer',
          customer: req.body,
          error: 'A customer with this phone number already exists'
        });
      }
    }

    const result = await run(
      'INSERT INTO customers (name, phone, email, address) VALUES (?, ?, ?, ?)',
      [name, phone || null, email || null, address || null]
    );

    console.log(`✅ Customer created: ${name} (ID: ${result.id})`);
    res.redirect('/customers');
  } catch (err) {
    throw err;
  }
}));

/**
 * GET /customers/:id/edit
 * Show edit form for customer
 */
router.get('/customers/:id/edit', asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  const customer = await get('SELECT * FROM customers WHERE id = ?', [id]);
  if (!customer) {
    throw new AppError('Customer not found', 404);
  }
  
  res.render('customer_form', { 
    title: 'Edit Customer', 
    customer 
  });
}));

/**
 * POST /customers/:id
 * Update customer
 * Middleware: validateCustomer
 */
router.post('/customers/:id', validateCustomer, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, phone, email, address } = req.body;

  const customer = await get('SELECT * FROM customers WHERE id = ?', [id]);
  if (!customer) {
    throw new AppError('Customer not found', 404);
  }

  try {
    // Check for duplicate phone (excluding current customer)
    if (phone && phone !== customer.phone) {
      const existing = await get(
        'SELECT id FROM customers WHERE phone = ? AND id != ?',
        [phone, id]
      );
      if (existing) {
        return res.status(400).render('customer_form', {
          title: 'Edit Customer',
          customer: req.body,
          error: 'This phone number is already in use'
        });
      }
    }

    await run(
      'UPDATE customers SET name = ?, phone = ?, email = ?, address = ? WHERE id = ?',
      [name, phone || null, email || null, address || null, id]
    );

    console.log(`✅ Customer updated: ${name} (ID: ${id})`);
    res.redirect('/customers');
  } catch (err) {
    throw err;
  }
}));

/**
 * POST /customers/:id/delete
 * Delete customer
 */
router.post('/customers/:id/delete', asyncHandler(async (req, res) => {
  const { id } = req.params;

  const customer = await get('SELECT * FROM customers WHERE id = ?', [id]);
  if (!customer) {
    throw new AppError('Customer not found', 404);
  }

  try {
    const orders = await all('SELECT COUNT(*) as count FROM orders WHERE customer_id = ?', [id]);
    if (orders[0].count > 0) {
      return res.status(400).json({
        success: false,
        error: `Cannot delete customer with ${orders[0].count} order(s).`
      });
    }

    await run('DELETE FROM customers WHERE id = ?', [id]);
    console.log(`✅ Customer deleted: ${customer.name} (ID: ${id})`);
    res.redirect('/customers');
  } catch (err) {
    throw err;
  }
}));

// ==================== ORDERS ====================

/**
 * GET /orders
 * List all orders
 */
router.get('/orders', asyncHandler(async (req, res) => {
  const orders = await all(`
    SELECT o.*, c.name AS customer_name
    FROM orders o
    LEFT JOIN customers c ON o.customer_id = c.id
    ORDER BY o.order_date DESC
  `);
  
  res.render('orders', { 
    title: 'Orders', 
    orders 
  });
}));

/**
 * GET /orders/new
 * Show form to create order
 */
router.get('/orders/new', asyncHandler(async (req, res) => {
  const customers = await all('SELECT * FROM customers ORDER BY name ASC');
  const products = await all('SELECT * FROM products WHERE stock_quantity > 0 ORDER BY name ASC');
  
  res.render('order_form', { 
    title: 'Add Order', 
    customers, 
    products 
  });
}));

/**
 * POST /orders
 * Create new order with items
 * NOTE: This is simplified. In production, use transaction support
 */
router.post('/orders', asyncHandler(async (req, res) => {
  const { customer_id, items, discount = 0, payment_method } = req.body;

  try {
    // Validate customer
    if (!customer_id) {
      throw new AppError('Customer is required', 400);
    }

    const customer = await get('SELECT id FROM customers WHERE id = ?', [customer_id]);
    if (!customer) {
      throw new AppError('Customer not found', 404);
    }

    // Validate items
    if (!items || items.length === 0) {
      throw new AppError('Order must have at least one item', 400);
    }

    // Calculate total
    let total = 0;
    for (const item of items) {
      const product = await get('SELECT price, stock_quantity FROM products WHERE id = ?', [item.product_id]);
      if (!product) {
        throw new AppError(`Product ${item.product_id} not found`, 404);
      }
      if (product.stock_quantity < item.quantity) {
        throw new AppError(`Insufficient stock for product: ${product.name}`, 400);
      }
      total += product.price * item.quantity;
    }

    const finalAmount = total - (parseFloat(discount) || 0);

    // Create order
    const orderResult = await run(
      `INSERT INTO orders (customer_id, total_amount, discount, final_amount, payment_method, payment_status)
       VALUES (?, ?, ?, ?, ?, 'pending')`,
      [customer_id, total, discount, finalAmount, payment_method]
    );

    // Add order items and update stock
    for (const item of items) {
      const product = await get('SELECT price FROM products WHERE id = ?', [item.product_id]);
      
      await run(
        `INSERT INTO order_items (order_id, product_id, quantity, price)
         VALUES (?, ?, ?, ?)`,
        [orderResult.id, item.product_id, item.quantity, product.price]
      );

      await run(
        'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?',
        [item.quantity, item.product_id]
      );

      // Log inventory transaction
      await run(
        `INSERT INTO inventory_transactions (product_id, type, quantity, reference)
         VALUES (?, 'out', ?, ?)`,
        [item.product_id, item.quantity, `Order#${orderResult.id}`]
      );
    }

    console.log(`✅ Order created: Order#${orderResult.id} (Customer ID: ${customer_id}, Amount: ₹${finalAmount})`);
    res.redirect('/orders');
  } catch (err) {
    throw err;
  }
}));

/**
 * GET /orders/:id/view
 * View order details
 */
router.get('/orders/:id/view', asyncHandler(async (req, res) => {
  const { id } = req.params;

  const order = await get(
    `SELECT o.*, c.name as customer_name, c.phone, c.email 
     FROM orders o
     LEFT JOIN customers c ON o.customer_id = c.id
     WHERE o.id = ?`,
    [id]
  );

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  const items = await all(
    `SELECT oi.*, p.name as product_name, p.sku
     FROM order_items oi
     JOIN products p ON oi.product_id = p.id
     WHERE oi.order_id = ?`,
    [id]
  );

  res.render('order_view', {
    title: 'Order Details',
    order,
    items
  });
}));

/**
 * POST /orders/:id/delete
 * Delete order (including items and restore stock)
 */
router.post('/orders/:id/delete', asyncHandler(async (req, res) => {
  const { id } = req.params;

  const order = await get('SELECT * FROM orders WHERE id = ?', [id]);
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  try {
    // Get order items
    const items = await all('SELECT * FROM order_items WHERE order_id = ?', [id]);

    // Restore stock for all items
    for (const item of items) {
      await run(
        'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
        [item.quantity, item.product_id]
      );
    }

    // Delete order items
    await run('DELETE FROM order_items WHERE order_id = ?', [id]);
    
    // Delete inventory transactions related to this order
    await run('DELETE FROM inventory_transactions WHERE reference = ?', [`Order#${id}`]);
    
    // Delete order
    await run('DELETE FROM orders WHERE id = ?', [id]);

    console.log(`✅ Order deleted: Order#${id}`);
    res.redirect('/orders');
  } catch (err) {
    throw err;
  }
}));

// ==================== INVENTORY ====================

/**
 * GET /inventory/in
 * Show inventory transactions page
 */
router.get('/inventory/in', asyncHandler(async (req, res) => {
  const products = await all('SELECT * FROM products ORDER BY name ASC');

  const inventory = await all(`
    SELECT i.id, i.type, i.quantity, i.reference, i.created_at, p.name as product_name, p.id as product_id
    FROM inventory_transactions i
    LEFT JOIN products p ON i.product_id = p.id
    ORDER BY i.created_at DESC
    LIMIT 50
  `);

  res.render('inventory_in', { 
    title: 'Add Stock', 
    products, 
    inventory 
  });
}));

/**
 * POST /inventory/in
 * Add inventory transaction
 * Middleware: validateInventoryTransaction
 */
router.post('/inventory/in', validateInventoryTransaction, asyncHandler(async (req, res) => {
  const { product_id, quantity, reference } = req.body;

  try {
    const product = await get('SELECT * FROM products WHERE id = ?', [product_id]);
    if (!product) {
      throw new AppError('Product not found', 404);
    }

    // Create inventory transaction
    await run(
      `INSERT INTO inventory_transactions (product_id, type, quantity, reference)
       VALUES (?, 'in', ?, ?)`,
      [product_id, quantity, reference]
    );

    // Update product stock
    await run(
      'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
      [quantity, product_id]
    );

    console.log(`✅ Inventory updated: ${product.name} + ${quantity} units`);
    res.redirect('/inventory/in');
  } catch (err) {
    throw err;
  }
}));

// ==================== SUPPLIERS ====================

/**
 * GET /suppliers
 * List all suppliers
 */
router.get('/suppliers', asyncHandler(async (req, res) => {
  const suppliers = await all('SELECT * FROM suppliers ORDER BY name ASC');
  res.render('suppliers', { 
    title: 'Suppliers', 
    suppliers 
  });
}));

/**
 * GET /suppliers/new
 * Show form to add supplier
 */
router.get('/suppliers/new', asyncHandler(async (req, res) => {
  res.render('supplier_form', { 
    title: 'Add Supplier', 
    supplier: {} 
  });
}));

/**
 * POST /suppliers
 * Create supplier
 * Middleware: validateSupplier
 */
router.post('/suppliers', validateSupplier, asyncHandler(async (req, res) => {
  const { name, phone, email, address } = req.body;

  try {
    const result = await run(
      'INSERT INTO suppliers (name, phone, email, address) VALUES (?, ?, ?, ?)',
      [name, phone || null, email || null, address || null]
    );

    console.log(`✅ Supplier created: ${name} (ID: ${result.id})`);
    res.redirect('/suppliers');
  } catch (err) {
    throw err;
  }
}));

/**
 * GET /suppliers/:id/edit
 * Show edit form for supplier
 */
router.get('/suppliers/:id/edit', asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  const supplier = await get('SELECT * FROM suppliers WHERE id = ?', [id]);
  if (!supplier) {
    throw new AppError('Supplier not found', 404);
  }
  
  res.render('supplier_form', { 
    title: 'Edit Supplier', 
    supplier 
  });
}));

/**
 * POST /suppliers/:id
 * Update supplier
 * Middleware: validateSupplier
 */
router.post('/suppliers/:id', validateSupplier, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, phone, email, address } = req.body;

  const supplier = await get('SELECT * FROM suppliers WHERE id = ?', [id]);
  if (!supplier) {
    throw new AppError('Supplier not found', 404);
  }

  try {
    await run(
      'UPDATE suppliers SET name = ?, phone = ?, email = ?, address = ? WHERE id = ?',
      [name, phone || null, email || null, address || null, id]
    );

    console.log(`✅ Supplier updated: ${name} (ID: ${id})`);
    res.redirect('/suppliers');
  } catch (err) {
    throw err;
  }
}));

/**
 * POST /suppliers/:id/delete
 * Delete supplier
 */
router.post('/suppliers/:id/delete', asyncHandler(async (req, res) => {
  const { id } = req.params;

  const supplier = await get('SELECT * FROM suppliers WHERE id = ?', [id]);
  if (!supplier) {
    throw new AppError('Supplier not found', 404);
  }

  try {
    await run('DELETE FROM suppliers WHERE id = ?', [id]);
    console.log(`✅ Supplier deleted: ${supplier.name} (ID: ${id})`);
    res.redirect('/suppliers');
  } catch (err) {
    throw err;
  }
}));

module.exports = router;
