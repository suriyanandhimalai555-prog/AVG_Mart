// Run from the server folder:  node scripts/checkSubCategory.js
// Tells you in 5 seconds whether the database and the product files support sub categories.
import fs from 'fs';
import { pool } from '../config/db.js';

const has = (file, text) => {
  try { return fs.readFileSync(new URL(file, import.meta.url), 'utf8').includes(text); } catch { return false; }
};
const col = async (table, column) =>
  (await pool.query('SELECT 1 FROM information_schema.columns WHERE table_name = $1 AND column_name = $2', [table, column])).rowCount > 0;
const yn = (b) => (b ? 'OK     ' : 'MISSING');

try {
  console.log('--- database ---');
  console.log(yn(await col('categories', 'parent_id')), 'categories.parent_id');
  console.log(yn(await col('categories', 'slug')), 'categories.slug');
  console.log(yn(await col('products', 'sub_category')), 'products.sub_category   (run migrations/006_main_sub_categories.sql if MISSING)');

  console.log('--- server files (is the NEW code in place?) ---');
  console.log(yn(has('../models/productModel.js', 'sub_category')), 'models/productModel.js saves sub_category');
  console.log(yn(has('../controllers/productController.js', 'subCategory')), 'controllers/productController.js reads subCategory');
  console.log(yn(has('../controllers/productController.js', 'shapeProduct')), 'controllers/productController.js returns subCategory');
  console.log(yn(has('../services/categoryIndex.js', 'decorateProduct')), 'services/categoryIndex.js exists');

  if (await col('products', 'sub_category')) {
    console.log('--- latest 8 products ---');
    const { rows } = await pool.query('SELECT id, name, category, sub_category FROM products ORDER BY id DESC LIMIT 8');
    console.table(rows);
    console.log('--- sub categories ---');
    const subs = await pool.query('SELECT s.id, s.name AS sub, m.name AS main FROM categories s JOIN categories m ON m.id = s.parent_id ORDER BY s.id');
    console.table(subs.rows);
  }
} catch (e) {
  console.error('Check failed:', e.message);
} finally {
  await pool.end();
}
