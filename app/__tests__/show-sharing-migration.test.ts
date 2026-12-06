import fs from 'fs';
import path from 'path';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/20261206000000_show_sharing_and_booking_template.sql'
);

describe('20261206000000_show_sharing_and_booking_template.sql', () => {
  it('exists and avoids VARCHAR', () => {
    expect(fs.existsSync(MIGRATION_PATH)).toBe(true);
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    expect(sql).not.toMatch(/\bVARCHAR\b/i);
  });

  it('adds booking_message_template column and show_shares table with indexes and RLS', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

    expect(sql).toMatch(/ALTER\s+TABLE\s+public\.shows\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+booking_message_template\s+TEXT/i);
    expect(sql).toMatch(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.show_shares/i);
    expect(sql).toMatch(/CHECK\s*\(\s*role\s+IN\s*\(\s*'admin'\s*,\s*'editor'\s*,\s*'viewer'\s*\)\s*\)/i);
    expect(sql).toMatch(/UNIQUE\s*\(\s*show_id\s*,\s*user_id\s*\)/i);
    expect(sql).toMatch(/CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_show_shares_user_id/i);
    expect(sql).toMatch(/CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_show_shares_show_id/i);
    expect(sql).toMatch(/ALTER\s+TABLE\s+public\.show_shares\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/i);
  });

  it('defines SECURITY DEFINER RPCs and grants EXECUTE to authenticated', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

    for (const fn of [
      'public.get_user_show_role',
      'public.get_shareable_org_users',
      'public.get_show_shares_with_users',
      'public.share_show_by_email',
    ]) {
      expect(sql).toContain(fn);
      expect(sql).toMatch(new RegExp(`GRANT\\s+EXECUTE\\s+ON\\s+FUNCTION\\s+${fn.replace('.', '\\.')}\\([^)]*\\)\\s+TO\\s+authenticated`, 'i'));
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

  it('updates RLS policies on shows, show_instances, show_instance_performers, performer_contact_log, show_shares, and performer_profiles', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

    // Old policies dropped
    expect(sql).toMatch(/DROP\s+POLICY\s+IF\s+EXISTS\s+"Org members can view shows"\s+ON\s+public\.shows/i);
    expect(sql).toMatch(/DROP\s+POLICY\s+IF\s+EXISTS\s+"Org members can update shows"\s+ON\s+public\.shows/i);
    expect(sql).toMatch(/DROP\s+POLICY\s+IF\s+EXISTS\s+"Org members can delete shows"\s+ON\s+public\.shows/i);
    expect(sql).toMatch(/DROP\s+POLICY\s+IF\s+EXISTS\s+"Org members view performers"\s+ON\s+public\.show_instance_performers/i);
    expect(sql).toMatch(/DROP\s+POLICY\s+IF\s+EXISTS\s+"Org members manage performers"\s+ON\s+public\.show_instance_performers/i);
    expect(sql).toMatch(/DROP\s+POLICY\s+IF\s+EXISTS\s+"Org members can view contact logs"\s+ON\s+public\.performer_contact_log/i);
    expect(sql).toMatch(/DROP\s+POLICY\s+IF\s+EXISTS\s+"Org members can insert contact logs"\s+ON\s+public\.performer_contact_log/i);

    // New policies created
    expect(sql).toMatch(/CREATE\s+POLICY\s+"Show collaborators can view shows"\s+ON\s+public\.shows/i);
    expect(sql).toMatch(/CREATE\s+POLICY\s+"Show editors can update shows"\s+ON\s+public\.shows/i);
    expect(sql).toMatch(/CREATE\s+POLICY\s+"Show owners and admins can delete shows"\s+ON\s+public\.shows/i);
    expect(sql).toMatch(/CREATE\s+POLICY\s+"Org members can update external performer profiles"\s+ON\s+public\.performer_profiles/i);
    expect(sql).toMatch(/CREATE\s+POLICY\s+"Org members can delete external performer profiles"\s+ON\s+public\.performer_profiles/i);
  });
});
