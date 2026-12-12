-- Website UAT: Mokara stores flows and shows results. Agents run the flows
-- through the mokara-uat skill and report back over MCP; Mokara never starts a run.
BEGIN;

-- Existing grants remain unchanged; the new UAT scope requires explicit consent.
ALTER TABLE mcp_connections DROP CONSTRAINT mcp_connections_scopes_check;
ALTER TABLE mcp_connections ADD CONSTRAINT mcp_connections_scopes_check CHECK
 (cardinality(scopes) BETWEEN 1 AND 9 AND scopes @> ARRAY['mokara:read'] AND
 scopes <@ ARRAY['mokara:read','mokara:write','mokara:delete','mokara:github','mokara:drive:read','mokara:drive:upload','mokara:agent:manage','mokara:agent:execute','mokara:uat']);
ALTER TABLE mcp_oauth_tokens DROP CONSTRAINT mcp_oauth_tokens_scopes_check;
ALTER TABLE mcp_oauth_tokens ADD CONSTRAINT mcp_oauth_tokens_scopes_check CHECK
 (cardinality(scopes) BETWEEN 1 AND 9 AND scopes @> ARRAY['mokara:read'] AND
 scopes <@ ARRAY['mokara:read','mokara:write','mokara:delete','mokara:github','mokara:drive:read','mokara:drive:upload','mokara:agent:manage','mokara:agent:execute','mokara:uat']);

CREATE TABLE uat_websites (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
 creator_id UUID REFERENCES users(id) ON DELETE SET NULL,
 name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
 base_url TEXT NOT NULL CHECK (char_length(base_url) <= 300 AND base_url ~ '^https?://[^/?#\s]+$'),
 environment TEXT NOT NULL DEFAULT 'production' CHECK (environment IN ('production','staging','preview','local')),
 created_at TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
 UNIQUE (team_id, base_url),
 UNIQUE (id, team_id)
);

CREATE TABLE uat_flows (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
 website_id UUID NOT NULL,
 creator_id UUID REFERENCES users(id) ON DELETE SET NULL,
 number INTEGER NOT NULL CHECK (number > 0),
 name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
 start_path TEXT NOT NULL DEFAULT '/' CHECK (char_length(start_path) <= 500 AND start_path ~ '^/'),
 github_repository_id UUID REFERENCES github_repositories(id) ON DELETE SET NULL,
 auto_file_issues BOOLEAN NOT NULL DEFAULT FALSE,
 open_issue_number INTEGER CHECK (open_issue_number IS NULL OR open_issue_number > 0),
 open_issue_url TEXT,
 created_at TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
 FOREIGN KEY (website_id, team_id) REFERENCES uat_websites(id, team_id) ON DELETE CASCADE,
 UNIQUE (team_id, number),
 UNIQUE (id, team_id),
 CHECK (NOT auto_file_issues OR github_repository_id IS NOT NULL),
 CHECK ((open_issue_number IS NULL) = (open_issue_url IS NULL))
);
CREATE INDEX uat_flows_website_id_idx ON uat_flows(website_id);

CREATE TABLE uat_flow_steps (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 flow_id UUID NOT NULL REFERENCES uat_flows(id) ON DELETE CASCADE,
 position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 50),
 action TEXT NOT NULL CHECK (char_length(action) BETWEEN 1 AND 500),
 expected TEXT NOT NULL DEFAULT '' CHECK (char_length(expected) <= 500),
 UNIQUE (flow_id, position)
);

-- A run keeps its own snapshot of the URL and steps, so editing a flow never
-- rewrites history.
CREATE TABLE uat_runs (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 team_id UUID NOT NULL,
 flow_id UUID NOT NULL,
 number INTEGER NOT NULL CHECK (number > 0),
 status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','passed','failed','blocked')),
 from_step INTEGER NOT NULL DEFAULT 1 CHECK (from_step BETWEEN 1 AND 50),
 agent TEXT NOT NULL CHECK (char_length(agent) BETWEEN 1 AND 60),
 user_id UUID REFERENCES users(id) ON DELETE SET NULL,
 connection_id UUID REFERENCES mcp_connections(id) ON DELETE SET NULL,
 start_url TEXT NOT NULL,
 steps JSONB NOT NULL,
 summary TEXT NOT NULL DEFAULT '' CHECK (char_length(summary) <= 2000),
 request_id UUID NOT NULL UNIQUE,
 started_at TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
 finished_at TIMESTAMPTZ(3),
 FOREIGN KEY (flow_id, team_id) REFERENCES uat_flows(id, team_id) ON DELETE CASCADE,
 UNIQUE (flow_id, number),
 CHECK ((status = 'running') = (finished_at IS NULL))
);
CREATE INDEX uat_runs_flow_id_number_idx ON uat_runs(flow_id, number DESC);

CREATE TABLE uat_step_results (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 run_id UUID NOT NULL REFERENCES uat_runs(id) ON DELETE CASCADE,
 team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
 position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 50),
 status TEXT NOT NULL CHECK (status IN ('passed','failed','blocked','skipped')),
 note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 2000),
 observed_url TEXT CHECK (observed_url IS NULL OR char_length(observed_url) <= 2000),
 screenshot_key TEXT UNIQUE,
 screenshot_type TEXT CHECK (screenshot_type IS NULL OR screenshot_type IN ('image/png','image/jpeg','image/webp')),
 screenshot_bytes INTEGER CHECK (screenshot_bytes IS NULL OR screenshot_bytes > 0),
 -- Outline Mokara draws over the screenshot, as fractions of its width and height.
 box JSONB CHECK (box IS NULL OR jsonb_typeof(box) = 'object'),
 -- Console and network lines the agent saw on this step.
 log JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(log) = 'array' AND jsonb_array_length(log) <= 40),
 issue_status TEXT CHECK (issue_status IS NULL OR issue_status IN ('filing','filed','commented','failed')),
 issue_number INTEGER CHECK (issue_number IS NULL OR issue_number > 0),
 issue_url TEXT,
 issue_error TEXT,
 request_id UUID NOT NULL,
 created_at TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
 UNIQUE (run_id, position),
 UNIQUE (run_id, request_id),
 CHECK ((screenshot_key IS NULL) = (screenshot_type IS NULL) AND (screenshot_key IS NULL) = (screenshot_bytes IS NULL))
);
CREATE INDEX uat_step_results_team_id_idx ON uat_step_results(team_id);

-- One row per agent connection and workspace: the latest browser check the
-- skill reported, shown in the connect-agent checklist.
CREATE TABLE uat_agent_checks (
 team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
 connection_id UUID NOT NULL REFERENCES mcp_connections(id) ON DELETE CASCADE,
 agent TEXT NOT NULL CHECK (char_length(agent) BETWEEN 1 AND 60),
 browser_tool TEXT NOT NULL DEFAULT '' CHECK (char_length(browser_tool) <= 80),
 ready BOOLEAN NOT NULL,
 detail TEXT NOT NULL DEFAULT '' CHECK (char_length(detail) <= 500),
 checked_at TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
 PRIMARY KEY (team_id, connection_id)
);

COMMIT;
