import { PutObjectCommand } from '@aws-sdk/client-s3';
import { s3Client, BUCKET_NAME } from '../config/s3.js';
import { pool } from '../config/db.js';
import crypto from 'crypto';
import { STANDARD_CATEGORIES, placeholderImage } from '../services/categoryPresets.js';
import { slugify, loadCategoryIndex, resolveCategoryKey } from '../services/categoryIndex.js';

/* ---------------- helpers ---------------- */
const META_TAGS = new Set(['color', 'size']); // UI-only switches, never stored

export const parseAttributes = (attributes) => {
  let list = [];
  if (Array.isArray(attributes)) list = attributes;
  else if (typeof attributes === 'string' && attributes.trim()) {
    try {
      const j = JSON.parse(attributes);
      list = Array.isArray(j) ? j : [];
    } catch {
      list = attributes.split(',');
    }
  }
  const seen = new Set();
  const out = [];
  for (const a of list) {
    const v = String(a ?? '').trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!v || META_TAGS.has(v.toLowerCase())) continue;
    const k = v.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out.slice(0, 80);
};

const cleanName = (n) => String(n ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
const validName = (n) => n.length >= 2 && n.length <= 60;
const isBlank = (v) => v === undefined || v === null || ['', 'null', 'undefined'].includes(String(v).trim());
const fail = (res, status, message) => res.status(status).json({ success: false, message });

const uploadCategoryImage = async (file) => {
  const token = crypto.randomBytes(16).toString('hex');
  const key = `categories/${token}-${file.originalname.replace(/\s+/g, '-')}`;
  await s3Client.send(
    new PutObjectCommand({ Bucket: BUCKET_NAME, Key: key, Body: file.buffer, ContentType: file.mimetype })
  );
  return `https://${BUCKET_NAME}.s3.amazonaws.com/${key}`;
};

// next free slug among the SAME parent ("shirts", "shirts-2", ...)
const freeSlug = async (db, name, parentId, ignoreId = null) => {
  const base = slugify(name);
  let slug = base;
  for (let i = 2; i < 200; i += 1) {
    const { rows } = await db.query(
      `SELECT 1 FROM categories
        WHERE slug = $1 AND COALESCE(parent_id::text, '') = COALESCE($2::text, '')
          AND ($3::text IS NULL OR id::text <> $3::text) LIMIT 1`,
      [slug, parentId ?? null, ignoreId === null ? null : String(ignoreId)]
    );
    if (!rows.length) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
};

// Units bought (cancelled orders ignored). A main category counts everything sold inside it (its own
// products + its sub categories); a sub category counts only its own. Used to show best sellers first.
const SOLD_SQL = `
  (SELECT COALESCE(SUM(oi.quantity), 0)
     FROM order_items oi
     JOIN orders   o ON o.id::text = oi.order_id::text
     JOIN products x ON x.id::text = oi.product_id::text
    WHERE lower(o.status) NOT LIKE '%cancel%'
      AND lower(x.category) = lower(CASE WHEN c.parent_id IS NULL THEN c.name ELSE p.name END)
      AND (c.parent_id IS NULL OR lower(x.sub_category) = lower(c.name)))::int AS sales_count`;

// best sellers first, then categories with more products, then A-Z
const byPopularity = (a, b) =>
  Number(b.sales_count || 0) - Number(a.sales_count || 0) ||
  Number(b.product_count || 0) - Number(a.product_count || 0) ||
  String(a.name).localeCompare(String(b.name));

// every category row + its parent + product counts.
//   main -> product_count = ALL products in it (own + its sub categories), direct_count = products sitting directly in it
//   sub  -> product_count = products in that sub category
const listSql = (approvedOnly) => `
  SELECT c.*,
         p.name AS parent_name,
         p.slug AS parent_slug,
         CASE WHEN c.parent_id IS NULL THEN c.slug ELSE p.slug || '/' || c.slug END AS path,
         (SELECT COUNT(*) FROM categories k WHERE k.parent_id = c.id)::int AS sub_count,
         CASE WHEN c.parent_id IS NULL THEN
           (SELECT COUNT(*) FROM products x WHERE lower(x.category) = lower(c.name) ${approvedOnly ? 'AND x.is_approved = true' : ''})
         ELSE
           (SELECT COUNT(*) FROM products x WHERE lower(x.category) = lower(p.name) AND lower(x.sub_category) = lower(c.name) ${approvedOnly ? 'AND x.is_approved = true' : ''})
         END::int AS product_count,
         CASE WHEN c.parent_id IS NULL THEN
           (SELECT COUNT(*) FROM products x WHERE lower(x.category) = lower(c.name) AND COALESCE(x.sub_category, '') = '' ${approvedOnly ? 'AND x.is_approved = true' : ''})
         ELSE NULL END::int AS direct_count,
         ${SOLD_SQL}
    FROM categories c
    LEFT JOIN categories p ON p.id = c.parent_id
`;

const buildTree = (rows) => {
  const mains = rows.filter((r) => r.parent_id === null || r.parent_id === undefined);
  return mains
    .sort(byPopularity)
    .map((m) => ({
      ...m,
      subCategories: rows
        .filter((r) => String(r.parent_id) === String(m.id))
        .sort(byPopularity),
    }));
};

/* ---------------- handlers ---------------- */
// GET /api/categories            -> flat list: mains and subs together (parent_id tells them apart)
// GET /api/categories?parentId=5 -> only the sub categories of main 5
// GET /api/categories?type=main  -> only main categories
// GET /api/categories?sort=popular -> best sellers first (default is A-Z; the admin page uses A-Z)
export const getAllCategories = async (req, res) => {
  try {
    const where = [];
    const params = [];
    if (req.query.parentId) { params.push(String(req.query.parentId)); where.push(`c.parent_id::text = $${params.length}`); }
    else if (req.query.type === 'main') where.push('c.parent_id IS NULL');
    else if (req.query.type === 'sub') where.push('c.parent_id IS NOT NULL');
    const order = req.query.sort === 'popular' ? 'sales_count DESC, product_count DESC, c.name ASC' : 'c.name ASC';
    const sql = `${listSql(req.query.approved === 'true')} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${order}`;
    const { rows } = await pool.query(sql, params);
    return res.status(200).json(rows);
  } catch (error) {
    console.error('getAllCategories:', error);
    return fail(res, 500, 'Failed to fetch categories');
  }
};

// GET /api/categories/tree  -> [{ ...main, subCategories: [...] }]   (add ?approved=true for storefront counts)
export const getCategoryTree = async (req, res) => {
  try {
    const { rows } = await pool.query(`${listSql(req.query.approved === 'true')} ORDER BY c.name ASC`);
    return res.status(200).json(buildTree(rows));
  } catch (error) {
    console.error('getCategoryTree:', error);
    return fail(res, 500, 'Failed to fetch categories');
  }
};

// GET /api/categories/path/:main        and        /api/categories/path/:main/:sub
// Looks a category up by its URL key.  Returns the category, its sub categories and a breadcrumb.
export const getCategoryByPath = async (req, res) => {
  try {
    const index = await loadCategoryIndex();
    const { main, sub, subMissing } = resolveCategoryKey(index, req.params.main, req.params.sub);
    if (!main || subMissing) return fail(res, 404, 'Category not found');
    const { rows } = await pool.query(`${listSql(req.query.approved === 'true')} ORDER BY c.name ASC`);
    const tree = buildTree(rows);
    const node = tree.find((m) => String(m.id) === String(main.id));
    const found = sub ? node.subCategories.find((s) => String(s.id) === String(sub.id)) : node;
    return res.status(200).json({
      success: true,
      category: found,
      isMain: !sub,
      subCategories: sub ? [] : node.subCategories,
      breadcrumb: sub
        ? [{ name: node.name, path: node.path }, { name: found.name, path: found.path }]
        : [{ name: node.name, path: node.path }],
    });
  } catch (error) {
    console.error('getCategoryByPath:', error);
    return fail(res, 500, 'Failed to fetch category');
  }
};

// POST /api/categories   body: name, attributes, [parentId]   (parentId empty = main category)
export const createCategory = async (req, res) => {
  const client = await pool.connect();
  try {
    const name = cleanName(req.body?.name);
    if (!validName(name)) return fail(res, 400, 'Category name must be 2-60 characters.');

    const parentId = isBlank(req.body?.parentId) ? null : String(req.body.parentId);
    let parent = null;
    if (parentId !== null) {
      const p = await client.query('SELECT id, name, parent_id FROM categories WHERE id::text = $1::text', [parentId]);
      parent = p.rows[0];
      if (!parent) return fail(res, 404, 'The main category you picked does not exist.');
      if (parent.parent_id !== null && parent.parent_id !== undefined) {
        return fail(res, 400, 'A sub category cannot have its own sub categories. Pick a main category.');
      }
    }

    const dup = await client.query(
      "SELECT 1 FROM categories WHERE lower(name) = $1 AND COALESCE(parent_id::text, '') = COALESCE($2::text, '') LIMIT 1",
      [name, parentId]
    );
    if (dup.rows.length) {
      return fail(res, 409, parent ? `"${name}" already exists inside ${parent.name}.` : `Category "${name}" already exists.`);
    }

    const imageUrl = req.file ? await uploadCategoryImage(req.file) : placeholderImage();
    const slug = await freeSlug(client, name, parentId);
    const { rows } = await client.query(
      'INSERT INTO categories (name, image_url, attributes, parent_id, slug) VALUES ($1, $2, $3, $4, $5) RETURNING *;',
      [name, imageUrl, parseAttributes(req.body?.attributes), parentId, slug]
    );
    return res.status(201).json({
      success: true,
      message: parent ? `Sub category added under ${parent.name}` : 'Category created successfully',
      category: rows[0],
    });
  } catch (error) {
    console.error('createCategory:', error);
    if (error.code === '23505') return fail(res, 409, 'That category already exists.');
    return fail(res, 500, 'Internal Server Error');
  } finally {
    client.release();
  }
};

// PUT /api/categories/:id   body: name, attributes, imageUrl   (a category cannot be moved to another parent)
export const updateCategory = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const name = cleanName(req.body?.name);
    if (!validName(name)) return fail(res, 400, 'Category name must be 2-60 characters.');

    await client.query('BEGIN');
    const cur = await client.query('SELECT * FROM categories WHERE id::text = $1::text FOR UPDATE', [String(id)]);
    if (!cur.rows.length) {
      await client.query('ROLLBACK');
      return fail(res, 404, 'Category not found');
    }
    const old = cur.rows[0];
    const parentId = old.parent_id ?? null;
    let parent = null;
    if (parentId !== null) {
      parent = (await client.query('SELECT id, name FROM categories WHERE id::text = $1::text', [String(parentId)])).rows[0];
    }

    const dup = await client.query(
      "SELECT 1 FROM categories WHERE lower(name) = $1 AND COALESCE(parent_id::text, '') = COALESCE($2::text, '') AND id::text <> $3::text LIMIT 1",
      [name, parentId === null ? null : String(parentId), String(id)]
    );
    if (dup.rows.length) {
      await client.query('ROLLBACK');
      return fail(res, 409, parent ? `"${name}" already exists inside ${parent.name}.` : `Category "${name}" already exists.`);
    }

    let imageUrl = old.image_url;
    if (req.file) imageUrl = await uploadCategoryImage(req.file);
    else if (req.body?.imageUrl && !['null', 'undefined', ''].includes(String(req.body.imageUrl))) {
      imageUrl = String(req.body.imageUrl);
    }

    const renamed = cleanName(old.name) !== name;
    const slug = renamed ? await freeSlug(client, name, parentId === null ? null : String(parentId), old.id) : old.slug;
    const attrs = req.body?.attributes === undefined ? old.attributes : parseAttributes(req.body.attributes);
    const { rows } = await client.query(
      'UPDATE categories SET name = $1, image_url = $2, attributes = $3, slug = $4 WHERE id::text = $5::text RETURNING *;',
      [name, imageUrl, attrs, slug, String(id)]
    );

    // products store the category / sub category NAME, so a rename must follow through
    let moved = 0;
    if (renamed) {
      if (parent) {
        const r = await client.query(
          'UPDATE products SET sub_category = $1 WHERE lower(category) = $2 AND lower(sub_category) = $3',
          [name, cleanName(parent.name), cleanName(old.name)]
        );
        moved = r.rowCount || 0;
      } else {
        const r = await client.query('UPDATE products SET category = $1 WHERE lower(category) = $2', [name, cleanName(old.name)]);
        moved = r.rowCount || 0;
      }
    }
    await client.query('COMMIT');
    return res.status(200).json({
      success: true,
      message: moved ? `Category updated. ${moved} product(s) moved to the new name.` : 'Category updated successfully',
      category: rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('updateCategory:', error);
    return fail(res, 500, 'Failed to update category');
  } finally {
    client.release();
  }
};

export const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const cur = await pool.query(
      `SELECT c.id, c.name, c.parent_id, p.name AS parent_name
         FROM categories c LEFT JOIN categories p ON p.id = c.parent_id
        WHERE c.id::text = $1::text`,
      [String(id)]
    );
    if (!cur.rows.length) return fail(res, 404, 'Category not found');
    const c = cur.rows[0];

    const subs = await pool.query('SELECT COUNT(*)::int AS n FROM categories WHERE parent_id::text = $1::text', [String(id)]);
    if (subs.rows[0].n > 0) {
      return fail(res, 409, `"${c.name}" still has ${subs.rows[0].n} sub categor${subs.rows[0].n === 1 ? 'y' : 'ies'}. Delete those first.`);
    }

    const used = c.parent_id !== null && c.parent_id !== undefined
      ? await pool.query('SELECT COUNT(*)::int AS n FROM products WHERE lower(category) = $1 AND lower(sub_category) = $2', [cleanName(c.parent_name), cleanName(c.name)])
      : await pool.query('SELECT COUNT(*)::int AS n FROM products WHERE lower(category) = $1', [cleanName(c.name)]);
    if (used.rows[0].n > 0) {
      return fail(res, 409, `${used.rows[0].n} product(s) still use "${c.name}". Move or delete them first.`);
    }
    await pool.query('DELETE FROM categories WHERE id::text = $1::text', [String(id)]);
    return res.status(200).json({ success: true, message: 'Category deleted successfully' });
  } catch (error) {
    console.error('deleteCategory:', error);
    return fail(res, 500, 'Failed to delete category');
  }
};

// POST /api/categories/seed-standard  -> adds the standard main categories that are missing
export const seedStandardCategories = async (req, res) => {
  try {
    const have = await pool.query('SELECT lower(name) AS n FROM categories WHERE parent_id IS NULL');
    const existing = new Set(have.rows.map((r) => r.n));
    let created = 0;
    for (const c of STANDARD_CATEGORIES) {
      if (existing.has(c.name)) continue;
      const slug = await freeSlug(pool, c.name, null);
      await pool.query('INSERT INTO categories (name, image_url, attributes, slug) VALUES ($1, $2, $3, $4)', [
        c.name,
        placeholderImage(c),
        parseAttributes(c.attributes),
        slug,
      ]);
      created += 1;
    }
    return res.status(200).json({
      success: true,
      created,
      skipped: STANDARD_CATEGORIES.length - created,
      message: created ? `${created} categories added.` : 'All standard categories already exist.',
    });
  } catch (error) {
    console.error('seedStandardCategories:', error);
    return fail(res, 500, 'Failed to import categories');
  }
};