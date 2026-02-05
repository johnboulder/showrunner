import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';

// Mock ProtectedRoute to pass-through
jest.mock('../../../components/protected-route', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// Mock RoleContext useRole and PERMISSIONS
const mockAssignRole = jest.fn();
jest.mock('../../../contexts/role-context', () => ({
  useRole: () => ({
    assignRole: (...args: any[]) => mockAssignRole(...args),
    isAdmin: true,
    hasPermission: () => true,
  }),
  PERMISSIONS: {
    USER_MANAGEMENT: { resource: 'users', action: 'manage' },
  },
}));

// Mock roleService methods used by component
const mockGetUsersByRole = jest.fn();
const mockGetUserRole = jest.fn();
const mockGetRoleHistory = jest.fn();
jest.mock('../../../services/role-service', () => ({
  roleService: {
    getUsersByRole: (...args: any[]) => mockGetUsersByRole(...args),
    getUserRole: (...args: any[]) => mockGetUserRole(...args),
    getRoleHistory: (...args: any[]) => mockGetRoleHistory(...args),
  },
}));

// Mock supabase admin listUsers fallback
const mockSupabase = {
  auth: {
    admin: {
      listUsers: jest.fn(),
    },
  },
};
jest.mock('../../../config/supabase', () => ({
  get supabase() { return mockSupabase; },
}));

// Import the module under test after mocks
import AdminUserManagement from '../users';

// Helpers
const TestWrapper: React.FC<{ children: React.ReactNode; initialEntries?: string[] }> = ({ children, initialEntries = ['/'] }) => (
  <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
);

const makeRoleUser = (id: string, email: string, role: 'admin' | 'moderator' | 'producer' | 'performer') => ({
  id,
  email,
  role,
  createdAt: new Date('2025-10-01T10:00:00Z'),
  updatedAt: new Date('2025-10-10T10:00:00Z'),
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('AdminUserManagement route', () => {
  it('loads users via roleService and displays count, search, and role filter', async () => {
    mockGetUsersByRole.mockResolvedValueOnce({
      data: [
        makeRoleUser('1', 'admin@example.com', 'admin'),
        makeRoleUser('2', 'producer@example.com', 'producer'),
        makeRoleUser('3', 'performer@example.com', 'performer'),
      ],
      error: null,
    });

    render(
      <TestWrapper>
        <AdminUserManagement />
      </TestWrapper>
    );

    // Loading then table with users
    expect(screen.getByText('Loading users...')).toBeInTheDocument();
    expect(await screen.findByText('Users (3)')).toBeInTheDocument();

    // Users present
    expect(screen.getByText('admin@example.com')).toBeInTheDocument();
    expect(screen.getByText('producer@example.com')).toBeInTheDocument();
    expect(screen.getByText('performer@example.com')).toBeInTheDocument();

    // Search by email reduces list
    const search = screen.getByPlaceholderText('Search users by email or ID...');
    await userEvent.type(search, 'producer');
    expect(screen.getByText('Users (1)')).toBeInTheDocument();
    expect(screen.getByText('producer@example.com')).toBeInTheDocument();

    // Role filter to Admin only
    await userEvent.clear(search);
    const roleSelect = screen.getByDisplayValue('All Roles');
    await userEvent.selectOptions(roleSelect, 'Admin');
    expect(screen.getByText('Users (1)')).toBeInTheDocument();
    expect(screen.getByText('admin@example.com')).toBeInTheDocument();
  });

  it('falls back to demo users and shows error when roleService and supabase fail', async () => {
    mockGetUsersByRole.mockRejectedValueOnce(new Error('role service down'));
    (mockSupabase.auth.admin.listUsers as jest.Mock).mockResolvedValueOnce({ data: null, error: { message: 'No admin privileges' } });

    render(
      <TestWrapper>
        <AdminUserManagement />
      </TestWrapper>
    );

    // Error alert and demo users appear
    expect(await screen.findByRole('alert')).toHaveTextContent('No admin privileges');
    expect(screen.getByText('admin@example.com')).toBeInTheDocument();
    expect(screen.getByText('moderator@example.com')).toBeInTheDocument();
    expect(screen.getByText('producer@example.com')).toBeInTheDocument();
    expect(screen.getByText('performer@example.com')).toBeInTheDocument();
  });

  it('refresh button triggers refetch', async () => {
    mockGetUsersByRole.mockResolvedValue({
      data: [makeRoleUser('1', 'a@example.com', 'producer')],
      error: null,
    });

    render(
      <TestWrapper>
        <AdminUserManagement />
      </TestWrapper>
    );

    await screen.findByText('Users (1)');
    const callsBefore = mockGetUsersByRole.mock.calls.length;
    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(mockGetUsersByRole.mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it('opens role modal for a user, loads audit entries, assigns role successfully, updates UI and closes modal', async () => {
    mockGetUsersByRole.mockResolvedValueOnce({
      data: [makeRoleUser('1', 'user1@example.com', 'producer')],
      error: null,
    });
    mockGetRoleHistory.mockResolvedValueOnce({ data: [
      { id: 'e1', userId: '1', oldRole: 'producer', newRole: 'moderator', changedBy: 'admin@example.com', changedAt: new Date('2025-10-12T12:00:00Z'), reason: 'promotion', ipAddress: '127.0.0.1' },
    ], error: null });
    mockAssignRole.mockResolvedValueOnce({ success: true });

    render(
      <TestWrapper>
        <AdminUserManagement />
      </TestWrapper>
    );

    // Open modal
    await screen.findByText('Users (1)');
    await userEvent.click(screen.getByRole('button', { name: 'Change Role' }));

    // Modal fields
    expect(await screen.findByText('Change User Role')).toBeInTheDocument();
    const select = screen.getByDisplayValue('Producer');
    const notes = screen.getByPlaceholderText('Reason for role change...');

    // Assign Role button disabled when no change
    expect(screen.getByRole('button', { name: 'Assign Role' })).toBeDisabled();

    // Change role to Moderator
    await userEvent.selectOptions(select, 'Moderator');
    await userEvent.type(notes, 'upgrading');

    // Assign
    await userEvent.click(screen.getByRole('button', { name: 'Assign Role' }));

    // Success alert and modal closed
    expect(await screen.findByText('Successfully assigned moderator role to user1@example.com')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Change User Role')).not.toBeInTheDocument());

    // Role badge updated to MODERATOR (scope to the user row to avoid duplicates)
    const userRow = screen.getByText('user1@example.com').closest('tr') as HTMLElement;
    expect(userRow).toBeTruthy();
    expect(within(userRow).getByText('MODERATOR')).toBeInTheDocument();
  });

  it('shows error when assigning role fails and keeps modal open', async () => {
    mockGetUsersByRole.mockResolvedValueOnce({
      data: [makeRoleUser('1', 'user1@example.com', 'producer')],
      error: null,
    });
    mockGetRoleHistory.mockResolvedValueOnce({ data: [], error: null });
    mockAssignRole.mockResolvedValueOnce({ success: false, error: 'Permission denied' });

    render(
      <TestWrapper>
        <AdminUserManagement />
      </TestWrapper>
    );

    await screen.findByText('Users (1)');
    await userEvent.click(screen.getByRole('button', { name: 'Change Role' }));

    expect(await screen.findByText('Change User Role')).toBeInTheDocument();
    const select = screen.getByDisplayValue('Producer');
    await userEvent.selectOptions(select, 'Admin');

    await userEvent.click(screen.getByRole('button', { name: 'Assign Role' }));

    expect(await screen.findByText('Permission denied')).toBeInTheDocument();
    // Modal should remain open
    expect(screen.getByText('Change User Role')).toBeInTheDocument();
  });

  it('shows audit tab with entries or empty state', async () => {
    mockGetUsersByRole.mockResolvedValueOnce({
      data: [makeRoleUser('1', 'user1@example.com', 'producer')],
      error: null,
    });
    mockGetRoleHistory.mockResolvedValueOnce({ data: [], error: null });

    render(
      <TestWrapper>
        <AdminUserManagement />
      </TestWrapper>
    );

    await screen.findByText('Users (1)');
    await userEvent.click(screen.getByRole('button', { name: 'Change Role' }));
    expect(await screen.findByText('Change User Role')).toBeInTheDocument();

    // Switch to Audit tab
    await userEvent.click(screen.getByRole('tab', { name: 'Audit Trail' }));

    // Empty state
    expect(await screen.findByText('No audit entries to display')).toBeInTheDocument();

    // Now return entries and open again
    mockGetRoleHistory.mockResolvedValueOnce({ data: [
      { id: 'e2', userId: '1', oldRole: 'producer', newRole: 'admin', changedBy: 'admin@example.com', changedAt: new Date(), reason: '', ipAddress: '127.0.0.1' }
    ], error: null });

    await userEvent.click(screen.getByText('Cancel'));
    await userEvent.click(screen.getByRole('button', { name: 'Change Role' }));

    // Switch to Audit
    await userEvent.click(screen.getByRole('tab', { name: 'Audit Trail' }));
    // Should render table headers (use role-based headers to avoid collision with modal labels)
    expect(await screen.findByText('Role Change Audit Trail')).toBeInTheDocument();
    expect(await screen.findByRole('columnheader', { name: 'Old Role' })).toBeInTheDocument();
    expect(await screen.findByRole('columnheader', { name: 'New Role' })).toBeInTheDocument();
  });
});
