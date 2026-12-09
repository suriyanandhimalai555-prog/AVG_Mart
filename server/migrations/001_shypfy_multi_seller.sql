-- Run once against your PostgreSQL database.

-- 1) Exact Shypfy "location name" for each seller (Shypfy -> Settings -> Addresses).
ALTER TABLE sellers ADD COLUMN IF NOT EXISTS shypfy_pickup_alias VARCHAR(255);
ALTER TABLE sellers ADD COLUMN IF NOT EXISTS shypfy_return_alias VARCHAR(255);

-- 2) One row per Shypfy package. An order with products from 3 sellers = 3 rows.
CREATE TABLE IF NOT EXISTS order_shipments (
  id                    SERIAL PRIMARY KEY,
  order_id              TEXT NOT NULL,
  seller_id             TEXT,                       -- NULL = AVG Mart's own default warehouse
  shipment_order_number TEXT NOT NULL,              -- order_number sent to Shypfy
  pickup_alias          TEXT,
  tracking_id           TEXT,
  amount                NUMERIC(12,2),
  status                TEXT NOT NULL DEFAULT 'pending',
                        -- pending | created | failed | location_missing | cancelled
  error                 TEXT,
  created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (order_id, shipment_order_number)
);

CREATE INDEX IF NOT EXISTS idx_order_shipments_order ON order_shipments (order_id);

-- 3) Map your existing test sellers to the locations already in Shypfy.
--    REPLACE the text with the exact "Name" shown when you click Actions -> Edit
--    on that address in Shypfy (spelling, spaces and case must match).
-- UPDATE sellers SET shypfy_pickup_alias = 'EXACT NAME FROM SHYPFY' WHERE id = 18;
-- UPDATE sellers SET shypfy_pickup_alias = 'EXACT NAME FROM SHYPFY' WHERE id = 19;