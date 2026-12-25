-- The plan limit that switched a repository off, or NULL when no plan did. It
-- comes back once the person's limit is higher than this. One the person
-- switched off themselves stays NULL, so an upgrade never turns it on.
ALTER TABLE github_account_repositories
  ADD COLUMN plan_paused_limit INTEGER CHECK (plan_paused_limit >= 0);
