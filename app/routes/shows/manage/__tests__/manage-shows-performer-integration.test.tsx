/**
 * Performer Integration Tests — ManageShow
 *
 * True integration tests: only the Supabase client is mocked.
 * Real showsService and performerService execute their full code paths
 * against the mock client, verifying the component → service → Supabase chain.
 */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ManageShow from '../manage-shows';
import { useParams, useNavigate } from 'react-router';
import { supabase } from '~/config/supabase';
import { showsService } from '~/services/shows-service';
import { performerService } from '~/services/performer-service';

// Mock the router hooks
jest.mock('react-router', () => ({
  useParams: jest.fn(),
  useNavigate: jest.fn(),
}));

// *** Only the Supabase client is mocked — real services run against it ***
jest.mock('~/config/supabase', () => ({
  supabase: {
    from: jest.fn(),
    auth: { getUser: jest.fn() },
  },
  authHelpers: {} as any,
}));

jest.mock('~/contexts/supabase-auth-context', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'test@example.com' },
    session: { access_token: 'test-token' },
    isLoading: false,
  }),
  SupabaseAuthProvider: ({ children }: any) => children,
}));

jest.mock('~/contexts/role-context', () => ({
  useRole: () => ({ role: 'user', isAdmin: false, isLoading: false }),
  RoleProvider: ({ children }: any) => children,
}));

jest.mock('~/components/protected-route', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="protected-route">{children}</div>
  ),
}));

// --- Typed mock references ---
const mockUseParams = useParams as jest.MockedFunction<typeof useParams>;
const mockUseNavigate = useNavigate as jest.MockedFunction<typeof useNavigate>;
const mockFrom = supabase.from as jest.Mock;
const mockGetUser = supabase.auth.getUser as jest.Mock;

// --- Builder factory ---
// Creates a thenable Supabase query builder. Both `await builder` (via .then)
// and `await builder.single()` resolve with awaitPayload.
function makeBuilder(awaitPayload: any = { data: [], error: null }) {
  const deleteEq = jest.fn().mockResolvedValue({ error: null });
  const builder: any = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    ilike: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn(() => ({ eq: deleteEq })),
    single: jest.fn().mockResolvedValue(awaitPayload),
    _deleteEq: deleteEq,
    then(onFulfilled: any, onRejected?: any) {
      return Promise.resolve(awaitPayload).then(onFulfilled, onRejected);
    },
  };
  return builder;
}

// Routes from(tableName) calls to per-table queues of builders.
// Returns the next queued builder for each table; falls back to an empty builder.
function setupTableMocks(tableQueues: Record<string, any[]>) {
  const indices: Record<string, number> = {};
  mockFrom.mockImplementation((table: string) => {
    const queue = tableQueues[table] || [];
    const idx = indices[table] ?? 0;
    indices[table] = idx + 1;
    return queue[idx] ?? makeBuilder();
  });
}

// --- Fixtures ---
const TEST_SHOW = {
  id: 'test-show-id',
  created_by: 'user-1',
  title: 'Test Show',
  description: 'A test show for testing',
  created_at: '2023-01-01T00:00:00.000Z',
  updated_at: '2023-01-01T00:00:00.000Z',
};

const TEST_INSTANCE = {
  id: 'instance-1',
  show_id: 'test-show-id',
  created_by: 'user-1',
  show_date: '2023-12-25T19:00:00.000Z',
  notes: 'Christmas show',
  created_at: '2023-01-01T00:00:00.000Z',
  updated_at: '2023-01-01T00:00:00.000Z',
};

// DB-format performer_profiles row
const mkProfileRow = (overrides: any = {}): any => ({
  id: 'perf-id',
  user_id: 'user-1',
  stage_name: 'Test Performer',
  bio: 'Performer profile for Test Performer',
  specialties: [],
  experience_level: 'beginner',
  hourly_rate: null,
  currency: 'USD',
  availability_status: 'available',
  profile_image_url: null,
  contact_phone: null,
  contact_email: null,
  location_city: null,
  location_state: null,
  location_country: 'USA',
  social_links: {},
  created_at: '2023-01-01T00:00:00.000Z',
  updated_at: '2023-01-01T00:00:00.000Z',
  ...overrides,
});

// DB-format show_instance_performers row
const mkSipRow = (overrides: any = {}): any => ({
  id: 'sip-id',
  show_instance_id: 'instance-1',
  performer_id: 'perf-id',
  position: 0,
  booking_status: 'pending',
  payment_currency: 'USD',
  payment_status: 'unpaid',
  invited_at: '2023-01-01T00:00:00.000Z',
  created_at: '2023-01-01T00:00:00.000Z',
  updated_at: '2023-01-01T00:00:00.000Z',
  ...overrides,
});

// Joined SIP row with nested performer_profile
const mkSipWithProfile = (profileRow: any, sipOverrides: any = {}): any => ({
  ...mkSipRow({ performer_id: profileRow.id, ...sipOverrides }),
  performer_profile: {
    id: profileRow.id,
    user_id: profileRow.user_id,
    stage_name: profileRow.stage_name,
    bio: profileRow.bio,
    specialties: profileRow.specialties,
    hourly_rate: profileRow.hourly_rate,
    profile_image_url: profileRow.profile_image_url,
  },
});

describe('ManageShow - Performer Integration Tests', () => {
  const mockNavigate = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    mockUseParams.mockReturnValue({ showId: 'test-show-id' });
    mockUseNavigate.mockReturnValue(mockNavigate);
    // Default: authenticated as user-1 (used by performerService.findOrCreatePerformerByName)
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
  });

  describe('Adding New Performers', () => {
    it('should add a new performer and save correctly', async () => {
      const user = userEvent.setup();

      const aliceProfile = mkProfileRow({ id: 'alice-id', stage_name: 'Alice Wonder', bio: 'Performer profile for Alice Wonder' });
      const aliceSip = mkSipRow({ id: 'sip-alice', performer_id: 'alice-id' });

      setupTableMocks({
        shows: [makeBuilder({ data: [TEST_SHOW], error: null })],
        show_instances: [makeBuilder({ data: [TEST_INSTANCE], error: null })],
        show_instance_performers: [
          makeBuilder({ data: [], error: null }),                                    // initial load
          makeBuilder({ data: [], error: null }),                                    // fetchForSave
          makeBuilder({ data: aliceSip, error: null }),                             // addPerformerToShowInstance (insert.select.single)
          makeBuilder({ data: [mkSipWithProfile(aliceProfile, { id: 'sip-alice' })], error: null }), // reload
        ],
        performer_profiles: [
          makeBuilder({ data: [], error: null }),                          // findPerformerByName → not found
          makeBuilder({ data: null, error: { code: 'PGRST116' } }),        // getPerformerProfile → user has no profile yet
          makeBuilder({ data: aliceProfile, error: null }),                // createPerformerProfile
        ],
      });

      const addSpy = jest.spyOn(showsService, 'addPerformerToShowInstance');

      render(<ManageShow />);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      const input = screen.getByRole('textbox');
      await user.type(input, 'Alice Wonder');
      await user.keyboard('{Enter}');

      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      // Real service resolved the performer_id from the Supabase chain and passed it on
      await waitFor(() => {
        expect(addSpy).toHaveBeenCalledWith(expect.objectContaining({
          show_instance_id: 'instance-1',
          performer_id: 'alice-id',
          position: 0,
          booking_status: 'pending',
          payment_currency: 'USD',
          payment_status: 'unpaid',
        }));
      });

      // Performer name appears in the UI after reload
      await waitFor(() => {
        expect(screen.getByText('Alice Wonder')).toBeInTheDocument();
      });
    });

    it('should handle existing performer correctly', async () => {
      const user = userEvent.setup();

      const bobProfile = mkProfileRow({ id: 'bob-id', user_id: 'other-user', stage_name: 'Bob Builder' });
      const bobSip = mkSipRow({ id: 'sip-bob', performer_id: 'bob-id' });

      setupTableMocks({
        shows: [makeBuilder({ data: [TEST_SHOW], error: null })],
        show_instances: [makeBuilder({ data: [TEST_INSTANCE], error: null })],
        show_instance_performers: [
          makeBuilder({ data: [], error: null }),                                             // initial load
          makeBuilder({ data: [], error: null }),                                             // fetchForSave
          makeBuilder({ data: bobSip, error: null }),                                        // addPerformerToShowInstance
          makeBuilder({ data: [mkSipWithProfile(bobProfile, { id: 'sip-bob' })], error: null }), // reload
        ],
        performer_profiles: [
          // findPerformerByName finds Bob immediately — no create calls needed
          makeBuilder({ data: [bobProfile], error: null }),
        ],
      });

      const addSpy = jest.spyOn(showsService, 'addPerformerToShowInstance');

      render(<ManageShow />);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      const input = screen.getByRole('textbox');
      await user.type(input, 'Bob Builder');
      await user.keyboard('{Enter}');

      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      // Real service found the existing performer (bob-id) and linked it directly without creating
      await waitFor(() => {
        expect(addSpy).toHaveBeenCalledWith(expect.objectContaining({ performer_id: 'bob-id' }));
      });
    });

    it('should filter out empty performers before saving', async () => {
      const user = userEvent.setup();

      // Only one SIP call needed: the component returns early (hasEmptyNames check)
      // before reaching getShowInstancePerformers in handleInstanceSave
      setupTableMocks({
        shows: [makeBuilder({ data: [TEST_SHOW], error: null })],
        show_instances: [makeBuilder({ data: [TEST_INSTANCE], error: null })],
        show_instance_performers: [
          makeBuilder({ data: [], error: null }), // initial load only
        ],
      });

      const findOrCreateSpy = jest.spyOn(performerService, 'findOrCreatePerformerByName');
      const addSpy = jest.spyOn(showsService, 'addPerformerToShowInstance');

      render(<ManageShow />);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      // Confirm without typing — results in an empty name
      const input = screen.getByRole('textbox');
      await user.keyboard('{Enter}');

      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      // Component validates empty names before reaching the service layer
      await waitFor(() => {
        expect(findOrCreateSpy).not.toHaveBeenCalled();
        expect(addSpy).not.toHaveBeenCalled();
      });
    });

    it('should add a second performer when one already exists in the DB', async () => {
      // Scenario: Alice is already saved on the instance. User adds Bob.
      // Expected: only Bob goes through findOrCreate + add; Alice is untouched and not removed.
      const user = userEvent.setup();

      const aliceProfile = mkProfileRow({ id: 'alice-id', user_id: 'alice-user-id', stage_name: 'Alice Wonder' });
      const aliceSip = mkSipWithProfile(aliceProfile, { id: 'sip-alice', position: 0 });

      const bobProfile = mkProfileRow({
        id: 'bob-id',
        user_id: 'user-1',
        stage_name: 'Bob Builder',
        bio: 'Performer profile for Bob Builder',
      });
      const bobSip = mkSipRow({ id: 'sip-bob', performer_id: 'bob-id', position: 1 });

      setupTableMocks({
        shows: [makeBuilder({ data: [TEST_SHOW], error: null })],
        show_instances: [makeBuilder({ data: [TEST_INSTANCE], error: null })],
        show_instance_performers: [
          makeBuilder({ data: [aliceSip], error: null }),                           // initial load
          makeBuilder({ data: [aliceSip], error: null }),                           // fetchForSave
          makeBuilder({ data: bobSip, error: null }),                               // addPerformerToShowInstance (insert.select.single)
          makeBuilder({ data: [aliceSip, mkSipWithProfile(bobProfile, { id: 'sip-bob', position: 1 })], error: null }), // reload
        ],
        performer_profiles: [
          makeBuilder({ data: [], error: null }),                        // findPerformerByName → not found
          makeBuilder({ data: null, error: { code: 'PGRST116' } }),      // getPerformerProfile(user-1) → no profile yet
          makeBuilder({ data: bobProfile, error: null }),                // createPerformerProfile
        ],
      });

      const findOrCreateSpy = jest.spyOn(performerService, 'findOrCreatePerformerByName');
      const addSpy = jest.spyOn(showsService, 'addPerformerToShowInstance');
      const removeSpy = jest.spyOn(showsService, 'removePerformerFromShowInstance');

      render(<ManageShow />);

      // Alice is visible on load
      await waitFor(() => {
        expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument();
        expect(screen.getByText('Alice Wonder')).toBeInTheDocument();
      });

      // Add Bob as a second performer
      const addButton = screen.getByTestId('add-item-button');
      await user.click(addButton);

      const inputs = screen.getAllByRole('textbox');
      const newInput = inputs[inputs.length - 1];
      await user.type(newInput, 'Bob Builder');
      await user.keyboard('{Enter}');

      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      // findOrCreatePerformerByName called once only — Alice skips via the continue branch
      await waitFor(() => {
        expect(findOrCreateSpy).toHaveBeenCalledTimes(1);
        expect(findOrCreateSpy).toHaveBeenCalledWith('Bob Builder');
      });

      // addPerformerToShowInstance called once only — for Bob at position 1
      await waitFor(() => {
        expect(addSpy).toHaveBeenCalledTimes(1);
        expect(addSpy).toHaveBeenCalledWith(expect.objectContaining({
          show_instance_id: 'instance-1',
          performer_id: 'bob-id',
          position: 1,
        }));
      });

      // removePerformerFromShowInstance never called — Alice stays
      expect(removeSpy).not.toHaveBeenCalled();

      // Both performers visible in the UI after reload
      await waitFor(() => {
        expect(screen.getByText('Alice Wonder')).toBeInTheDocument();
        expect(screen.getByText('Bob Builder')).toBeInTheDocument();
      });
    });
  });

  describe('Viewing Existing Performers', () => {
    it('should display performers loaded from database with stage_name', async () => {
      const charlieProfile = mkProfileRow({
        id: 'charlie-id',
        stage_name: 'Charlie Chaplin',
        bio: 'Famous performer',
        specialties: ['comedy'],
        hourly_rate: 200,
      });

      setupTableMocks({
        shows: [makeBuilder({ data: [TEST_SHOW], error: null })],
        show_instances: [makeBuilder({ data: [TEST_INSTANCE], error: null })],
        show_instance_performers: [
          makeBuilder({
            data: [mkSipWithProfile(charlieProfile, {
              id: 'sip-charlie',
              booking_status: 'confirmed',
              payment_status: 'paid',
            })],
            error: null,
          }),
        ],
      });

      render(<ManageShow />);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      await waitFor(() => {
        expect(screen.getByText('Charlie Chaplin')).toBeInTheDocument();
        expect(screen.queryByText('Should not be used for display')).not.toBeInTheDocument();
      });
    });
  });

  describe('Removing Performers', () => {
    it('should remove performer and sync with database on save', async () => {
      const user = userEvent.setup();

      const toBeRemovedProfile = mkProfileRow({ id: 'profile-1', stage_name: 'To Be Removed' });
      const existingPerformer = mkSipWithProfile(toBeRemovedProfile, { id: 'perf-to-delete' });

      setupTableMocks({
        shows: [makeBuilder({ data: [TEST_SHOW], error: null })],
        show_instances: [makeBuilder({ data: [TEST_INSTANCE], error: null })],
        show_instance_performers: [
          makeBuilder({ data: [existingPerformer], error: null }),  // initial load
          makeBuilder({ data: [existingPerformer], error: null }),  // fetchForSave
          makeBuilder({ data: null, error: null }),                 // removePerformerFromShowInstance (uses .delete().eq())
          makeBuilder({ data: [], error: null }),                   // reload after remove
        ],
      });

      const removeSpy = jest.spyOn(showsService, 'removePerformerFromShowInstance');

      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument();
        expect(screen.getByText('To Be Removed')).toBeInTheDocument();
      });

      // Click the delete button for index 0
      const deleteButton = screen.getByTestId('delete-item-button-0');
      await user.click(deleteButton);

      // Save changes
      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      // Real service called removePerformerFromShowInstance with the SIP row id
      await waitFor(() => {
        expect(removeSpy).toHaveBeenCalledWith('perf-to-delete');
      });

      // Performer disappears from the UI after reload
      await waitFor(() => {
        expect(screen.queryByText('To Be Removed')).not.toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    it('should display error when performer lookup fails', async () => {
      const user = userEvent.setup();

      setupTableMocks({
        shows: [makeBuilder({ data: [TEST_SHOW], error: null })],
        show_instances: [makeBuilder({ data: [TEST_INSTANCE], error: null })],
        show_instance_performers: [
          makeBuilder({ data: [], error: null }),  // initial load
          makeBuilder({ data: [], error: null }),  // fetchForSave
          makeBuilder({ data: [], error: null }),  // reload (always runs, even on performer error)
        ],
        performer_profiles: [
          // findPerformerByName returns a DB error → findOrCreatePerformerByName propagates it
          makeBuilder({ data: null, error: { message: 'Database connection failed' } }),
        ],
      });

      render(<ManageShow />);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      const input = screen.getByRole('textbox');
      await user.type(input, 'Error Test');
      await user.keyboard('{Enter}');

      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      await waitFor(() => {
        const errorElement = screen.getByTestId('error-alert');
        expect(errorElement).toBeInTheDocument();
        expect(errorElement.textContent).toContain('Failed to create performer profile');
      }, { timeout: 3000 });
    });
  });

  describe('User Ownership Isolation (FR-008)', () => {
    it('should call findOrCreatePerformerByName which enforces user-scoped lookup via RLS', async () => {
      // This test runs the full real-service chain (Supabase-mocked).
      // It verifies the component delegates performer lookup to performerService,
      // which is responsible for enforcing user isolation via RLS queries.
      const user = userEvent.setup();

      const sharedProfile = mkProfileRow({ id: 'user1-perf-id', stage_name: 'Shared Name' });
      const savedSip = mkSipRow({ id: 'sip-shared', performer_id: 'user1-perf-id' });

      setupTableMocks({
        shows: [makeBuilder({ data: [TEST_SHOW], error: null })],
        show_instances: [makeBuilder({ data: [TEST_INSTANCE], error: null })],
        show_instance_performers: [
          makeBuilder({ data: [], error: null }),                              // initial load
          makeBuilder({ data: [], error: null }),                              // fetchForSave
          makeBuilder({ data: savedSip, error: null }),                        // addPerformerToShowInstance
          makeBuilder({ data: [mkSipWithProfile(sharedProfile)], error: null }), // reload
        ],
        performer_profiles: [
          makeBuilder({ data: [], error: null }),                          // findPerformerByName → not found
          makeBuilder({ data: null, error: { code: 'PGRST116' } }),        // getPerformerProfile → no profile
          makeBuilder({ data: sharedProfile, error: null }),               // createPerformerProfile
        ],
      });

      const findOrCreateSpy = jest.spyOn(performerService, 'findOrCreatePerformerByName');
      const addSpy = jest.spyOn(showsService, 'addPerformerToShowInstance');

      render(<ManageShow />);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      const input = screen.getByRole('textbox');
      await user.type(input, 'Shared Name');
      await user.keyboard('{Enter}');

      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      // Component delegates performer lookup to the service (which enforces user isolation via RLS)
      await waitFor(() => {
        expect(findOrCreateSpy).toHaveBeenCalledWith('Shared Name');
      });

      // The performer_id returned by the service chain is passed to addPerformerToShowInstance
      await waitFor(() => {
        expect(addSpy).toHaveBeenCalledWith(
          expect.objectContaining({ performer_id: 'user1-perf-id' })
        );
      });
    });
  });
});
