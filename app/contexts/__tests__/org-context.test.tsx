// OrgContext Unit Tests - T013
// Tests for OrgProvider: active org state, setActiveOrg, localStorage sync, org list

import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { renderHook } from '@testing-library/react';

const mockOrgService = {
  getUserOrganizations: jest.fn(),
  getOrganization: jest.fn(),
  getUserPreferences: jest.fn(),
  upsertUserPreferences: jest.fn(),
};

jest.mock('../../services/org-service', () => ({
  get orgService() { return mockOrgService; },
}));

const mockAuthContext = {
  user: null as { id: string } | null,
  isAuthenticated: false,
  isLoading: false,
};

jest.mock('../supabase-auth-context', () => ({
  useAuth: () => mockAuthContext,
}));

import { OrgProvider, useOrg } from '../org-context';

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <OrgProvider>{children}</OrgProvider>
);

const TestOrgComponent: React.FC = () => {
  const org = useOrg();
  return (
    <div>
      <div data-testid="activeOrgId">{org.activeOrg?.id || 'none'}</div>
      <div data-testid="activeOrgName">{org.activeOrg?.name || 'none'}</div>
      <div data-testid="orgCount">{org.organizations.length}</div>
      <div data-testid="isLoading">{org.isLoading.toString()}</div>
      <button data-testid="setOrg" onClick={() => org.setActiveOrg('org-2')}>Switch</button>
    </div>
  );
};

describe('OrgContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();

    mockAuthContext.user = null;
    mockAuthContext.isAuthenticated = false;
    mockAuthContext.isLoading = false;

    mockOrgService.getUserOrganizations.mockResolvedValue({ data: [], error: null });
    mockOrgService.getUserPreferences.mockResolvedValue({ data: null, error: null });
    mockOrgService.upsertUserPreferences.mockResolvedValue({ data: null, error: null });
  });

  describe('OrgProvider Initialization', () => {
    it('should provide null active org when not authenticated', async () => {
      render(<TestOrgComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('activeOrgId')).toHaveTextContent('none');
        expect(screen.getByTestId('orgCount')).toHaveTextContent('0');
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
      });

      expect(mockOrgService.getUserOrganizations).not.toHaveBeenCalled();
    });

    it('should load organizations when authenticated', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [
        { id: 'org-1', name: 'Org One', is_archived: false },
        { id: 'org-2', name: 'Org Two', is_archived: false },
      ];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });

      render(<TestOrgComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('orgCount')).toHaveTextContent('2');
        // First org should be auto-selected
        expect(screen.getByTestId('activeOrgId')).toHaveTextContent('org-1');
      });
    });

    it('should auto-select first org when none saved in localStorage', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [{ id: 'org-1', name: 'Org One', is_archived: false }];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });

      render(<TestOrgComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('activeOrgId')).toHaveTextContent('org-1');
      });
    });

    it('should restore active org from DB preference', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [
        { id: 'org-1', name: 'Org One', is_archived: false },
        { id: 'org-2', name: 'Org Two', is_archived: false },
      ];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });
      mockOrgService.getUserPreferences.mockResolvedValueOnce({ data: { active_org_id: 'org-2' }, error: null });

      render(<TestOrgComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('activeOrgId')).toHaveTextContent('org-2');
        expect(screen.getByTestId('activeOrgName')).toHaveTextContent('Org Two');
      });
    });

    it('should fall back to first org when DB preference org not found', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [{ id: 'org-1', name: 'Org One', is_archived: false }];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });
      mockOrgService.getUserPreferences.mockResolvedValueOnce({ data: { active_org_id: 'deleted-org' }, error: null });

      render(<TestOrgComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('activeOrgId')).toHaveTextContent('org-1');
      });
    });
  });

  describe('setActiveOrg', () => {
    it('should switch active org and call upsertUserPreferences', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [
        { id: 'org-1', name: 'Org One', is_archived: false },
        { id: 'org-2', name: 'Org Two', is_archived: false },
      ];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });

      const { result } = renderHook(() => useOrg(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.activeOrg?.id).toBe('org-1');
      });

      act(() => {
        result.current.setActiveOrg('org-2');
      });

      expect(result.current.activeOrg?.id).toBe('org-2');
      expect(result.current.activeOrg?.name).toBe('Org Two');
      expect(mockOrgService.upsertUserPreferences).toHaveBeenCalledWith('org-2');
    });

    it('should not switch to an org the user is not a member of', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [{ id: 'org-1', name: 'Org One', is_archived: false }];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });

      const { result } = renderHook(() => useOrg(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.activeOrg?.id).toBe('org-1');
      });

      act(() => {
        result.current.setActiveOrg('unknown-org');
      });

      // Should remain on current org
      expect(result.current.activeOrg?.id).toBe('org-1');
    });
  });

  describe('Organization List', () => {
    it('should expose organizations array', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [
        { id: 'org-1', name: 'Org One', is_archived: false },
        { id: 'org-2', name: 'Org Two', is_archived: false },
      ];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });

      const { result } = renderHook(() => useOrg(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.organizations).toHaveLength(2);
        expect(result.current.organizations[0].name).toBe('Org One');
        expect(result.current.organizations[1].name).toBe('Org Two');
      });
    });

    it('should handle getUserOrganizations error gracefully', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: null, error: { message: 'Network error' } });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      const { result } = renderHook(() => useOrg(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.organizations).toEqual([]);
        expect(result.current.activeOrg).toBeNull();
        expect(result.current.isLoading).toBe(false);
      });

      consoleSpy.mockRestore();
    });
  });

  describe('Error Handling', () => {
    it('should throw error when useOrg is used outside provider', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      expect(() => renderHook(() => useOrg())).toThrow('useOrg must be used within an OrgProvider');
      consoleSpy.mockRestore();
    });
  });

  // --- Feature 007: DB persistence tests (T004) ---

  describe('DB persistence - parallel fetch on auth change', () => {
    it('should call getUserOrganizations and getUserPreferences in parallel on auth change', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [{ id: 'org-1', name: 'Org One', is_archived: false }];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });
      mockOrgService.getUserPreferences = jest.fn().mockResolvedValueOnce({ data: null, error: null });

      render(<TestOrgComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(mockOrgService.getUserOrganizations).toHaveBeenCalled();
        expect(mockOrgService.getUserPreferences).toHaveBeenCalled();
      });
    });

    it('should use DB preference to restore active org when valid', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [
        { id: 'org-1', name: 'Org One', is_archived: false },
        { id: 'org-2', name: 'Org Two', is_archived: false },
      ];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });
      mockOrgService.getUserPreferences = jest.fn().mockResolvedValueOnce({
        data: { user_id: 'user-123', active_org_id: 'org-2' },
        error: null,
      });

      render(<TestOrgComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('activeOrgId')).toHaveTextContent('org-2');
      });
    });

    it('should fall back to first org when DB preference refers to an org not in list', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [{ id: 'org-1', name: 'Org One', is_archived: false }];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });
      mockOrgService.getUserPreferences = jest.fn().mockResolvedValueOnce({
        data: { user_id: 'user-123', active_org_id: 'deleted-org-99' },
        error: null,
      });

      render(<TestOrgComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('activeOrgId')).toHaveTextContent('org-1');
      });
    });

    it('should fall back to first org when no DB preference exists', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [
        { id: 'org-1', name: 'Org One', is_archived: false },
        { id: 'org-2', name: 'Org Two', is_archived: false },
      ];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });
      mockOrgService.getUserPreferences = jest.fn().mockResolvedValueOnce({ data: null, error: null });

      render(<TestOrgComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('activeOrgId')).toHaveTextContent('org-1');
      });
    });
  });

  describe('DB persistence - setActiveOrg fire-and-forget upsert', () => {
    it('should update local state synchronously and call upsertUserPreferences without awaiting', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [
        { id: 'org-1', name: 'Org One', is_archived: false },
        { id: 'org-2', name: 'Org Two', is_archived: false },
      ];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });
      mockOrgService.getUserPreferences = jest.fn().mockResolvedValueOnce({ data: null, error: null });
      mockOrgService.upsertUserPreferences = jest.fn().mockResolvedValue({ data: null, error: null });

      const { result } = renderHook(() => useOrg(), { wrapper: TestWrapper });

      await waitFor(() => expect(result.current.activeOrg?.id).toBe('org-1'));

      act(() => {
        result.current.setActiveOrg('org-2');
      });

      // Local state updates synchronously
      expect(result.current.activeOrg?.id).toBe('org-2');
      // upsert is called (fire-and-forget)
      expect(mockOrgService.upsertUserPreferences).toHaveBeenCalledWith('org-2');
    });
  });

  describe('DB persistence - no localStorage references', () => {
    it('should not read from localStorage on load', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      localStorage.setItem('showrunner_active_org', 'org-2'); // legacy value
      const orgs = [
        { id: 'org-1', name: 'Org One', is_archived: false },
        { id: 'org-2', name: 'Org Two', is_archived: false },
      ];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });
      mockOrgService.getUserPreferences = jest.fn().mockResolvedValueOnce({ data: null, error: null });

      render(<TestOrgComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        // Without DB preference, falls back to first org — ignores localStorage
        expect(screen.getByTestId('activeOrgId')).toHaveTextContent('org-1');
      });
    });

    it('should not write to localStorage on setActiveOrg', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [
        { id: 'org-1', name: 'Org One', is_archived: false },
        { id: 'org-2', name: 'Org Two', is_archived: false },
      ];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });
      mockOrgService.getUserPreferences = jest.fn().mockResolvedValueOnce({ data: null, error: null });
      mockOrgService.upsertUserPreferences = jest.fn().mockResolvedValue({ data: null, error: null });

      const { result } = renderHook(() => useOrg(), { wrapper: TestWrapper });
      await waitFor(() => expect(result.current.activeOrg?.id).toBe('org-1'));

      const setItemSpy = jest.spyOn(Storage.prototype, 'setItem');

      act(() => {
        result.current.setActiveOrg('org-2');
      });

      expect(setItemSpy).not.toHaveBeenCalled();
      setItemSpy.mockRestore();
    });
  });
});
