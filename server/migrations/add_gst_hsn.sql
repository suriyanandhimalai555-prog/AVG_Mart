-- Run once on your database
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS gst_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS hsn_code    VARCHAR(8);



ALTER TABLE products    ADD COLUMN IF NOT EXISTS gst_percent NUMERIC(5,2) DEFAULT 0,
                        ADD COLUMN IF NOT EXISTS hsn_code VARCHAR(8);

ALTER TABLE order_items ADD COLUMN IF NOT EXISTS gst_percent NUMERIC(5,2) DEFAULT 0,
                        ADD COLUMN IF NOT EXISTS hsn_code VARCHAR(8);

ALTER TABLE orders      ADD COLUMN IF NOT EXISTS shipping_charge NUMERIC(10,2) DEFAULT 0;