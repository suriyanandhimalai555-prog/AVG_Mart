-- Run once (after 001_shypfy_multi_seller.sql).

-- ---------- orders ----------
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancel_reason TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_at  TIMESTAMP;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refund_status TEXT;   -- processed | processing | failed | manual_pending | manual_paid

-- ---------- live courier state per package ----------
ALTER TABLE order_shipments ADD COLUMN IF NOT EXISTS courier_status    TEXT;
ALTER TABLE order_shipments ADD COLUMN IF NOT EXISTS picked_at         TIMESTAMP;
ALTER TABLE order_shipments ADD COLUMN IF NOT EXISTS delivered_at      TIMESTAMP;
ALTER TABLE order_shipments ADD COLUMN IF NOT EXISTS status_checked_at TIMESTAMP;

-- ---------- return requests ----------
CREATE TABLE IF NOT EXISTS order_returns (
  id            SERIAL PRIMARY KEY,
  order_id      TEXT NOT NULL,
  user_id       TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'requested',
                -- requested | approved | rejected | picked_up | received
                -- | refund_pending (COD, waiting for manual UPI payout)
                -- | refunded | refund_failed | cancelled (by customer)
  reason        TEXT NOT NULL,
  comment       TEXT,
  images        JSONB NOT NULL DEFAULT '[]',
  items         JSONB NOT NULL,                  -- [{product_id,name,image,price,quantity}]
  refund_amount NUMERIC(12,2) NOT NULL,
  refund_method TEXT NOT NULL,                   -- original (Razorpay) | manual (COD -> UPI)
  payout_upi    TEXT,
  admin_note    TEXT,
  restocked     BOOLEAN DEFAULT FALSE,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  received_at   TIMESTAMP,
  refunded_at   TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_order_returns_order  ON order_returns (order_id);
CREATE INDEX IF NOT EXISTS idx_order_returns_status ON order_returns (status);

-- ---------- every refund (cancellation or return) = one row = money audit trail ----------
CREATE TABLE IF NOT EXISTS order_refunds (
  id                  SERIAL PRIMARY KEY,
  order_id            TEXT NOT NULL,
  return_id           INTEGER,                   -- NULL for cancellations
  kind                TEXT NOT NULL,             -- cancellation | return
  amount              NUMERIC(12,2) NOT NULL,
  method              TEXT NOT NULL,             -- razorpay | manual
  status              TEXT NOT NULL DEFAULT 'pending',
                      -- pending | processing | processed | failed | manual_pending | manual_paid
  razorpay_payment_id TEXT,
  razorpay_refund_id  TEXT,
  payout_upi          TEXT,
  reference           TEXT,                      -- UTR / txn id for manual payouts
  error               TEXT,
  created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- a return or a cancellation can only ever be refunded once
CREATE UNIQUE INDEX IF NOT EXISTS uq_refund_per_return       ON order_refunds (return_id) WHERE return_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_refund_per_cancellation ON order_refunds (order_id)  WHERE kind = 'cancellation';
