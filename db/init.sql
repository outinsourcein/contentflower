-- ContentFlow PostgreSQL Schema (Self-Hosted Docker Postgres)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  stripe_customer_id text UNIQUE,
  stripe_subscription_id text,
  plan_status text NOT NULL DEFAULT 'trialing'
    CHECK (plan_status IN ('trialing','active','past_due','canceled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workspace_members (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner','member')),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS brand_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  client_id uuid,
  brand_name text NOT NULL DEFAULT '',
  tone_of_voice text NOT NULL DEFAULT '',
  target_audience text NOT NULL DEFAULT '',
  forbidden_words text[] NOT NULL DEFAULT '{}',
  linkedin_guidelines text NOT NULL DEFAULT '',
  x_guidelines text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS brand_configs_ws_client_uq
  ON brand_configs (workspace_id, COALESCE(client_id, '00000000-0000-0000-0000-000000000000'::uuid));

CREATE TABLE IF NOT EXISTS social_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  client_id uuid,
  platform text NOT NULL CHECK (platform IN ('linkedin','x')),
  platform_user_id text NOT NULL,
  account_name text,
  access_token text NOT NULL,
  refresh_token text,
  token_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, platform, platform_user_id)
);

CREATE TABLE IF NOT EXISTS posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  client_id uuid,
  source_idea text NOT NULL,
  status text NOT NULL DEFAULT 'generating'
    CHECK (status IN ('generating','ready','failed')),
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS post_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  social_account_id uuid REFERENCES social_accounts(id) ON DELETE SET NULL,
  platform text NOT NULL CHECK (platform IN ('linkedin','x')),
  content text NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','scheduled','processing','published','failed')),
  scheduled_at timestamptz,
  published_at timestamptz,
  external_post_id text,
  error_message text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS post_variants_due_idx
  ON post_variants (scheduled_at) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS post_variants_post_idx
  ON post_variants (post_id);
CREATE INDEX IF NOT EXISTS posts_ws_idx
  ON posts (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id text NOT NULL DEFAULT 'content-creator',
  flow_id text NOT NULL DEFAULT 'omni-publisher',
  platforms text[] NOT NULL DEFAULT '{}',
  brand_tone text NOT NULL DEFAULT '',
  schedule_cron text NOT NULL DEFAULT '0 18 * * *',
  mode text NOT NULL DEFAULT 'compiled_preview',
  n8n_workflow_id text,
  user_execution_webhook text,
  credential_ids jsonb NOT NULL DEFAULT '{}'::jsonb,
  workflow_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS user_workflows_ws_idx
  ON user_workflows (workspace_id, updated_at DESC);

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS brand_configs_updated ON brand_configs;
CREATE TRIGGER brand_configs_updated BEFORE UPDATE ON brand_configs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS post_variants_updated ON post_variants;
CREATE TRIGGER post_variants_updated BEFORE UPDATE ON post_variants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS user_workflows_updated ON user_workflows;
CREATE TRIGGER user_workflows_updated BEFORE UPDATE ON user_workflows
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE FUNCTION claim_due_variants(batch_limit int DEFAULT 10)
RETURNS TABLE (
  variant_id uuid, post_id uuid, workspace_id uuid, platform text, content text,
  social_account_id uuid, platform_user_id text, access_token text,
  refresh_token text, token_expires_at timestamptz
)
LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  WITH due AS (
    SELECT v.id FROM post_variants v
    WHERE v.status = 'scheduled' AND v.scheduled_at <= now()
    ORDER BY v.scheduled_at
    LIMIT batch_limit
    FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE post_variants v SET status = 'processing'
    FROM due WHERE v.id = due.id
    RETURNING v.*
  )
  SELECT c.id, c.post_id, c.workspace_id, c.platform, c.content,
         c.social_account_id, s.platform_user_id, s.access_token,
         s.refresh_token, s.token_expires_at
  FROM claimed c LEFT JOIN social_accounts s ON s.id = c.social_account_id;
END $$;
