/**
 * PerformerService — real Supabase integration tests
 *
 * These tests talk to the locally running Supabase CLI instance.
 * They do NOT mock the Supabase client; every query hits the real database
 * and exercises the full stack including RLS policies and FK constraints.
 *
 * Prerequisites:
 *   npx supabase start
 *   npm run db:migrate
 *
 * Run:
 *   npm run test:integration
 */

// Opt out of the root-level __mocks__/@supabase/supabase-js.js manual mock.
// This must appear before any import so babel-jest hoists it correctly.
jest.unmock('@supabase/supabase-js');
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { PerformerService } from '../performer-service';

const SUPABASE_URL = process.env.SUPABASE_LOCAL_URL || 'http://127.0.0.1:54321';
const PUBLISHABLE_KEY = process.env.SUPABASE_LOCAL_PUBLISHABLE_KEY || '';
const SECRET_KEY = process.env.SUPABASE_LOCAL_SECRET_KEY || '';

const MISSING_CONFIG = !PUBLISHABLE_KEY || !SECRET_KEY;

// Prefix used for every stage_name we create so we can bulk-delete in afterAll.
const TEST_PREFIX = `__inttest_${Date.now()}__`;

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

function makeAdminClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function createTestUser(admin: SupabaseClient) {
  const email = `integration-${Date.now()}@test.example.com`;
  const password = 'IntegrationTest123!';

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // skip email flow for local testing
  });

  if (error || !data.user) {
    throw new Error(`Failed to create test user: ${error?.message}`);
  }

  return { user: data.user, email, password };
}

async function signInAsUser(
  email: string,
  password: string
): Promise<SupabaseClient> {
  // Sign-in via anon client, then create a new client pinned to that JWT
  // so every request is authenticated as the test user.
  const anonClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data, error } = await anonClient.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session) {
    throw new Error(`Failed to sign in: ${error?.message}`);
  }

  return createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      headers: { Authorization: `Bearer ${data.session.access_token}` },
    },
  });
}

// -------------------------------------------------------------------
// Test suite
// -------------------------------------------------------------------

(MISSING_CONFIG ? describe.skip : describe)(
  'PerformerService — real Supabase integration',
  () => {
    let adminClient: SupabaseClient;
    let service: PerformerService;
    let testUserId: string;
    let testOrgId: string;

    beforeAll(async () => {
      adminClient = makeAdminClient();

      // Create a test user; the DB trigger assigns them the 'performer' role automatically.
      const { user, email, password } = await createTestUser(adminClient);
      testUserId = user.id;

      // Create a test organization and add the user as a member so that the
      // RLS INSERT policy on performer_profiles (requires org membership) is satisfied.
      const { data: orgData, error: orgError } = await adminClient
        .from('organizations')
        .insert({ name: `${TEST_PREFIX}org`, description: 'Integration test org', created_by: testUserId })
        .select('id')
        .single();

      if (orgError) {
        throw new Error(`Failed to create test org: ${orgError.message}`);
      }
      testOrgId = orgData.id;

      const { error: memberError } = await adminClient
        .from('organization_members')
        .insert({ org_id: testOrgId, user_id: testUserId, role: 'producer-admin' });

      if (memberError) {
        throw new Error(`Failed to add user to test org: ${memberError.message}`);
      }

      // Create the user's own performer profile directly via admin client so
      // they fall into the "already has a profile" branch of findOrCreatePerformerByName.
      const { error: profileError } = await adminClient
        .from('performer_profiles')
        .insert({
          user_id: testUserId,
          stage_name: `${TEST_PREFIX}owner_profile`,
          bio: 'Integration test owner profile',
          specialties: [],
          experience_level: 'beginner',
          currency: 'USD',
          availability_status: 'available',
        });

      if (profileError) {
        throw new Error(`Failed to seed owner profile: ${profileError.message}`);
      }

      // Authenticate as the test user and wire into the service
      const authedClient = await signInAsUser(email, password);
      service = new PerformerService(authedClient);
    });

    afterAll(async () => {
      if (!adminClient) return;

      // Delete all performer profiles created during the test run.
      // ilike is used for pattern matching (consistent with the service layer).
      await adminClient
        .from('performer_profiles')
        .delete()
        .ilike('stage_name', `${TEST_PREFIX}%`);

      // Clean up org membership and org
      if (testOrgId) {
        await adminClient
          .from('organization_members')
          .delete()
          .eq('org_id', testOrgId);
        await adminClient
          .from('organizations')
          .delete()
          .eq('id', testOrgId);
      }

      // Delete the test user (cascades through auth but NOT performer_profiles
      // now that the FK is nullable/relaxed — so the explicit delete above is needed)
      if (testUserId) {
        await adminClient.auth.admin.deleteUser(testUserId);
      }
    });

    beforeEach(async () => {
      // Remove external performer profiles from prior test runs to ensure isolation
      await adminClient
        .from('performer_profiles')
        .delete()
        .ilike('stage_name', `${TEST_PREFIX}external_%`);
    });

    // ---------------------------------------------------------------
    // Core scenario: producer adds an external performer by name
    // ---------------------------------------------------------------

    it('creates an external performer profile with user_id = null', async () => {
      const externalName = `${TEST_PREFIX}external_Johnbo Stockwell`;

      const { data, error } = await service.findOrCreatePerformerByName(externalName);

      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.stageName).toBe(externalName);

      // Verify via admin client that the row actually exists and has null user_id
      const { data: row, error: fetchErr } = await adminClient
        .from('performer_profiles')
        .select('id, stage_name, user_id')
        .eq('id', data!.id)
        .single();

      expect(fetchErr).toBeNull();
      expect(row.stage_name).toBe(externalName);
      expect(row.user_id).toBeNull();
    });

    // ---------------------------------------------------------------
    // Idempotency: calling twice returns the existing row
    // ---------------------------------------------------------------

    it('returns the existing performer on a second call (idempotent)', async () => {
      const externalName = `${TEST_PREFIX}external_Idempotent Performer`;

      const { data: first, error: e1 } = await service.findOrCreatePerformerByName(externalName);
      const { data: second, error: e2 } = await service.findOrCreatePerformerByName(externalName);

      expect(e1).toBeNull();
      expect(e2).toBeNull();
      expect(first!.id).toBe(second!.id);
    });

    // ---------------------------------------------------------------
    // RLS: authenticated producer can insert; un-authed user cannot
    // ---------------------------------------------------------------

    it('rejects an unauthenticated insert attempt', async () => {
      // An anon (not signed-in) client has no producer role → RLS blocks INSERT
      const anonClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const anonService = new PerformerService(anonClient);

      const { data, error } = await anonService.findOrCreatePerformerByName(
        `${TEST_PREFIX}external_ShouldBeBlocked`
      );

      // Supabase returns an RLS error; either an error object or null data
      expect(error).not.toBeNull();
      expect(data).toBeNull();
    });
  }
);
