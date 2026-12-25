-- Same meaning as github_account_repositories.plan_paused_limit: the plan limit
-- that paused this website, or NULL when no plan did.
ALTER TABLE support_sites
  ADD COLUMN plan_paused_limit INTEGER CHECK (plan_paused_limit >= 0);
