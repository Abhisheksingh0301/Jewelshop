const db = require('./db/database');

db.serialize(() => {
  console.log('Checking orders...');
  db.all('SELECT id, customer_id, total_amount, order_date FROM orders', [], (err, orders) => {
    if (err) {
      console.error('Error fetching orders:', err);
      return;
    }
    console.log('Orders found:', orders.length);
    orders.forEach(order => {
      console.log(`Order ${order.id}: customer=${order.customer_id}, total=${order.total_amount}, date=${order.order_date}`);
    });

    console.log('\nChecking order_items...');
    db.all('SELECT order_id, product_id, quantity, price FROM order_items', [], (err, items) => {
      if (err) {
        console.error('Error fetching order items:', err);
        return;
      }
      console.log('Order items found:', items.length);
      items.forEach(item => {
        console.log(`Item: order=${item.order_id}, product=${item.product_id}, qty=${item.quantity}, price=${item.price}`);
      });

      db.close();
    });
  });
});