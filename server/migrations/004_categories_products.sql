-- Run once. One category name can exist only once (case-insensitive).
-- If your table already has duplicates the index is skipped with a NOTICE:
-- merge the duplicates, then run this file again.
DO $$
BEGIN
  CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_name ON categories (lower(name));
EXCEPTION WHEN unique_violation THEN
  RAISE NOTICE 'Duplicate category names exist - merge them, then re-run this migration.';
END $$;

CREATE INDEX IF NOT EXISTS idx_products_category ON products (lower(category));
