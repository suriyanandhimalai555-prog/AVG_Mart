-- Seller profile edits wait here until an admin approves them.
CREATE TABLE IF NOT EXISTS seller_profile_requests (
  id           SERIAL PRIMARY KEY,
  seller_id    INTEGER NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  changes      JSONB   NOT NULL,                 -- the new values the seller asked for
  previous     JSONB   NOT NULL DEFAULT '{}',    -- the values at the time of the request (for the admin's side-by-side view)
  status       VARCHAR(20) NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note   TEXT,
  reviewed_by  INTEGER,
  reviewed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- a seller can only have ONE pending request; sending a new one replaces it
CREATE UNIQUE INDEX IF NOT EXISTS uniq_pending_profile_request
  ON seller_profile_requests (seller_id) WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_profile_requests_status
  ON seller_profile_requests (status, created_at DESC);
