import { Pool, type QueryResult, type QueryResultRow } from "pg";

declare global {
  var __contentflowPgPool: Pool | undefined;
  var __userWorkflowsEnsured: boolean | undefined;
}

function getPool(): Pool {
  if (!globalThis.__contentflowPgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL environment variable is not set");
    }
    globalThis.__contentflowPgPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return globalThis.__contentflowPgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

export function getDbPool(): Pool {
  return getPool();
}

export async function ensureUserWorkflowsTable(): Promise<void> {
  if (globalThis.__userWorkflowsEnsured) return;
  await query(`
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
  `);
  globalThis.__userWorkflowsEnsured = true;
}
