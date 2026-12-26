-- How often the current subscription is billed, or NULL without one. Existing
-- customers get theirs on their next billing sync.
ALTER TABLE users
  ADD COLUMN billing_interval TEXT CHECK (billing_interval IN ('monthly', 'yearly'));
