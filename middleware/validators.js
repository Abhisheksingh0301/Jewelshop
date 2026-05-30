const validateCategory = (req, res, next) => {
  try {
    req.body.name = (req.body.name || '').trim();
    req.body.description = (req.body.description || '').trim();

    if (req.body.name.length === 0) {
      req.validationError = 'Category name is required';
      return next();
    }
    if (req.body.name.length > 100) {
      req.validationError = 'Category name must not exceed 100 characters';
      return next();
    }
    if (req.body.description.length > 500) {
      req.validationError = 'Description must not exceed 500 characters';
      return next();
    }
    next();
  } catch (err) {
    req.validationError = 'Invalid input data';
    next();
  }
};

const validateProduct = (req, res, next) => {
  try {
    Object.keys(req.body).forEach(key => {
      if (typeof req.body[key] === 'string') req.body[key] = req.body[key].trim();
    });

    if (!req.body.name || req.body.name.length === 0) {
      req.validationError = 'Product name is required';
      return next();
    }
    if (req.body.name.length > 200) {
      req.validationError = 'Product name must not exceed 200 characters';
      return next();
    }
    if (!req.body.metal_type) {
      req.validationError = 'Metal type is required';
      return next();
    }
    if (!req.body.purity) {
      req.validationError = 'Purity is required';
      return next();
    }

    const weight = parseFloat(req.body.weight);
    if (isNaN(weight) || weight <= 0) {
      req.validationError = 'Weight must be a positive number';
      return next();
    }
    req.body.weight = weight;

    req.body.stock_quantity = parseInt(req.body.stock_quantity) || 0;
    if (req.body.stock_quantity < 0) {
      req.validationError = 'Stock quantity cannot be negative';
      return next();
    }

    next();
  } catch (err) {
    req.validationError = 'Invalid product data';
    next();
  }
};

const validateCustomer = (req, res, next) => {
  try {
    Object.keys(req.body).forEach(key => {
      if (typeof req.body[key] === 'string') req.body[key] = req.body[key].trim();
    });

    if (!req.body.name || req.body.name.length === 0) {
      req.validationError = 'Customer name is required';
      return next();
    }
    if (req.body.name.length > 100) {
      req.validationError = 'Customer name must not exceed 100 characters';
      return next();
    }
    if (req.body.email && req.body.email.length > 0) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email)) {
        req.validationError = 'Invalid email format';
        return next();
      }
    }
    if (req.body.phone && req.body.phone.length > 0) {
      if (!/^[0-9\-\+\s()]{6,20}$/.test(req.body.phone)) {
        req.validationError = 'Invalid phone format. Use digits, spaces, dashes, or parentheses.';
        return next();
      }
    }
    if (req.body.address && req.body.address.length > 300) {
      req.validationError = 'Address must not exceed 300 characters';
      return next();
    }
    next();
  } catch (err) {
    req.validationError = 'Invalid customer data';
    next();
  }
};

const validateSupplier = (req, res, next) => {
  try {
    Object.keys(req.body).forEach(key => {
      if (typeof req.body[key] === 'string') req.body[key] = req.body[key].trim();
    });

    if (!req.body.name || req.body.name.length === 0) {
      req.validationError = 'Supplier name is required';
      return next();
    }
    if (req.body.name.length > 100) {
      req.validationError = 'Supplier name must not exceed 100 characters';
      return next();
    }
    if (req.body.email && req.body.email.length > 0) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email)) {
        req.validationError = 'Invalid email format';
        return next();
      }
    }
    if (req.body.phone && req.body.phone.length > 0) {
      if (!/^[0-9\-\+\s()]{6,20}$/.test(req.body.phone)) {
        req.validationError = 'Invalid phone format';
        return next();
      }
    }
    next();
  } catch (err) {
    req.validationError = 'Invalid supplier data';
    next();
  }
};

const validateInventoryTransaction = (req, res, next) => {
  try {
    const product_id = parseInt(req.body.product_id);
    if (!req.body.product_id || isNaN(product_id) || product_id <= 0) {
      req.validationError = 'Valid product must be selected';
      return next();
    }
    req.body.product_id = product_id;

    const quantity = parseInt(req.body.quantity);
    if (!req.body.quantity || isNaN(quantity) || quantity <= 0) {
      req.validationError = 'Quantity must be a positive number';
      return next();
    }
    req.body.quantity = quantity;

    if (req.body.reference) {
      req.body.reference = req.body.reference.trim().substring(0, 100);
    }
    next();
  } catch (err) {
    req.validationError = 'Invalid inventory data';
    next();
  }
};

module.exports = {
  validateCategory,
  validateProduct,
  validateCustomer,
  validateSupplier,
  validateInventoryTransaction
};
