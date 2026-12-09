-- Main category -> optional sub category.  Run once (safe to run again).
--   * categories.parent_id  : NULL = main category, otherwise the id of its main category
--   * categories.slug       : the URL key.  main  -> "mens-fashion"
--                                            sub   -> "shirts"  (full path = "mens-fashion/shirts")
--   * products.sub_category : NULL = product sits directly in the main category

-- 1) parent_id, with the same column type as categories.id (works for integer or uuid ids)
DO $$
DECLARE t text;
BEGIN
  SELECT format_type(a.atttypid, a.atttypmod) INTO t
    FROM pg_attribute a WHERE a.attrelid = 'categories'::regclass AND a.attname = 'id';
  EXECUTE format('ALTER TABLE categories ADD COLUMN IF NOT EXISTS parent_id %s REFERENCES categories(id) ON DELETE RESTRICT', t);
END $$;

ALTER TABLE categories ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE products   ADD COLUMN IF NOT EXISTS sub_category TEXT;

-- 2) a name only has to be unique inside its own parent (two mains cannot share a name,
--    but two different mains may each have a sub category called "accessories")
DROP INDEX IF EXISTS uq_categories_name;
DO $$
DECLARE r record;
BEGIN
  -- any other single-column unique rule on name (constraint or plain index) would block sub categories
  FOR r IN
    SELECT con.conname FROM pg_constraint con
      JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = ANY (con.conkey)
     WHERE con.conrelid = 'categories'::regclass AND con.contype = 'u'
       AND array_length(con.conkey, 1) = 1 AND a.attname = 'name'
  LOOP
    EXECUTE format('ALTER TABLE categories DROP CONSTRAINT %I', r.conname);
  END LOOP;
  FOR r IN
    SELECT i.indexrelid::regclass AS idx FROM pg_index i
      JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
     WHERE i.indrelid = 'categories'::regclass AND i.indisunique AND NOT i.indisprimary
       AND i.indnatts = 1 AND a.attname = 'name'
       AND NOT EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conindid = i.indexrelid)
  LOOP
    EXECUTE format('DROP INDEX %s', r.idx);
  END LOOP;
END $$;

-- 3) slugs for the categories that already exist (mirrors slugify() in services/categoryIndex.js)
UPDATE categories
   SET slug = trim(both '-' from regexp_replace(replace(replace(replace(lower(name), '&', ' and '), '''', ''), '’', ''), '[^a-z0-9]+', '-', 'g'))
 WHERE slug IS NULL OR slug = '';
UPDATE categories SET slug = 'category' WHERE slug = '';
-- two names that slugify the same ("men's" / "mens") get the id appended
UPDATE categories c SET slug = c.slug || '-' || c.id::text
 WHERE EXISTS (SELECT 1 FROM categories d
                WHERE d.id <> c.id AND d.slug = c.slug
                  AND COALESCE(d.parent_id::text, '') = COALESCE(c.parent_id::text, '')
                  AND d.id::text < c.id::text);

CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_parent_name ON categories (COALESCE(parent_id::text, ''), lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_parent_slug ON categories (COALESCE(parent_id::text, ''), slug);
CREATE INDEX        IF NOT EXISTS idx_categories_parent      ON categories (parent_id);
CREATE INDEX        IF NOT EXISTS idx_products_subcategory   ON products (lower(category), lower(sub_category));
