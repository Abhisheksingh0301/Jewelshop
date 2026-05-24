/**
 * Input Validation Middleware
 * 
 * Validates user input before processing to ensure data integrity.
 * These middleware functions check for:
 * - Required fields
 * - Data type validation
 * - Length limits
 * - Format validation (email, phone, etc.)
 * 
 * Usage in routes:
 * router.post('/categories', validateCategory, asyncHandler(async (req, res) => {
 *   // req.body is already validated and normalized
 * }));
 */

/**
 * Validate category input
 * Required: name (1-100 chars)
 * Optional: description
 */
const validateCategory = (req, res, next) => {
  try {
    const { name, description } = req.body;
    
    // Trim whitespace from all fields
    req.body.name = name?.trim() || '';
    req.body.description = description?.trim() || '';
    
    // Validate name
    if (req.body.name.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Category name is required'
      });
    }
    
    if (req.body.name.length > 100) {
      return res.status(400).json({
        success: false,
        error: 'Category name must not exceed 100 characters'
      });
    }
    
    if (req.body.description && req.body.description.length > 500) {
      return res.status(400).json({
        success: false,
        error: 'Description must not exceed 500 characters'
      });
    }
    
    next();
  } catch (error) {
    res.status(400).json({
      success: false,
      error: 'Invalid input data'
    });
  }
};

/**
 * Validate product input
 * Required: name, price, category_id
 * Optional: description, metal_type, purity, weight, making_charges, stone_details, sku
 */
const validateProduct = (req, res, next) => {
  try {
    const { name, price, category_id, stock_quantity, weight, making_charges } = req.body;
    
    // Trim all string fields
    Object.keys(req.body).forEach(key => {
      if (typeof req.body[key] === 'string') {
        req.body[key] = req.body[key].trim();
      }
    });
    
    // Validate product name
    if (!req.body.name || req.body.name.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Product name is required'
      });
    }
    
    if (req.body.name.length > 200) {
      return res.status(400).json({
        success: false,
        error: 'Product name must not exceed 200 characters'
      });
    }
    
    // Validate price
    if (!price) {
      return res.status(400).json({
        success: false,
        error: 'Price is required'
      });
    }
    
    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      return res.status(400).json({
        success: false,
        error: 'Price must be a positive number'
      });
    }
    req.body.price = parsedPrice;
    
    // Validate category
    if (!category_id) {
      return res.status(400).json({
        success: false,
        error: 'Category is required'
      });
    }
    
    const parsedCategoryId = parseInt(category_id);
    if (isNaN(parsedCategoryId) || parsedCategoryId <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid category selected'
      });
    }
    req.body.category_id = parsedCategoryId;
    
    // Normalize numeric fields
    req.body.stock_quantity = parseInt(stock_quantity) || 0;
    if (req.body.stock_quantity < 0) {
      return res.status(400).json({
        success: false,
        error: 'Stock quantity cannot be negative'
      });
    }
    
    if (weight) {
      const parsedWeight = parseFloat(weight);
      req.body.weight = isNaN(parsedWeight) ? 0 : parsedWeight;
    } else {
      req.body.weight = 0;
    }
    
    if (making_charges) {
      const parsedCharges = parseFloat(making_charges);
      req.body.making_charges = isNaN(parsedCharges) ? 0 : parsedCharges;
    } else {
      req.body.making_charges = 0;
    }
    
    next();
  } catch (error) {
    res.status(400).json({
      success: false,
      error: 'Invalid product data'
    });
  }
};

/**
 * Validate customer input
 * Required: name
 * Optional: phone, email, address
 */
const validateCustomer = (req, res, next) => {
  try {
    const { name, phone, email, address } = req.body;
    
    // Trim all string fields
    Object.keys(req.body).forEach(key => {
      if (typeof req.body[key] === 'string') {
        req.body[key] = req.body[key].trim();
      }
    });
    
    // Validate name
    if (!req.body.name || req.body.name.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Customer name is required'
      });
    }
    
    if (req.body.name.length > 100) {
      return res.status(400).json({
        success: false,
        error: 'Customer name must not exceed 100 characters'
      });
    }
    
    // Validate email format (optional field)
    if (email && email.length > 0) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid email format'
        });
      }
    }
    
    // Validate phone format (optional field)
    if (phone && phone.length > 0) {
      const phoneRegex = /^[0-9\-\+\s()]{6,20}$/;
      if (!phoneRegex.test(phone)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid phone format. Use digits, spaces, dashes, or parentheses.'
        });
      }
    }
    
    // Validate address length
    if (address && address.length > 300) {
      return res.status(400).json({
        success: false,
        error: 'Address must not exceed 300 characters'
      });
    }
    
    next();
  } catch (error) {
    res.status(400).json({
      success: false,
      error: 'Invalid customer data'
    });
  }
};

/**
 * Validate supplier input
 * Same as customer validation
 */
const validateSupplier = (req, res, next) => {
  try {
    const { name, phone, email, address } = req.body;
    
    // Trim all string fields
    Object.keys(req.body).forEach(key => {
      if (typeof req.body[key] === 'string') {
        req.body[key] = req.body[key].trim();
      }
    });
    
    if (!req.body.name || req.body.name.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Supplier name is required'
      });
    }
    
    if (req.body.name.length > 100) {
      return res.status(400).json({
        success: false,
        error: 'Supplier name must not exceed 100 characters'
      });
    }
    
    if (email && email.length > 0) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid email format'
        });
      }
    }
    
    if (phone && phone.length > 0) {
      const phoneRegex = /^[0-9\-\+\s()]{6,20}$/;
      if (!phoneRegex.test(phone)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid phone format'
        });
      }
    }
    
    next();
  } catch (error) {
    res.status(400).json({
      success: false,
      error: 'Invalid supplier data'
    });
  }
};

/**
 * Validate inventory transaction input
 * Required: product_id, quantity
 */
const validateInventoryTransaction = (req, res, next) => {
  try {
    const { product_id, quantity, reference } = req.body;
    
    if (!product_id || isNaN(parseInt(product_id)) || parseInt(product_id) <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Valid product must be selected'
      });
    }
    req.body.product_id = parseInt(product_id);
    
    if (!quantity || isNaN(parseInt(quantity)) || parseInt(quantity) <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Quantity must be a positive number'
      });
    }
    req.body.quantity = parseInt(quantity);
    
    if (reference) {
      req.body.reference = reference.trim().substring(0, 100);
    }
    
    next();
  } catch (error) {
    res.status(400).json({
      success: false,
      error: 'Invalid inventory data'
    });
  }
};

module.exports = {
  validateCategory,
  validateProduct,
  validateCustomer,
  validateSupplier,
  validateInventoryTransaction
};
