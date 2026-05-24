/**
 * Database Module - Promisified SQLite3
 * 
 * This module wraps SQLite3 callbacks with Promises for cleaner async/await syntax.
 * Benefits:
 * - Better error handling with try/catch
 * - Cleaner code without callback nesting
 * - Easier to maintain and debug
 * 
 * Usage:
 * const { run, get, all } = require('./database');
 * const result = await run('INSERT INTO users...', [params]);
 * const row = await get('SELECT * FROM users WHERE id=?', [id]);
 * const rows = await all('SELECT * FROM users');
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'database.db');

// Create database instance with error handling
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ DB Connection Failed:', err.message);
    process.exit(1); // Exit on connection failure
  } else {
    console.log('✅ SQLite Connected');
  }
});

// Enable foreign keys for referential integrity (important for data consistency)
db.run('PRAGMA foreign_keys = ON', (err) => {
  if (err) console.error('Failed to enable foreign keys:', err);
});

// Set journal mode to WAL for better concurrent access
db.run('PRAGMA journal_mode = WAL', (err) => {
  if (err) console.error('Failed to set WAL mode:', err);
  else console.log('✅ WAL mode enabled for better concurrency');
});

/**
 * Promisified database.run() - For INSERT, UPDATE, DELETE
 * Returns: { id: lastID, changes: changesCount }
 */
const run = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) {
        console.error('❌ DB Run Error:', { sql, params, error: err.message });
        reject(err);
      } else {
        resolve({ 
          id: this.lastID,        // For INSERT - the newly created row ID
          changes: this.changes   // Number of rows affected
        });
      }
    });
  });
};

/**
 * Promisified database.get() - For SELECT with single row
 * Returns: Single row object or undefined if not found
 */
const get = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        console.error('❌ DB Get Error:', { sql, params, error: err.message });
        reject(err);
      } else {
        resolve(row); // Will be undefined if no row found
      }
    });
  });
};

/**
 * Promisified database.all() - For SELECT with multiple rows
 * Returns: Array of row objects (empty array if no rows found)
 */
const all = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        console.error('❌ DB All Error:', { sql, params, error: err.message });
        reject(err);
      } else {
        resolve(rows || []); // Always return array
      }
    });
  });
};

/**
 * Transaction support - OPTIONAL (for advanced use)
 * Usage:
 * try {
 *   await transaction(async () => {
 *     await run('INSERT INTO orders...', [...]);
 *     await run('INSERT INTO order_items...', [...]);
 *   });
 * } catch (err) { rollback automatic }
 */
const transaction = async (callback) => {
  try {
    await run('BEGIN TRANSACTION');
    await callback();
    await run('COMMIT');
  } catch (error) {
    await run('ROLLBACK');
    throw error;
  }
};

module.exports = {
  db,
  run,
  get,
  all,
  transaction
};
