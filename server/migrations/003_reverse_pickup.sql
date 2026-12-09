-- Run once, after 002_cancel_return_refund.sql.
-- Reverse pickup: customer address -> seller address, one package per seller.

ALTER TABLE order_returns ADD COLUMN IF NOT EXISTS picked_up_at         TIMESTAMP;
ALTER TABLE order_returns ADD COLUMN IF NOT EXISTS reverse_delivered_at TIMESTAMP;  -- item reached the seller

CREATE TABLE IF NOT EXISTS return_shipments (
  id                  SERIAL PRIMARY KEY,
  return_id           INTEGER NOT NULL,
  seller_key          TEXT    NOT NULL,          -- seller id, or 'DEFAULT' for AVG Mart's own stock
  seller_id           TEXT,
  items               JSONB   NOT NULL,          -- [{product_id,name,price,quantity}] in THIS package
  pickup              JSONB   NOT NULL,          -- customer address snapshot (where the courier collects)
  drop_to             JSONB   NOT NULL,          -- seller address snapshot (where it is delivered)
  order_number        TEXT,
  tracking_id         TEXT,
  booking_status      TEXT NOT NULL DEFAULT 'pending',
                      -- pending | booking | booked | failed | manual_needed | cancelled
  tracking_source     TEXT,                      -- api | manual
  courier_status      TEXT,                      -- raw text from Shypfy
  picked_at           TIMESTAMP,                 -- courier collected it from the customer
  delivered_at        TIMESTAMP,                 -- reached the seller
  seller_confirmed_at TIMESTAMP,                 -- seller (or admin) confirmed receipt
  seller_note         TEXT,
  confirmed_by        TEXT,                      -- seller | admin | courier
  error               TEXT,
  status_checked_at   TIMESTAMP,
  created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (return_id, seller_key)
);
CREATE INDEX IF NOT EXISTS idx_return_shipments_seller ON return_shipments (seller_id);
