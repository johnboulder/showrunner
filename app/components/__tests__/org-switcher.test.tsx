// OrgSwitcher Component Tests - T015, T007, T009
// Tests for org-switcher dropdown: rendering, org selection, active org display, admin Manage Org option

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

const mockNavigate = jest.fn();
jest.mock('react-router', () => ({
  useNavigate: () => mockNavigate,
}));

const mockUseOrg = {
  activeOrg: null as { id: string; name: string } | null,
  organizations: [] as { id: string; name: string }[],
  setActiveOrg: jest.fn(),
  isLoading: false,
};

const mockUseRole = {
  orgMemberships: [] as { orgId: string; orgName: string; role: string }[],
};

jest.mock('../../contexts/org-context', () => ({
  useOrg: () => mockUseOrg,
}));

jest.mock('../../contexts/role-context', () => ({
  useRole: () => mockUseRole,
}));

import { OrgSwitcher } from '../org-switcher';

describe('OrgSwitcher', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseOrg.activeOrg = null;
    mockUseOrg.organizations = [];
    mockUseOrg.setActiveOrg = jest.fn();
    mockUseOrg.isLoading = false;
    mockUseRole.orgMemberships = [];
  });

  it('should not render when no organizations exist', () => {
    const { container } = render(<OrgSwitcher />);
    expect(container.firstChild).toBeNull();
  });

  it('should display active org name', () => {
    mockUseOrg.activeOrg = { id: 'org-1', name: 'My Organization' };
    mockUseOrg.organizations = [
      { id: 'org-1', name: 'My Organization' },
      { id: 'org-2', name: 'Other Org' },
    ];

    render(<OrgSwitcher />);

    expect(screen.getByText('My Organization')).toBeInTheDocument();
  });

  it('should render dropdown with all organizations', () => {
    mockUseOrg.activeOrg = { id: 'org-1', name: 'Org One' };
    mockUseOrg.organizations = [
      { id: 'org-1', name: 'Org One' },
      { id: 'org-2', name: 'Org Two' },
      { id: 'org-3', name: 'Org Three' },
    ];

    render(<OrgSwitcher />);

    // Click to open dropdown
    fireEvent.click(screen.getByText('Org One'));

    expect(screen.getByText('Org Two')).toBeInTheDocument();
    expect(screen.getByText('Org Three')).toBeInTheDocument();
  });

  it('should call setActiveOrg when selecting a different org', () => {
    mockUseOrg.activeOrg = { id: 'org-1', name: 'Org One' };
    mockUseOrg.organizations = [
      { id: 'org-1', name: 'Org One' },
      { id: 'org-2', name: 'Org Two' },
    ];

    render(<OrgSwitcher />);

    fireEvent.click(screen.getByText('Org One'));
    fireEvent.click(screen.getByText('Org Two'));

    expect(mockUseOrg.setActiveOrg).toHaveBeenCalledWith('org-2');
  });

  it('should render NavDropdown for single org', () => {
    mockUseOrg.activeOrg = { id: 'org-1', name: 'Only Org' };
    mockUseOrg.organizations = [{ id: 'org-1', name: 'Only Org' }];

    const { container } = render(<OrgSwitcher />);

    // Should render a NavDropdown toggle, not a plain span
    expect(container.querySelector('span.navbar-text')).toBeNull();
    expect(screen.getByText('Only Org')).toBeInTheDocument();
  });

  it('should visually mark the active org item as active', () => {
    mockUseOrg.activeOrg = { id: 'org-1', name: 'Org One' };
    mockUseOrg.organizations = [
      { id: 'org-1', name: 'Org One' },
      { id: 'org-2', name: 'Org Two' },
    ];

    const { container } = render(<OrgSwitcher />);
    fireEvent.click(screen.getByText('Org One'));

    // The active org item should have Bootstrap active class
    const activeItems = container.querySelectorAll('.dropdown-item.active');
    expect(activeItems.length).toBeGreaterThan(0);
  });

  it('should NOT call setActiveOrg when selecting the currently active org', () => {
    mockUseOrg.activeOrg = { id: 'org-1', name: 'Org One' };
    mockUseOrg.organizations = [
      { id: 'org-1', name: 'Org One' },
      { id: 'org-2', name: 'Org Two' },
    ];

    render(<OrgSwitcher />);
    fireEvent.click(screen.getByText('Org One')); // open dropdown
    // Click on the active org item in the list
    const orgOneItems = screen.getAllByText('Org One');
    fireEvent.click(orgOneItems[orgOneItems.length - 1]);

    expect(mockUseOrg.setActiveOrg).not.toHaveBeenCalled();
  });

  describe('Manage Organization option', () => {
    beforeEach(() => {
      mockUseOrg.activeOrg = { id: 'org-1', name: 'My Org' };
      mockUseOrg.organizations = [
        { id: 'org-1', name: 'My Org' },
        { id: 'org-2', name: 'Other Org' },
      ];
    });

    it('should show Manage Organization item for producer-admin', () => {
      mockUseRole.orgMemberships = [{ orgId: 'org-1', orgName: 'My Org', role: 'producer-admin' }];

      render(<OrgSwitcher />);
      fireEvent.click(screen.getByText('My Org'));

      expect(screen.getByText('Manage Organization')).toBeInTheDocument();
    });

    it('should show a divider before Manage Organization for producer-admin', () => {
      mockUseRole.orgMemberships = [{ orgId: 'org-1', orgName: 'My Org', role: 'producer-admin' }];

      const { container } = render(<OrgSwitcher />);
      fireEvent.click(screen.getByText('My Org'));

      expect(container.querySelector('.dropdown-divider')).toBeInTheDocument();
    });

    it('should NOT show Manage Organization item for producer-user', () => {
      mockUseRole.orgMemberships = [{ orgId: 'org-1', orgName: 'My Org', role: 'producer-user' }];

      render(<OrgSwitcher />);
      fireEvent.click(screen.getByText('My Org'));

      expect(screen.queryByText('Manage Organization')).not.toBeInTheDocument();
    });

    it('should navigate to org members page when clicking Manage Organization', () => {
      mockUseRole.orgMemberships = [{ orgId: 'org-1', orgName: 'My Org', role: 'producer-admin' }];

      render(<OrgSwitcher />);
      fireEvent.click(screen.getByText('My Org'));
      fireEvent.click(screen.getByText('Manage Organization'));

      expect(mockNavigate).toHaveBeenCalledWith('/org/org-1/members');
    });
  });
});
