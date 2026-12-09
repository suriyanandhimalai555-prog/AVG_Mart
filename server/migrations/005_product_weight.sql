-- Run once, BEFORE deploying the new code (checkout reads this column).
-- Weight of ONE unit of the product including its packing, in grams.
-- NULL = not set -> shipping falls back to SHYPFY_DEFAULT_WEIGHT_GRAMS (500 g by default).
ALTER TABLE products ADD COLUMN IF NOT EXISTS weight_grams INTEGER;
