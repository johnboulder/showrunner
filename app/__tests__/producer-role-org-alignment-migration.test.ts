import fs from 'fs';
import path from 'path';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/20261208000000_producer_default_role_and_org_rls_alignment.sql'
);

describe('20261208000000_producer_default_role_and_org_rls_alignment.sql', () => {
  it('exists and avoids VARCHAR', () => {
    expect(fs.existsSync(MIGRATION_PATH)).toBe(true);
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    expect(sql).not.toMatch(/\bVARCHAR\b/i);
  });

  it('restores producer in user_roles and role_audit_log check constraints', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

    expect(sql).toMatch(/DROP\s+CONSTRAINT\s+IF\s+EXISTS\s+user_roles_role_check/i);
    expect(sql).toMatch(/ADD\s+CONSTRAINT\s+user_roles_role_check[\s\S]*?CHECK\s*\(\s*role\s+IN\s*\(\s*'admin'\s*,\s*'moderator'\s*,\s*'producer'\s*,\s*'performer'\s*\)\s*\)/i);

    expect(sql).toMatch(/DROP\s+CONSTRAINT\s+IF\s+EXISTS\s+user_roles_check/i);
    expect(sql).toMatch(/ADD\s+CONSTRAINT\s+user_roles_check[\s\S]*?CHECK\s*\(\s*assigned_by\s*!=\s*user_id\s+OR\s+role\s+IN\s*\(\s*'producer'\s*,\s*'performer'\s*\)\s*\)/i);

    expect(sql).toMatch(/DROP\s+CONSTRAINT\s+IF\s+EXISTS\s+role_audit_log_new_role_check/i);
    expect(sql).toMatch(/ADD\s+CONSTRAINT\s+role_audit_log_new_role_check[\s\S]*?CHECK\s*\(\s*new_role\s+IN\s*\(\s*'admin'\s*,\s*'moderator'\s*,\s*'producer'\s*,\s*'performer'\s*\)\s*\)\s+NOT\s+VALID/i);
  });

  it('updates assign_default_role() to create default org, producer-admin membership, and producer user_roles row', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.assign_default_role\(\)/i);
    expect(sql).toMatch(/INSERT\s+INTO\s+public\.organizations/i);
    expect(sql).toMatch(/INSERT\s+INTO\s+public\.organization_members[\s\S]*?'producer-admin'/i);
    expect(sql).toMatch(/INSERT\s+INTO\s+public\.user_roles[\s\S]*?'producer'/i);
  });

  it('backfills user_roles for active org members lacking an active user_roles row', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

    expect(sql).toMatch(/INSERT\s+INTO\s+public\.user_roles[\s\S]*?SELECT\s+DISTINCT\s+om\.user_id,\s*'producer'[\s\S]*?FROM\s+public\.organization_members\s+om[\s\S]*?LEFT\s+JOIN\s+public\.user_roles\s+ur/i);
  });

  it('updates get_admin_users() to fall back to producer instead of performer', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.get_admin_users\(\)/i);
    expect(sql).toMatch(/COALESCE\(\s*ur\.role\s*,\s*'producer'\s*\)::TEXT/i);
  });

  it('defines SECURITY DEFINER RPCs with search_path = public and grants EXECUTE to authenticated', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

    const expectedRpcs = [
      {
        name: 'public.admin_assign_user_role',
        signature: 'public\\.admin_assign_user_role\\(UUID,\\s*TEXT,\\s*TEXT\\)',
      },
      {
        name: 'public.get_org_members_with_users',
        signature: 'public\\.get_org_members_with_users\\(UUID\\)',
      },
      {
        name: 'public.accept_org_invitation',
        signature: 'public\\.accept_org_invitation\\(TEXT\\)',
      },
    ];

    for (const rpc of expectedRpcs) {
      expect(sql).toContain(rpc.name);
      expect(sql).toMatch(
        new RegExp(`GRANT\\s+EXECUTE\\s+ON\\s+FUNCTION\\s+${rpc.signature}\\s+TO\\s+authenticated`, 'i')
      );
    }

    expect(sql).toMatch(/SECURITY\s+DEFINER/i);
    expect(sql).toMatch(/SET\s+search_path\s*=\s*public/i);
  });

  it('makes every CREATE POLICY idempotent with a preceding DROP POLICY IF EXISTS', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    const createPolicyRegex = /CREATE\s+POLICY\s+"([^"]+)"\s+ON\s+(public\.[a-z_]+)/gi;
    const matches = [...sql.matchAll(createPolicyRegex)];
    expect(matches.length).toBeGreaterThan(0);

    for (const match of matches) {
      const policyName = match[1];
      const tableName = match[2];
      const dropPattern = new RegExp(
        `DROP\\s+POLICY\\s+IF\\s+EXISTS\\s+"${policyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s+ON\\s+${tableName.replace('.', '\\.')}`,
        'i'
      );
      expect(sql).toMatch(dropPattern);
    }
  });

  it('hardens organization_members and org_invitations RLS policies', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

    expect(sql).toMatch(/DROP\s+POLICY\s+IF\s+EXISTS\s+"Creator can insert initial membership"\s+ON\s+public\.organization_members/i);
    expect(sql).toMatch(/CREATE\s+POLICY\s+"Creator can insert initial membership"\s+ON\s+public\.organization_members[\s\S]*?o\.created_by\s*=\s*auth\.uid\(\)/i);
    expect(sql).toMatch(/CREATE\s+POLICY\s+"Admins can manage org members"\s+ON\s+public\.organization_members/i);

    expect(sql).toMatch(/DROP\s+POLICY\s+IF\s+EXISTS\s+"Users can view invitations by token"\s+ON\s+public\.org_invitations/i);
    expect(sql).toMatch(/CREATE\s+POLICY\s+"Users can view own invitations"\s+ON\s+public\.org_invitations/i);
    expect(sql).toMatch(/CREATE\s+POLICY\s+"Admins can manage all invitations"\s+ON\s+public\.org_invitations/i);
  });
});
