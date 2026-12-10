-- Run once on your database
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS gst_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS hsn_code    VARCHAR(8);
