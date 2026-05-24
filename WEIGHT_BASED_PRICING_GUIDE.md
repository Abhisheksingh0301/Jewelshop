# Weight-Based Jewelry Pricing Feature - Implementation Summary

## Overview
Your jewelry shop app now supports weight-based pricing. Items are priced by calculating: **Weight (in grams) × Rate per gram**. The rate per gram can vary daily and by metal type.

## What Was Added

### 1. **Database Changes** (`db/init.js`)
- **New Table: `metal_rates`**
  - Stores the rate per gram for each metal type and date
  - Supports: Gold, Silver, Platinum, Copper, Bronze, and Alloy
  - Rates can be updated daily
  
- **Modified Table: `order_items`**
  - Added `weight_in_grams` - stores the weight of the item in grams
  - Added `rate_per_gram` - stores the rate used at the time of sale
  - Still keeps `quantity` for backward compatibility

### 2. **New Routes** (`routes/index.js`)
#### Metal Rates Management:
- `GET /metal-rates` - View all metal rates
- `GET /metal-rates/new` - Form to add a new rate
- `GET /metal-rates/edit/:id` - Form to edit a rate
- `POST /metal-rates` - Save a new rate
- `POST /metal-rates/edit/:id` - Update a rate
- `POST /metal-rates/delete/:id` - Delete a rate

#### APIs:
- `GET /api/metal-rate/:metal_type/:date` - Get rate for specific metal and date
- `GET /api/todays-rates` - Get all today's rates

#### Modified Order Creation:
- `POST /orders` - Now calculates prices using weight × rate per gram

### 3. **New Views**
- **`metal_rates.ejs`** - Dashboard to view and manage all metal rates
  - Shows today's rates prominently
  - Displays historical rates
  - Quick actions to edit/delete rates
  
- **`metal_rate_form.ejs`** - Form to add or edit metal rates
  - Metal type selector (Gold, Silver, Platinum, etc.)
  - Rate per gram input field
  - Date selector
  - Live calculator preview (shows calculated price for 10g)

### 4. **Updated Views**
- **`order_form.ejs`** - Completely redesigned for weight-based input
  - Shows metal type and weight when product is selected
  - Displays today's rate for that metal
  - Input field for weight in grams
  - Live price calculator showing: Weight × Rate
  - Table shows: Product, Metal, Weight (g), Rate/g, Total
  
- **`order_view.ejs`** - Updated to display weight information
  - Shows weight in grams instead of quantity
  - Shows rate per gram used for calculation
  - Cleaner order summary

- **`header.ejs`** - Added "Metal Rates" navigation link

## How to Use

### Step 1: Set Up Daily Rates
1. Go to **Metal Rates** in the navigation menu
2. Click **"Add New Rate"**
3. Select metal type (Gold, Silver, etc.)
4. Enter rate per gram in rupees
5. The date will default to today
6. Click **"Add Rate"**
7. You'll see a preview showing price for 10g

### Step 2: Update Rates Daily
- Before creating orders, ensure today's rates are set
- You can update rates anytime by going to Metal Rates → Edit
- Rates are locked by metal type and date (can't have duplicates)

### Step 3: Create Orders with Weight
1. Go to **Orders** → **Create New Order**
2. Select a customer
3. Select a product (jewelry item)
4. The form will show:
   - Metal type (e.g., Gold, Silver)
   - Product weight in grams
   - **Today's rate per gram** (fetched automatically)
5. Enter the weight you're selling in grams (defaults to product weight)
6. The price is calculated automatically: Weight × Rate per gram
7. Add items to order table
8. Review totals (subtotal = sum of all item prices)
9. Apply discount if needed
10. Select payment method
11. Click **"Create Order"**

### Step 4: View Order Details
- Visit any order to see:
  - Weight of each item (in grams)
  - Rate per gram used at time of sale
  - Total price for that item (weight × rate)
  - Order subtotal and discount

## Key Features

✅ **Daily Rate Management** - Update rates for each metal type each day  
✅ **Automatic Price Calculation** - Weight × Rate per gram  
✅ **Rate Validation** - Can't create orders without rates set  
✅ **Historical Tracking** - See all rates by date  
✅ **Rate per Metal** - Different rates for Gold, Silver, etc.  
✅ **Live Preview** - Calculator shows price before adding to order  
✅ **Backward Compatible** - Keeps `quantity` field for future use  

## Example Scenarios

### Scenario 1: Gold Ring Sale
- Product: "Gold Ring 22K" (metal_type = "Gold", weight = 10g)
- Today's Gold rate: ₹5000 per gram
- Customer buys it as-is:
  - Weight: 10g
  - Rate: ₹5000/g
  - **Price: ₹50,000**

### Scenario 2: Custom Gold Jewelry
- Product: "Custom Gold Necklace" (metal_type = "Gold", weight = 25g)
- Today's Gold rate: ₹5500 per gram
- Customer ordered 30g custom:
  - Weight: 30g (override the product's 25g)
  - Rate: ₹5500/g
  - **Price: ₹165,000**

### Scenario 3: Silver Pendant
- Product: "Silver Pendant" (metal_type = "Silver", weight = 8g)
- Today's Silver rate: ₹600 per gram
- Customer orders it:
  - Weight: 8g
  - Rate: ₹600/g
  - **Price: ₹4,800**

## Important Notes

⚠️ **Rate Update Timing**: Make sure to set/update rates before creating orders  
⚠️ **No Duplicate Rates**: System prevents duplicate metal type + date combinations  
⚠️ **Rate History**: All historical rates are preserved for reference  
⚠️ **Backward Compatibility**: `quantity` field still exists but is set to 1 for weight-based orders  

## Database Schema

### metal_rates Table
```
id               - Primary key
metal_type       - Gold, Silver, Platinum, etc.
rate_per_gram    - Price in rupees
rate_date        - Date (YYYY-MM-DD)
created_at       - Timestamp
UNIQUE(metal_type, rate_date) - Prevent duplicates
```

### order_items Table (Updated)
```
id                    - Primary key
order_id              - Foreign key to orders
product_id            - Foreign key to products
quantity              - Set to 1 for weight-based orders
weight_in_grams       - Weight sold (in grams)
rate_per_gram         - Rate used at time of sale
price                 - Total price (weight × rate)
```

## Troubleshooting

**Q: "No rate set for today" error when creating orders**  
A: Go to Metal Rates → Add New Rate, set today's rates for all metals you sell

**Q: Why is the weight field pre-filled?**  
A: It uses the product's weight by default. You can change it if the customer wants a different amount

**Q: Can I edit a rate after creating an order?**  
A: Yes, but it won't affect past orders. Each order saves the rate used at time of creation

**Q: How do I know which rates apply to today's orders?**  
A: The metal rates page highlights today's rates in a special section

---

**Your jewelry shop app is now ready for weight-based pricing! 💎**
