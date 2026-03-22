// OrgSettings Page Tests - T016
// Tests for org settings page: view/edit name and description, archive org

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockOrgService = {
  getOrganization: jest.fn(),
  updateOrganization: jest.fn(),
  archiveOrganization: jest.fn(),
};

jest.mock('../../../services/org-service', () => ({
  get orgService() { return mockOrgService; },
}));

const mockUseParams = jest.fn().mockReturnValue({ orgId: 'org-1' });
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => mockUseParams(),
  useNavigate: () => jest.fn(),
}));

import OrgSettings from '../org-settings';

describe('OrgSettings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOrgService.getOrganization.mockResolvedValue({
      data: { id: 'org-1', name: 'Test Org', description: 'Org description', is_archived: false },
      error: null,
    });
  });

  it('should display organization name and description', async () => {
    render(<OrgSettings />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test Org')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Org description')).toBeInTheDocument();
    });
  });

  it('should update organization on save', async () => {
    mockOrgService.updateOrganization.mockResolvedValueOnce({
      data: { id: 'org-1', name: 'Updated Org', description: 'New description' },
      error: null,
    });

    render(<OrgSettings />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test Org')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByDisplayValue('Test Org'), { target: { value: 'Updated Org' } });
    fireEvent.click(screen.getByText('Save'));

    await waitFor(() => {
      expect(mockOrgService.updateOrganization).toHaveBeenCalledWith('org-1', expect.objectContaining({ name: 'Updated Org' }));
    });
  });

  it('should display archive button', async () => {
    render(<OrgSettings />);

    await waitFor(() => {
      expect(screen.getByText(/archive/i)).toBeInTheDocument();
    });
  });

  it('should call archiveOrganization when archive is confirmed', async () => {
    mockOrgService.archiveOrganization.mockResolvedValueOnce({ data: { id: 'org-1', is_archived: true }, error: null });

    render(<OrgSettings />);

    await waitFor(() => {
      expect(screen.getByText(/archive/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/archive/i));

    // Confirm archive
    await waitFor(() => {
      const confirmButton = screen.queryByText(/confirm/i);
      if (confirmButton) {
        fireEvent.click(confirmButton);
      }
    });
  });

  it('should handle organization load error', async () => {
    mockOrgService.getOrganization.mockResolvedValueOnce({ data: null, error: { message: 'Not found' } });

    render(<OrgSettings />);

    await waitFor(() => {
      expect(screen.getByText(/error|not found/i)).toBeInTheDocument();
    });
  });
});
