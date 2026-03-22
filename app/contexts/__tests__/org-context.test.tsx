// OrgContext Unit Tests - T013
// Tests for OrgProvider: active org state, setActiveOrg, localStorage sync, org list

import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { renderHook } from '@testing-library/react';

const mockOrgService = {
  getUserOrganizations: jest.fn(),
  getOrganization: jest.fn(),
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

    it('should restore active org from localStorage', async () => {
      localStorage.setItem('showrunner_active_org', 'org-2');
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [
        { id: 'org-1', name: 'Org One', is_archived: false },
        { id: 'org-2', name: 'Org Two', is_archived: false },
      ];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });

      render(<TestOrgComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('activeOrgId')).toHaveTextContent('org-2');
        expect(screen.getByTestId('activeOrgName')).toHaveTextContent('Org Two');
      });
    });

    it('should fall back to first org when saved org not found', async () => {
      localStorage.setItem('showrunner_active_org', 'deleted-org');
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;

      const orgs = [{ id: 'org-1', name: 'Org One', is_archived: false }];
      mockOrgService.getUserOrganizations.mockResolvedValueOnce({ data: orgs, error: null });

      render(<TestOrgComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('activeOrgId')).toHaveTextContent('org-1');
      });
    });
  });

  describe('setActiveOrg', () => {
    it('should switch active org and persist to localStorage', async () => {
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
      expect(localStorage.getItem('showrunner_active_org')).toBe('org-2');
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
});
