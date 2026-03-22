// OrgSwitcher Component Tests - T015
// Tests for org-switcher dropdown: rendering, org selection, active org display

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

const mockUseOrg = {
  activeOrg: null as { id: string; name: string } | null,
  organizations: [] as { id: string; name: string }[],
  setActiveOrg: jest.fn(),
  isLoading: false,
};

jest.mock('../../contexts/org-context', () => ({
  useOrg: () => mockUseOrg,
}));

import { OrgSwitcher } from '../org-switcher';

describe('OrgSwitcher', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseOrg.activeOrg = null;
    mockUseOrg.organizations = [];
    mockUseOrg.setActiveOrg = jest.fn();
    mockUseOrg.isLoading = false;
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

  it('should render single org without dropdown', () => {
    mockUseOrg.activeOrg = { id: 'org-1', name: 'Only Org' };
    mockUseOrg.organizations = [{ id: 'org-1', name: 'Only Org' }];

    render(<OrgSwitcher />);

    expect(screen.getByText('Only Org')).toBeInTheDocument();
  });
});
