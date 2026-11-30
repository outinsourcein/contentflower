-- Content & Automation Platform MVP: core schema, RLS, signup trigger, atomic claim RPC
create extension if not exists "pgcrypto";

-- ============ Tables ============
create table workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  stripe_customer_id text unique,
  stripe_subscription_id text,
  plan_status text not null default 'trialing'
    check (plan_status in ('trialing','active','past_due','canceled')),
  created_at timestamptz not null default now()
);

create table workspace_members (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  primary key (workspace_id, user_id)
);

create table brand_configs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  client_id uuid, -- reserved for future multi-client support
  brand_name text not null default '',
  tone_of_voice text not null default '',
  target_audience text not null default '',
  forbidden_words text[] not null default '{}',
  linkedin_guidelines text not null default '',
  x_guidelines text not null default '',
  updated_at timestamptz not null default now()
);
create unique index brand_configs_ws_client_uq
  on brand_configs (workspace_id, coalesce(client_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table social_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  client_id uuid,
  platform text not null check (platform in ('linkedin','x')),
  platform_user_id text not null,
  account_name text,
  access_token text not null,
  refresh_token text,
  token_expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (workspace_id, platform, platform_user_id)
);

create table posts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  client_id uuid,
  source_idea text not null,
  status text not null default 'generating'
    check (status in ('generating','ready','failed')),
  error_message text,
  created_at timestamptz not null default now()
);

create table post_variants (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  social_account_id uuid references social_accounts(id) on delete set null,
  platform text not null check (platform in ('linkedin','x')),
  content text not null,
  status text not null default 'draft'
    check (status in ('draft','scheduled','processing','published','failed')),
  scheduled_at timestamptz,
  published_at timestamptz,
  external_post_id text,
  error_message text,
  updated_at timestamptz not null default now()
);
create index post_variants_due_idx on post_variants (scheduled_at) where status = 'scheduled';
create index post_variants_post_idx on post_variants (post_id);
create index posts_ws_idx on posts (workspace_id, created_at desc);

-- ============ updated_at trigger ============
create function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger brand_configs_updated before update on brand_configs
  for each row execute function set_updated_at();
create trigger post_variants_updated before update on post_variants
  for each row execute function set_updated_at();

-- ============ Membership helper ============
create function is_workspace_member(ws uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from workspace_members
                 where workspace_id = ws and user_id = auth.uid());
$$;

-- ============ Auto-workspace on signup ============
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare ws uuid;
begin
  insert into workspaces (owner_id, name)
    values (new.id, coalesce(split_part(new.email, '@', 1), 'My') || '''s workspace')
    returning id into ws;
  insert into workspace_members (workspace_id, user_id, role) values (ws, new.id, 'owner');
  insert into brand_configs (workspace_id) values (ws);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ============ RLS ============
alter table workspaces enable row level security;
alter table workspace_members enable row level security;
alter table brand_configs enable row level security;
alter table social_accounts enable row level security;
alter table posts enable row level security;
alter table post_variants enable row level security;

create policy ws_select on workspaces for select using (is_workspace_member(id));
create policy ws_update on workspaces for update using (owner_id = auth.uid());
-- Billing columns are written only by the service role (Stripe webhook).
revoke update on workspaces from authenticated;
grant update (name) on workspaces to authenticated;

create policy members_select on workspace_members for select using (is_workspace_member(workspace_id));

create policy brand_all on brand_configs for all
  using (is_workspace_member(workspace_id)) with check (is_workspace_member(workspace_id));

create policy social_select on social_accounts for select using (is_workspace_member(workspace_id));
create policy social_delete on social_accounts for delete using (is_workspace_member(workspace_id));
-- Tokens must never reach the browser: expose only safe columns; inserts/updates via service role.
revoke select, insert, update on social_accounts from authenticated;
grant select (id, workspace_id, client_id, platform, platform_user_id, account_name,
              token_expires_at, created_at) on social_accounts to authenticated;

create policy posts_all on posts for all
  using (is_workspace_member(workspace_id)) with check (is_workspace_member(workspace_id));

create policy variants_all on post_variants for all
  using (is_workspace_member(workspace_id)) with check (is_workspace_member(workspace_id));
-- Users may only edit content/scheduling; publish results are written by n8n (service role).
revoke update on post_variants from authenticated;
grant update (content, social_account_id, scheduled_at, status) on post_variants to authenticated;

-- ============ Realtime ============
alter publication supabase_realtime add table posts, post_variants;

-- ============ Atomic claim RPC (service role only) ============
create function claim_due_variants(batch_limit int default 10)
returns table (
  variant_id uuid, post_id uuid, workspace_id uuid, platform text, content text,
  social_account_id uuid, platform_user_id text, access_token text,
  refresh_token text, token_expires_at timestamptz
)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with due as (
    select v.id from post_variants v
    where v.status = 'scheduled' and v.scheduled_at <= now()
    order by v.scheduled_at
    limit batch_limit
    for update skip locked
  ), claimed as (
    update post_variants v set status = 'processing'
    from due where v.id = due.id
    returning v.*
  )
  select c.id, c.post_id, c.workspace_id, c.platform, c.content,
         c.social_account_id, s.platform_user_id, s.access_token,
         s.refresh_token, s.token_expires_at
  from claimed c left join social_accounts s on s.id = c.social_account_id;
end $$;
revoke all on function claim_due_variants(int) from public, anon, authenticated;
grant execute on function claim_due_variants(int) to service_role;
